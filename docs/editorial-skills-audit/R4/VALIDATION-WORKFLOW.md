# Pořadí regenerace a validace článku

Toto je postup [společného standardu 2.0.1](EDITORIAL-STANDARD.md). Spouštěj příkazy z kořene ověřeného checkoutu `mulleroj/ai_ve_vyuce`. Samostatně eviduj verzi zdrojového stromu a schvalovací brány.

## 1. Urči autoritativní vstupy

| Rodina | Autoritativní obsah | Výsledný detail |
| --- | --- | --- |
| Magazín | Záznam v `content/magazine/articles.json` a odpovídající `.body`. Rozvržení tvoří současné `templates/magazine/` a sdílené komponenty. | Kořenové HTML z `scripts/build-magazine-articles.js`. |
| Generovaný návod | Záznam v `content/guides/articles.json`, příslušné fragmenty a jejich v manifestu evidované kontroly obsahu. | Kořenové HTML z `scripts/build-guide-articles.js`. |
| Ruční světlý detail | Samostatné kořenové HTML podle doložené světlé předlohy. Hlavičku a patičku vlastní centrální generátory a sdílené šablony. | Samotný ruční detail se společným rozvržením. Použij statickou patičku a jeden stávající odkaz na `js/site-footer.js`, pokud konkrétní statická výjimka v `scripts/check-site-footer.js` neurčuje jinak. |

U nového článku urči hlavní profil a rozcestník. U existujícího článku zjisti jeho jediného vlastníka v obou manifestech. Katalog `js/site-articles.js` uprav před generátory detailů, protože jejich metadata mohou číst z něj. V téže změně zapiš očekávaný titulek, úvodní popis, datum, štítky a zařazení a podle schválené čisté URL připrav změnu `sitemap.xml`, `_redirects` a `scripts/publishing/public-files.json`. V této fázi ověř syntaxi katalogu (`node --check js/site-articles.js`), cesty ke zdrojům, dohodnuté datum, jedinečnost identifikátorů a formát manifestů. Kontrola zastaralého HTML má význam až po jeho regeneraci.

## 2. Nejprve dokonči všechny relevantní výstupy

1. Uprav přímo autoritativní vstupy. Podle dotčených rodin spusť zápisově `node scripts/build-magazine-articles.js` a/nebo `node scripts/build-guide-articles.js`. U ručního detailu nejprve zapiš úplný detail v existující světlé předloze. Pořadí mezi detaily řídí jejich závislosti a případné odkazy na nový cíl.
2. Teprve když existují výsledné detaily a jejich cíle, spusť `node scripts/build-catalog-pages.js` pro generované rozcestníky. Ruční rozcestníky spravuj v jejich doloženém zdroji.
3. Po regeneraci katalogu proveď **nejprve** `node scripts/build-site-header.js` a **poté** `node scripts/build-site-footer.js`. Toto pořadí sjednotí i hlavičky dotčených rozcestníků. Nepřepisuj dílčí formátování ručně. Pokud některý příkaz vrátil chybu, oprav příslušný zdroj a dokonči znovu jeho navazující výstupy.
4. Až nyní spusť příslušné režimy `--check`. Po rodinách ověř magazín a návod, potom `build-catalog-pages.js --check`, `build-site-header.js --check`, `build-site-footer.js --check` a `node scripts/check-site-footer.js`. Nakonec spusť `node scripts/validate-content.js` a `git diff --check`. Úspěšný výstup s varováním „Probable catalog omission“ neposuzuj jako potvrzení katalogizace. Zkontroluj skutečný katalogový záznam a vyřeš všechny nálezy dotčené změnou.

## 3. Zkontroluj hotový veřejný artefakt

- Spusť `python scripts/publishing/build.py "<prázdný-adresář>"` a `python scripts/publishing/build.py "<adresář>" --verify`. Použij `--expect <referenční CSV>`, pokud se očekává bajtová shoda nebo už byl schválen nový manifest. Porovnej rozdíly proti schválenému základu podle cest, velikostí a SHA‑256.
- Nad samostatně sestavenou distribucí spusť `node scripts/validate-content.js --root "<adresář>/publish"`. Zdrojová kontrola rozlišuje šablony pod `templates/` a fragmenty pod `content/`. Distribuční kontrola kontroluje odkazy až ve skutečném výsledku. Pozitivní a negativní regresní zkoušky má `node --test scripts/validate-content.test.js`.
- V místním náhledu ověř jednu katalogovou položku na detail, datum a jeho formát v HTML a katalogu, metadata, kanonickou URL, sitemapu a případný přímý skok 301 bez řetězení. Ověř primární rozcestník a šest nejnovějších na homepage. Při shodném ISO datu platí pořadí katalogu. Zkontroluj cíleně odkazy, aktivaci kapitol, obrázky, alternativní text a kopii úplného promptu, je-li přítomen. Při nepublikované redakční změně očekávej všech 283 původních položek beze změny. Pilotní URL patří pouze do izolované testovací sestavy.

Následné schvalovací brány určuje [publikační postup](../../visual-pilot-v7/PUBLISHING-WORKFLOW.md). Úspěšná místní validace patří mezi podklady přejímky.
