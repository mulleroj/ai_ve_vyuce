# Reprodukovatelné sestavení · V7

## Příkazy

Spustit v kořeni integračního worktree. Pro sestavení stačí Python 3.12 nebo novější. Ověřený běh používá místní Python dodaný s Codexem. Pro vizuální QA je potřeba Node.js, zde verze 24.11.1, a Playwright 1.65.0. Závislost je uzamčená v `scripts/publishing/package-lock.json`.

```powershell
python scripts/publishing/build.py <prázdný-adresář-A> --expect docs/visual-pilot-v7/MANIFEST-V7-SHA256.csv
python scripts/publishing/build.py <prázdný-adresář-B> --expect docs/visual-pilot-v7/MANIFEST-V7-SHA256.csv
python scripts/publishing/build.py <adresář-A> --verify --expect docs/visual-pilot-v7/MANIFEST-V7-SHA256.csv
Get-FileHash <adresář-A>/MANIFEST-V7-SHA256.csv,<adresář-B>/MANIFEST-V7-SHA256.csv
```

Adresáře A a B zvolit mimo zdrojový checkout. Každý obsahuje vlastní složku `publish/` a samostatný SHA-256 manifest. Publikačním vstupem je pouze `publish/`. Po neúspěšném běhu zachovat výstup pro diagnostiku a další běh směřovat do nového prázdného adresáře.

```powershell
npm ci --prefix scripts/publishing
node scripts/publishing/node_modules/playwright/cli.js install chromium
node scripts/publishing/visual-qa.mjs <adresář-A>/publish <adresář-QA>
```

V kontrolním režimu authoringu lze spustit `node scripts/build-guide-articles.js --check`, `node scripts/build-magazine-articles.js --check`, `node scripts/build-catalog-pages.js --check`, `node scripts/build-site-header.js --check` a `node scripts/build-site-footer.js --check`. Po záměrné změně vstupů přegenerovat odpovídající HTML, prověřit diff a znovu sestavit. Přesná publikace pracuje s připravenými zdrojovými výstupy a nezávisí na žádné starší výstupní složce. Seznam `scripts/publishing/public-files.json` určuje veřejné cesty, mapu verzovaného zdroje dovednosti a reprodukci konců řádků promptů.

## Výsledek

Každý ze dvou nezávislých finálních výstupů byl sestaven do prázdné složky a opět ověřen samostatným příkazem proti původnímu manifestu V5.1. Shodují se všechny relativní cesty, počty bajtů a SHA-256 všech 283 položek. Jde o 282 doručovaných souborů a soubor `_redirects` se všemi 95 pravidly v identickém pořadí. Sitemap souhlasí s 104 veřejnými HTML adresami. Verifikační HTML pro vyhledávač zůstává mezi doručovanými soubory.

| Manifest nebo artefakt | SHA-256 |
|---|---|
| Původní manifest V5.1 | `9a47faf2a94809e831c5e6e7ce0c6916ced470a65b5e2884912a1bc8e28e6a51` |
| Manifest sestavení C | `e137472d0552cae6fd17bbea66c5cce08e9b797c1c2ae085dcb2cc7907aebbf6` |
| Manifest sestavení D | `e137472d0552cae6fd17bbea66c5cce08e9b797c1c2ae085dcb2cc7907aebbf6` |
| Manifest produkčního základu 12G | `8c7882567e0843886b1a5fbd34e06a46fdea652f1534024b9853fb87ef6565b2` |

V5.1 má v CSV také sloupec o původu souboru. V7 používá tři sloupce `path,bytes,sha256`, proto se liší otisk souboru CSV. Prokázaná shoda V7 a V5.1 platí pro celý obsah `publish/`. Kontrola proti referenci odhalí i jedinou chybějící, změněnou nebo nepovolenou položku. [Manifest V7](MANIFEST-V7-SHA256.csv)
