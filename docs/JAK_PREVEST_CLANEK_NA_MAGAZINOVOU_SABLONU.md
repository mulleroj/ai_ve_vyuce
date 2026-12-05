# Jak převést další článek na magazínovou šablonu

Magazínové stránky se skládají lokálně příkazem `node scripts/build-magazine-articles.js`. Výsledné soubory v kořeni projektu jsou plné statické HTML stránky; čtení článku ani navigace v obsahu nečekají na JavaScript.

## Postup pro nový článek

1. Uložte pouze vnitřek původního `.article-content` do samostatného souboru `content/magazine/<nazev>.body`. Jde o HTML fragment bez přípony `.html`, aby jej katalogový validátor nezaměnil za veřejnou stránku. Zachovejte veškerý text, prompty, odkazy, obrázky, popisky a obsahové bloky.
2. Přidejte záznam do `content/magazine/articles.json`: cestu k obsahu, drobečky, perex, štítek rubriky, SEO metadata, případný úvodní obrázek, související odkazy. Použijte ověřené redakční údaje. Článkové odkazy patří do souvisejícího čtení. Společnou patičku vytváří centrální generátor.
3. V `js/site-articles.js` přidejte nebo aktualizujte katalogový záznam a nastavte `contentType: 'magazine'` pouze pro stránku, která používá tuto šablonu. Datum musí souhlasit s publikovaným datem článku.
4. Vygenerujte stránky: `node scripts/build-magazine-articles.js`.
5. Ověřte výstup příkazy `node scripts/build-magazine-articles.js --check` a `git diff --check`. Zkontrolujte zdroj a hotový balíček podle [společného redakčního standardu](editorial-skills-audit/R4/EDITORIAL-STANDARD.md), včetně náhledu na mobilu i desktopu.

## Co přebírá společná šablona

`templates/magazine/*.tpl` skládá záhlaví a úvod článku, postranní obsah, návrat nahoru a související čtení. Výslednou hlavní hlavičku a patičku dodává `scripts/render-site-layout.js` přes centrální šablony. Případná historická pole `footerLinks` nezakládají samostatnou veřejnou patičku. Magazín používá `css/magazine-article.css` a stávající společnou obsluhu navigace.

Generátor sestaví „V tomto článku“ z nadpisů H2/H3 v těle článku. Zachová existující ID, chybějícím vytvoří stabilní kotvy, upraví kolize a vypíše dostupné odkazy přímo do HTML. Viditelná čísla z textu nadpisů odstraní pouze v odkazech obsahu, takže se nezdvojují se značkami seznamu. Článek bez nadpisů H2/H3 dostane jednosloupcový rozvrh a žádné prázdné menu.

Obsah těla se načítá z `content/magazine/*.body`; stránky v kořeni jsou publikované výstupy a neupravují se ručně. Pro náhled použijte lokální statický výstup. Staging, přejímku, integraci a ruční vydání řídí [publikační postup](visual-pilot-v7/PUBLISHING-WORKFLOW.md).
