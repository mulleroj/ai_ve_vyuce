# Budoucí publikační postup AI ve výuce 2.0

1. Založit zdrojovou větev z ověřeného masteru, zapsat výchozí SHA a popsat zamýšlený rozsah. U nového nebo upraveného článku aktualizovat centrální katalog a u nové veřejné adresy HTML, sitemap a seznam souborů.
2. Sestavit čistý balíček z identifikovaného stavu zdrojů podle [postupu sestavení](BUILD-REPRODUCIBILITY-V7.md). Pro přejímku čistý checkout odkazuje na jediný commit.
3. Ověřit manifest, rozsah změn, přesměrování, katalog a vykreslení ve třech viewpotech. Ke změně připojit funkční scénáře. Historické testy evidovat s jejich skutečným výsledkem.
4. Archivovat přesný SHA-256 manifest, jeho vlastní otisk a QA s uvedením zdrojového SHA.
5. Se samostatným souhlasem nahrát schválený adresář `publish/` jako jeden draft chráněného stagingu. Uložit identifikátor draftu, stav `ready`, rozsah souborů a pravidla. Porovnat vzdálené údaje s manifestem.
6. Je-li vyžadována osobní přejímka, zaznamenat rozhodnutí pro přesnou kombinaci zdrojového SHA, manifestu a deploy ID. Heslovou bránu ponechat zapnutou. Pokud živé automatické ověření chráněného obsahu nemá oprávnění, jeho výsledek je BLOCKED.
7. Samostatnou žádostí získat souhlas s integrací do masteru. Bezprostředně předtím doložit, že daná akce v Netlify nespustí publikování. Po změně zdrojových bajtů zopakovat dotčené kroky kontroly a přejímky.
8. Ze skutečného schváleného integračního commitu znovu sestavit čistou produkční distribuci. Její manifest, výstupní bajty a pořadí přesměrování musí odpovídat přijatému kandidátovi.
9. Po uzavření funkčních a publikačních blokátorů vyžádat samostatný souhlas s přesným produkčním balíčkem a případnými souvisejícími kroky v Netlify. Zaznamenat stav automatického publikování, předchozí deploy a sjednaný způsob obnovy.
10. Po schváleném vydání ověřit živý produkční deploy, hlavní stránku, změněné adresy, statické zdroje, klíčová přesměrování a funkce. Při chybě rozhodnout podle [plánu obnovy](ROLLBACK-PLAN-V7.md).
11. Uložit vydávací záznam s repozitářem, zdrojovým SHA, identifikátorem sestavení, SHA manifestu, QA, osobním rozhodnutím, stagingovým deploy ID a produkčním deploy ID.
12. Uchovat předchozí známý funkční deploy, jeho manifest a ověřené balíčky. Ověřovat dostupnost obnovy s předstihem.

## Návrh pro GitHub Actions

Po samostatném schválení přidat kontrolu pro `pull_request` a `workflow_dispatch` s oprávněním `contents: read`. Uložit výstupy do artefaktu označeného SHA. Do běhu patří čistý checkout testovaného SHA, instalace Pythonu 3.12+ a Node 22+, sestavení do dvou prázdných složek, porovnání manifestů, kontrola integrity obou balíčků, instalace závislostí pomocí `npm ci`, instalace Chromium a spuštění `visual-qa.mjs`. Uchovat JSON, snímky při chybě a seznam změněných cest.

Referenční manifest pro kandidáta V7 je součástí tohoto adresáře. U budoucí záměrné změny archivovat porovnání s posledním schváleným manifestem a schválení přesného nového otisku. QA běh má používat pouze čtecí oprávnění a být bez přístupových údajů Netlify. Staging i produkce vyžadují zvláštní schválení. Stávající historické workflow zůstává součástí historie a jeho výsledek má vlastní evidenci.
