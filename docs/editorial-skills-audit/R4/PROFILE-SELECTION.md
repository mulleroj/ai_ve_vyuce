# Výběr a kombinování profilů

Každý článek má právě jeden **hlavní technický profil** a jeden **hlavní obsahový profil** z matice. Samostatně zapiš primární rozcestník, tematické kategorie a štítky, případnou skutečnou řadu a volitelné komponenty. R4 tím netvoří žádnou novou hodnotu v `js/site-articles.js`.

## Technický profil

| Profil | Určující podmínka | Zdroj a kontrola |
| --- | --- | --- |
| Magazín | Záznam existuje v `content/magazine/articles.json`. Pro schválenou tvorbu nového T01 nebo T07 je to výchozí rodina. | `content/magazine/*.body`, `templates/magazine/`, `scripts/build-magazine-articles.js --check`. |
| Generovaný návod | Záznam existuje v `content/guides/articles.json` nebo byl pro nový T02/T03 schválen konkrétní vstup do této pilotní rodiny. | Manifest a fragmenty `content/guides/`, `scripts/build-guide-articles.js --check`. |
| Ruční světlý detail | Záznam chybí v obou manifestech a jde o existující ruční detail, nový typ s doloženou ruční předlohou nebo T02/T03 mimo schválenou návodovou rodinu. | Odpovídající existující stránka z matice, strukturálně shodná varianta a společná hlavička a patička z aktuálních generátorů. `tool-guide-page` a `workflow-philosophy` jsou varianty v této rodině. |

Při úpravě určuje vlastnictví konkrétního souboru v manifestu technický profil, i když účel článku vychází z jiné tematické rubriky. Při shodě v obou manifestech eviduj spor o vlastnictví a zastav úpravu výstupu, dokud nebude určen jediný zdroj. Prefix URL, `category` a `contentType` mohou objasnit zařazení. Vlastnictví stránky musí potvrdit manifest nebo samotný ruční detail.

## Hlavní obsah a kombinace

1. **Převzatý detail.** Vycházej z hlavního účelu a existujícího primárního vstupu. Při pouhé úpravě názvu, obsahu nebo ilustrace ponech způsob sestavení, zařazení a stabilní cestu vlastníka.
2. **Nový obsah.** Má-li zadání určitou roli v zavedené sérii nebo rozcestníku, zvol T05, T06, T08 nebo T11 podle konkrétního plánu. Samotné tematické slovo v titulku tuto roli neurčuje. Je-li zadáním veřejné představení vzdělávacího balíčku, vyber T10. Je-li hlavním použitím čtenáře převzít kolekci promptů, vyber T09. Poté rozliš zpravodajství (T01), didaktickou argumentaci (T07), přehled konkrétního nástroje od nastavení (T04), vícefázový opakovatelný postup (T03) a samostatnou praktickou úlohu (T02). Dokumentuj výběr podle čtenáře a výsledku.
3. **Více kategorií.** Vyber jeden hlavní obsahový profil a jeden primární rozcestník. Další užitečná zařazení zaznamenej podle skutečné logiky katalogu a existujících polí. Tematické štítky ani případné sekundární časté použití obsahu nemění technický profil. Série vyžaduje doloženou návaznost na rozcestník nebo sousední díly. U otevřeného rozporu o pořadí, primárním rozcestníku nebo změně obálky se drž hierarchie instrukcí.
4. **Doplňky.** Přidávej podle potřeby úplný kopírovatelný prompt, grafiku, tabulku, aktivitu, dostupný soubor ke stažení nebo produktový odkaz. Každý doplněk dědí společný standard a používanou rodinu, u souboru ke stažení eviduj zvlášť zdroj a verzi.
5. **Evidence rozhodnutí.** Před editací zapiš `stránka nebo pracovní slug; technický profil; T01–T11; primární rozcestník; témata; série a pořadí; komponenty; vlastník a kontrolní příkaz`. Pokud není rozhodnuto o nové URL, ještě ji nepřidávej do veřejné inventury.

| Hraniční zadání | Výsledek podle účelu |
| --- | --- |
| Nová funkce AI agentů s krátkým praktickým dopadem | T01, téma AI agenti. T05 vznikne pro samostatnou kapitolu začleněnou do tematického průvodce. |
| Opakovatelná příprava materiálu s výslednou infografikou | T03, infografika jako komponenta. Jestliže hlavní hodnota spočívá v převzetí kolekce hotových zadání, T09. |
| Úvod do nástroje doplněný jedním krátkým školním postupem | T04 se školním příkladem. Samostatná školní úloha s jasným výsledkem je T02. |
| Programovací workflow do série Vibe Coding | T06, technická rodina podle vlastnictví. T03 s tematickým štítkem Vibe Coding stačí pro obecné učitelské workflow mimo řadu. |
| Didaktický text odkazující na filozofickou sérii | T07. T08 odpovídá samostatnému eseji nebo určenému dílu série. |
| Představení existujícího učitelského skillu s ukázkou | T10. Zadání na vytvoření žákovského pracovního listu směřuje k příslušné vzdělávací dovednosti. |
