# Všechny články – sjednocení fotografických náhledů (2. 1. 2027)

Rozsah: pouze rozcestník `/ai`. Původních 91 karet, 70 ikon bez náhledu; 21 karet s již vloženým obrazem je zachováno beze změny. K článkům byly doplněny tematické náhledy bez zásahu do samotných textů, článkových ilustrací, popisků, dat, řazení, filtrů či odkazů.

- 31 již schválených, fotorealistických redakčních ilustrací z Praktických návodů (PR #95, záznam znalostní mapy 6. 12. 2026).
- 15 již zobrazených fotografických náhledů u týchž článků v AI agenti (záznam znalostní mapy 6. 12. 2026). Znovu použity stejné lokální soubory v rámci téhož webu; jednotlivé původní kontakty na autory nejsou v nynějším zdroji doloženy. Nevydávat je za nově získané nebo nově licenčně ověřené fotografie.
- 1 dříve schválená fotografie pro stejný článek z rozcestníku Gemini Notebook, původ a autor doložen v mapě obrazových zdrojů.
- 23 nových ilustračních fotografií Pexels: licence [Pexels](https://www.pexels.com/license/) a přesné originální foto + autor ověřeny 2. 1. 2027. Webové náhledy 800×450 WebP, výřez 16:9. Fotografie jsou tematické, nikoli dokumentace konkrétního produktu, účtu, události či školy; osoby na fotografiích nereprezentují konkrétní tvrzení v článku. Obrázky nesmějí naznačovat doporučení produktu osobou na snímku. Uživatel nechtěl matoucí štítky původu na kartách, evidence je zde a ve strojově čitelném registru.

Registr: `content/catalog/all-articles-card-photos.json` obsahuje 70 přiřazení, cesty a SHA-256; nové fotografie mají autora, původní URL, licenci, popis, redakční důvod a kontrolní součet zdrojového souboru. Existující ilustrace zůstávají nezměněny. Dekorativní náhledy mají prázdný alt, protože jejich význam je v titulku a perexu (redakční manuál). Zdroje nejsou načítány přímo od externího poskytovatele, všechny obrázky jsou místní.

Generátor: `scripts/build-catalog-pages.js` načte mapu pouze pro seznam `/ai`; pokud má článek v hlavním katalogu vlastní grafiku, má přednost. Ostatní rozcestníky a úvodní stránka používají původní pravidla výběru obrázků. Při dalším přidání článku zkontrolovat přiměřený vizuál a práva; nepoužívat jeho infografiku jako automatický náhled, pokud není schválena.

Změna je vizuální, nikoli nová odborná kontrola. Živý web neměnit bez samostatného souhlasu.
