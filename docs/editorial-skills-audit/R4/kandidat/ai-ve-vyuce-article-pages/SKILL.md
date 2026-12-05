---
name: ai-ve-vyuce-article-pages
description: Vytváří, upravuje a technicky integruje veřejné detailní články webu AI ve výuce v repozitáři mulleroj/ai_ve_vyuce. Vybere existující světlou předlohu, obsahový profil a rozcestník a ověří katalog i distribuční výstup. Rozsah zahrnuje redakční práci na tomto webu.
metadata:
  version: "2.0.1"
---

# AI ve výuce · redakční skill 2.0.1

## Vstup do projektu

Ověř kořen repozitáře `mulleroj/ai_ve_vyuce` a otevři kořenový `AGENTS.md`. U místního worktree ověř shodu repozitáře podle jeho Git vzdáleného zdroje, případně podle uživatelem výslovně identifikované pracovní kopie. Cesty níže vždy řeš z kořene ověřeného checkoutu. Pro zadání mimo tento projekt nebo mimo tvorbu jeho veřejného článku pokračuj běžným postupem dané práce.

## Povinné projektové reference

Před rozhodnutím o článku výslovně otevři a přečti následující čtyři soubory v uvedeném pořadí. V seznamu skillů vidíš metadata. Obsah těchto referencí získáš čtením souborů v projektu.

1. `docs/editorial-skills-audit/R4/INSTRUCTION-HIERARCHY.md` určuje přednost projektových pokynů a rozhodnutí při konfliktu. Ujasni rozsah oprávnění.
2. `docs/editorial-skills-audit/R4/EDITORIAL-STANDARD.md` určuje společný vzhled, přístupnost, zdroje, katalog, SEO i publikační brány. Z něj otevři navázaný `VALIDATION-WORKFLOW.md` před úpravou zdrojů nebo plánováním kontrol.
3. `docs/editorial-skills-audit/R4/PROFILE-SELECTION.md` rozlišuje hlavní technický a obsahový profil, rozcestník a doplňky. U existující stránky ověř vlastnictví v obou manifestech `content/magazine/articles.json` a `content/guides/articles.json`.
4. `docs/editorial-skills-audit/R4/ARTICLE-PROFILES.md` určuje předlohu, povinnosti a kontrolní body zvoleného profilu. Přečti příslušnou položku a otevři její skutečný zdroj nebo příslušný projektový návod.

Pokud některý povinný podklad chybí nebo je nečitelný, uveď přesnou projektovou cestu a odlož rozhodnutí o technickém provedení, které na něm závisí. Chybějící pravidla lze doplnit z oprávněného zdroje projektu. Historická předloha ani jiný design je nenahrazují.

## Tvorba a předání

- Pro magazín použij `docs/JAK_PREVEST_CLANEK_NA_MAGAZINOVOU_SABLONU.md`, pro generovaný návod `docs/guides-template.md` a pro ruční světlou rodinu odpovídající existující detail z matice. U výukového skillu rozliš veřejný webový průvodce a vlastní žákovský materiál.
- Zapiš zdroj, primární rozcestník, jeden technický a jeden hlavní obsahový profil a zdůvodnění z matice. Zachovej schválené znění, stabilní kotvy, datum a URL v rozsahu zadání. Katalog uprav před generováním. Kontroly hotového HTML spusť po příslušné regeneraci v přesném pořadí společného postupu.
- V předání uveď, které povinné reference jsi otevřel a konkrétní pravidlo z každé, které ovlivnilo výběr nebo kontrolu. U autorizované přípravy vydání otevři `docs/visual-pilot-v7/PUBLISHING-WORKFLOW.md` a `docs/visual-pilot-v7/BUILD-REPRODUCIBILITY-V7.md`. Samostatné souhlasy ke stagingu, integraci a zveřejnění určuje aktuální zadání a publikační postup.
