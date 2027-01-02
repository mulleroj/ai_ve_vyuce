# AI týdeník – registrace vydání

Veřejný archiv: https://ai-ve-vyuce.netlify.app/co-tyden-v-ai-dal-a-vzal .
Domovská lišta odkazuje na stejný rozcestník a společné menu jej obsahuje v Článcích a novinkách.

Katalog je jediný zdroj pro archiv. Po přijetí a samostatném schválení nového článku pro staging vložte do js/site-articles.js běžný záznam článku s těmito dodatečnými atributy:

    category: 'AI týdeník',
    contentType: 'magazine',
    series: 'Co týden v AI dal… a vzal',
    weeklyIssue: '2026-W53',
    image: 'images/…',  // ověřená grafická karta příslušného vydání

V katalogu je právě jeden záznam na ISO vydání. Pole date je skutečné datum publikace, weeklyIssue je sledované období; např. 3. 1. 2027 je poslední den ISO 2026-W53. Pro archiv se používá weeklyIssue, nikoli datum zveřejnění. Řadí se sestupně, po rocích; JS pouze filtruje již vygenerované skutečné odkazy. Do katalogu nepatří samotný rozcestník, koncept nebo demonstrační záznam.

Generátor: node scripts/build-catalog-pages.js vytváří sedm statických rozcestníků včetně týdeníku. Ověř node scripts/build-catalog-pages.js --check, node scripts/test-weekly-archive.js a běžné kontroly publikace. Týdeníkové články se nadále zobrazí mezi nejnovějšími podle date a v magazínovém přehledu; filtr AI týdeník se objeví po prvním skutečném záznamu. Do článku je vhodné přidat statický odkaz do rozcestníku a volitelnou navigaci mezi sousedními vydáními:

    <nav class="weekly-navigation" data-weekly-navigation aria-label="Další týdenní vydání">
      <h2>Co týden v AI dal… a vzal</h2>
      <div class="weekly-nav-links"><a href="co-tyden-v-ai-dal-a-vzal.html">Všechna vydání</a></div>
    </nav>

Na detailu s touto navigací použij css/weekly-archive.css, js/site-articles.js a následně js/weekly-archive.js. Bez JS je funkční odkaz do archivu. Pozice v chronologii se po přidání nového vydání odvodí z katalogu.

Vizuál lišty: dekorativní výřez z původní schválené AI ilustrace týdeníku, kompozice a text jsou samostatné HTML/CSS/SVG prvky. Veřejný asset je odvozený WebP (pouze re-encoding schváleného obrázku); nejedná se o dokumentární fotografii. Zobrazení bez čísla týdne na evergreen liště. Nesmí se zaměnit se schválenou titulní kartou jednotlivého vydání.

Nedělní redakční automatizace vytváří pouze neveřejné balíčky na Drive. Neprovádí commit, push ani zveřejnění. Integrace skutečně schváleného článku a samotné nasazení jsou stále oddělené, autorizované kroky podle publikačního postupu.
