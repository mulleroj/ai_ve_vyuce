# Obnova zdrojů a publikace

## Ověřený obnovovací bod

Uchovávat lokální ověřený Git bundle pro zdrojové verze, archiv přesné distribuce a SHA-256 manifest. Před použitím ověřit čitelnost bundlu v samostatném zkušebním klonu, zdrojový SHA, konektivitu objektů a všechny otisky distribučního archivu. Rozpracované změny uchovávat odděleně jako binární patch se zdrojovým SHA.

## Chybná integrace nebo nereprodukovatelné sestavení

Zachovat výsledky, manifesty a dotčenou větev pro analýzu. Ve zkušebním klonu obnovit původní zdrojový SHA, ověřit aplikovatelnost případného patche a porovnat balíček s očekávaným manifestem. Při neshodě najít první rozdílnou položku, ověřit vstupní zdroje a provést dvě nová čistá sestavení.

## Neúspěšný staging

Zaznamenat identifikátor draftu, manifest, stav a diagnostiku. Pro kontrolu použít poslední schválený chráněný náhled. Vytvoření dalšího draftu vyžaduje samostatný souhlas. Je-li živý přístup omezen heslovou bránou, zůstává stav BLOCKED do autorizované přejímky.

## Případná chyba po produkčním vydání

Ověřit aktuální deploy, příčinu chyby a bezpečné nastavení automatického publikování. Po samostatném schválení obnovit poslední známý funkční deploy nebo použít ověřený archiv. Poté potvrdit deploy ID ve veřejné odpovědi a projít klíčové adresy, soubory a přesměrování. Evidovat oba identifikátory, manifest, čas, důvod a schválení.
