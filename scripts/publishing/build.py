"""Sestaví a ověří statický publikační balíček ze zdrojového stromu."""

import argparse
import csv
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
FIELDS = ("path", "bytes", "sha256")


def fail(message):
    raise SystemExit(message)


def checksum(data):
    return hashlib.sha256(data).hexdigest()


def relative_path(name):
    path = PurePosixPath(name)
    if (not path.parts or path.as_posix() != name or path.is_absolute() or "\\" in name or ":" in name
            or any(part.startswith(".") for part in path.parts)):
        fail(f"Neplatná cesta: {name}")
    return path


def release_policy():
    policy = json.loads((HERE / "public-files.json").read_text(encoding="utf-8"))
    files = policy["files"]
    if files != sorted(files) or len({name.casefold() for name in files}) != len(files):
        fail("Seznam souborů musí být seřazený a bez duplicit.")
    for name in files:
        relative = relative_path(name)
        if relative.parts[0] in {"docs", "scripts", "tests", "templates", "content", "release-public", "node_modules"}:
            fail(f"Nepovolená publikační cesta: {name}")
    crlf = set(policy["crlf"])
    if not crlf.issubset(files) or "_redirects" not in files:
        fail("Neúplná pravidla distribuce.")
    source = policy["source"]
    if not set(source).issubset(files):
        fail("Namapovaný zdroj chybí v seznamu veřejných souborů.")
    for name, location in source.items():
        relative_path(location)
        if location != "release-public/" + name:
            fail(f"Neplatný původ veřejného souboru: {name}")
    joined = policy.get("joined", {})
    if not set(joined).issubset(files) or set(joined) & set(source):
        fail("Neplatná pravidla spojovaných souborů.")
    for name, spec in joined.items():
        relative_path(name)
        parts = spec["parts"]
        if len(parts) < 2 or len(set(parts)) != len(parts) or not re.fullmatch(r"[a-f0-9]{64}", spec["sha256"]):
            fail(f"Neplatná specifikace spojovaného souboru: {name}")
        for part in parts:
            path = relative_path(part)
            if path.parts[:2] != ("content", "audio") or not part.endswith(".bin"):
                fail(f"Neplatná cesta části audia: {part}")
    return files, crlf, source, joined


def inventory(folder):
    files = {}
    for path in folder.rglob("*"):
        if path.is_symlink() or path.is_junction():
            fail(f"Neočekávaný odkaz: {path}")
        if path.is_file():
            data = path.read_bytes()
            files[path.relative_to(folder).as_posix()] = (len(data), checksum(data))
        elif not path.is_dir():
            fail(f"Neočekávaná položka: {path}")
    return files


def read_manifest(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))
    result = {row["path"]: (int(row["bytes"]), row["sha256"]) for row in rows}
    if len(result) != len(rows):
        fail(f"Duplicitní cesty v manifestu {path}")
    return result


def verify(actual, expected):
    differences = [name for name in sorted(actual.keys() | expected.keys()) if actual.get(name) != expected.get(name)]
    if differences:
        fail("Neshoda manifestu. Dotčené soubory:\n" + "\n".join(differences))


def validate_site(folder, files):
    html = {"/" if name == "index.html" else "/" + name[:-5]
            for name in files if name.endswith(".html") and not re.fullmatch(r"google[0-9a-f]+\.html", name)}
    entries = ET.parse(folder / "sitemap.xml").getroot().findall(
        "{http://www.sitemaps.org/schemas/sitemap/0.9}url/{http://www.sitemaps.org/schemas/sitemap/0.9}loc")
    urls = [urlsplit(node.text) for node in entries]
    routes = {u.path for u in urls}
    if any(u.scheme != "https" or u.netloc != "ai-ve-vyuce.netlify.app" for u in urls) or len(routes) != len(urls) or routes != html:
        fail(f"Neshoda HTML a sitemap. Pouze HTML: {sorted(html - routes)}. Pouze sitemap: {sorted(routes - html)}.")
    redirects = [line for line in (folder / "_redirects").read_text(encoding="utf-8").splitlines()
                 if line.strip() and not line.lstrip().startswith("#")]
    return len(routes), len(redirects)


def build(output, files, crlf, mapped_sources, joined, expected):
    if output.exists() and (not output.is_dir() or any(output.iterdir())):
        fail(f"Výstupní adresář musí být prázdný: {output}")
    publish = output / "publish"
    publish.mkdir(parents=True)
    for name in files:
        if name in joined:
            spec = joined[name]
            parts = [ROOT / part for part in spec["parts"]]
            if any(not part.is_file() or part.resolve() != part for part in parts):
                fail(f"Chybí část spojovaného souboru: {name}")
            data = b"".join(part.read_bytes() for part in parts)
            if checksum(data) != spec["sha256"]:
                fail(f"Neshoda SHA-256 spojovaného souboru: {name}")
        else:
            source = ROOT / mapped_sources.get(name, name)
            if not source.is_file() or source.resolve() != source:
                fail(f"Neplatný veřejný zdroj: {source}")
            data = source.read_bytes()
        if name in crlf:
            data = data.replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")
        target = publish / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
    actual = inventory(publish)
    if expected is not None:
        verify(actual, expected)
    pages, redirects = validate_site(publish, actual)
    with (output / "MANIFEST-V7-SHA256.csv").open("w", encoding="utf-8", newline="") as stream:
        writer = csv.writer(stream, lineterminator="\n")
        writer.writerow(FIELDS)
        writer.writerows((name, *actual[name]) for name in files)
    return pages, redirects


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="Adresář nad publish/ a manifestem SHA-256.")
    parser.add_argument("--expect", type=Path, help="Referenční manifest pro kontrolu cest, velikostí a SHA-256.")
    parser.add_argument("--verify", action="store_true", help="Znovu ověří existující výstup bez sestavení.")
    args = parser.parse_args()
    files, crlf, source, joined = release_policy()
    output = args.output.resolve()
    expected = read_manifest(args.expect) if args.expect else None
    if args.verify:
        actual = inventory(output / "publish")
        if set(actual) != set(files):
            fail("Distribuce se neshoduje se seznamem povolených cest.")
        verify(actual, read_manifest(output / "MANIFEST-V7-SHA256.csv"))
        if expected is not None:
            verify(actual, expected)
        pages, redirects = validate_site(output / "publish", actual)
    else:
        pages, redirects = build(output, files, crlf, source, joined, expected)
    print(f"PASS: {len(files)} položek, {len(files) - 1} doručovaných souborů, {pages} veřejných adres, {redirects} přesměrování.")


if __name__ == "__main__":
    main()
