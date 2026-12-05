# Hierarchie instrukcí a jejich načítání

## Pravidla pro veřejný detail

| Pořadí | Autorita | Rozsah |
| --- | --- | --- |
| 1 | Závazné projektové instrukce v `AGENTS.md` | Projekt, rozsah společných pravidel a katalogový kontrakt. |
| 2 | [Schválený technický a redakční standard](EDITORIAL-STANDARD.md) | Vzhled, centrální komponenty, přístupnost, kontrola, SEO a odkazy na autoritativní postupy. R4 je kandidát pro finální přejímku. |
| 3 | [Hlavní redakční skill](kandidat/ai-ve-vyuce-article-pages/SKILL.md) | Pracovní postup, explicitní načtení referencí, podklady pro volbu a předání. |
| 4 | [Vybraný profil článku](ARTICLE-PROFILES.md) | Specifické části a kontrola konkrétního typu nebo tematické řady. Musí zachovat společné technické, přístupnostní, datové a bezpečnostní požadavky. |
| 5 | Individuální obsahové zadání | Obsah, rozsah, účel a doplňky v mezích projektových pravidel. |

Aktuální uživatelské oprávnění a pravidla prostředí vymezují všechny kroky. Tato projektová tabulka nedává oprávnění k aktivaci, commitu či publikaci. Výslovná změna samotného projektového standardu je samostatné zadání. Referenční historické postupy evidují dřívější stav a používají se v rámci výslovně schváleného historického úkolu.

Při rozporu uveď obě instrukce a jejich soubory, ověř jejich verzi a použij vyšší platnou autoritu. Existující generovaný výstup se upravuje přes manifest a vstupy, případné chybné řešení se opraví v použitém zdroji. Pokud rozhodnutí zůstává otevřené, zastav dotčenou část, popiš rozpor a pokračuj v nezávislé práci. Pro řešení použij projektové komponenty a postupy.

## Načtení v konkrétní relaci

Codex při zahájení běhu objeví projektové instrukce podle kořene a pracovního adresáře. V úvodním kontextu vybírá skilly podle jména, popisu a cesty. Úplný `SKILL.md` dostane až při výběru. Čtyři projektové reference se otevírají výslovně v pořadí, které ukládá kandidát. Nahrazení čtení odhadem nebo jinou šablonou při nedostupnosti zdroje je rozpor se společným postupem. [Načítání AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md) · [Vyhledávání a použití skillů](https://learn.chatgpt.com/docs/build-skills)

Pro přejímku zapiš pracovní adresář, skutečně vybraný skill, jeho verzi, otevřené reference a konkrétní použitá pravidla. Odděl nativní explicitní vložení od implicitní volby bez názvu a od řízené simulace. Budoucí instalaci a návrat popisuje [postup aktivace](ACTIVATION-AND-ROLLBACK.md). Kandidát R4 je dodán mimo vyhledávací kořeny. Pilotní podklady z R3 jsou dostupné v samostatném pracovním stromu mimo budoucí produkční sestavení.
