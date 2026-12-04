'use strict';

(() => {
  const outputTypes = new Map([
    ['summary', [
      'Souhrn učiva',
      'Začni hlavní myšlenkou v jedné větě. Roztřiď klíčové informace do krátkých tematických bloků. Uzavři je přehledem toho, co si má žák zapamatovat.'
    ]],
    ['notes', [
      'Strukturované studijní poznámky',
      'Použij nadpisy, zanořené odrážky a stručné definice. U každého klíčového pojmu vysvětli jeho vztah k dalším pojmům. Rozliš hlavní učivo a doplňující poznámky.'
    ]],
    ['guide', [
      'Studijní průvodce',
      'Rozděl studium do kroků v logickém pořadí. U každého kroku vysvětli, co si má žák ve zdrojích přečíst, co má zvládnout a jak si ověří porozumění. Zakonči kontrolním seznamem.'
    ]],
    ['questions', [
      'Kontrolní otázky',
      'Seřaď otevřené otázky od vybavení pojmů po vysvětlení souvislostí. U náročnějších otázek žádej zdůvodnění. Stručné očekávané odpovědi dej do oddělené části až za otázky.'
    ]],
    ['quiz', [
      'Procvičovací test',
      'Připrav očíslované úlohy s jasnými pokyny. Střídej výběr odpovědi a krátkou otevřenou odpověď, pokud to učivo umožňuje. Na konec přidej oddělený klíč se stručným zdůvodněním a bodováním.'
    ]],
    ['flashcards', [
      'Kartičky k opakování',
      'Vytvoř textové dvojice Přední strana a Zadní strana. Každá kartička ověřuje jeden pojem, vztah nebo postup. Otázka má být jednoznačná a odpověď krátká.'
    ]],
    ['worksheet', [
      'Pracovní list',
      'Nejprve napiš krátké pokyny pro žáky. Úlohy postupně veď od práce se zdrojem k použití nebo vysvětlení učiva. Označ úlohy a prostor k odpovědi. Řešení odděl do části pro učitele.'
    ]],
    ['discussion', [
      'Otázky k diskusi',
      'Začni otevřenou úvodní otázkou. Přidej otázky k porovnání pohledů, práci s důkazy a zdůvodnění názoru. Uveď navazující podněty a možnost krátké závěrečné reflexe.'
    ]],
    ['explanation', [
      'Vysvětlení složitých pojmů',
      'Každý pojem nejprve vysvětli běžným jazykem a potom přesněji. Ukaž souvislost se známým učivem a podložený příklad, pokud ho máš. Přidej otázku, která odhalí možné nepochopení.'
    ]],
    ['selfStudy', [
      'Návrh aktivit pro samostudium',
      'Navrhni posloupnost samostatných aktivit. U každé uveď účel, odhad času, práci s konkrétním zdrojem, očekávaný výsledek a způsob vlastní kontroly. Odliš základní a volitelnou část.'
    ]]
  ]);

  const lengths = new Map([
    ['short', 'Stručná. Vyber jen nejdůležitější body nebo několik reprezentativních úloh.'],
    ['medium', 'Střední. Pokryj hlavní části tématu a rozveď ty, které jsou důležité pro vzdělávací cíl.'],
    ['long', 'Podrobná. Rozpracuj všechny relevantní části tématu, pokud to dovolí podklady.']
  ]);

  const difficulties = new Map([
    ['basic', 'Základní. Piš krátce, vysvětli odborné pojmy a postupuj po malých krocích.'],
    ['standard', 'Běžná. Počítej se znalostmi odpovídajícími ročníku a veď žáka k pochopení souvislostí.'],
    ['advanced', 'Náročnější. Podporuj zdůvodnění, porovnávání a přenos poznatků do jiných situací.']
  ]);

  const form = document.getElementById('notebook-prompt-form');
  const fields = document.getElementById('notebook-prompt-fields');
  const result = document.getElementById('notebook-prompt-result');
  const copyButton = document.getElementById('notebook-copy');
  const status = document.getElementById('notebook-status');
  const requiredText = form.querySelectorAll('input[required], textarea[required]');

  function buildPrompt({ subject, audience, topic, goal, adaptation, instructions }, type, length, difficulty) {
    const [title, guidance] = type;
    return [
      'V Gemini Notebooku připrav v konverzaci nad zdroji následující textový výstup v češtině.',
      [
        `Předmět: ${subject}`,
        `Ročník nebo typ školy: ${audience}`,
        `Výukové téma: ${topic}`,
        `Vzdělávací cíl: ${goal}`,
        `Typ výstupu: ${title}`,
        `Přibližná délka: ${length}`,
        `Obtížnost: ${difficulty}`,
        ...(adaptation ? [`Přizpůsobení žákům: ${adaptation}`] : []),
        ...(instructions ? [`Další pokyny: ${instructions}`] : [])
      ].join('\n'),
      `Struktura výstupu\n${guidance}`,
      [
        'Práce se zdroji',
        '- Pracuj primárně se zdroji vloženými do tohoto notebooku. Zachovej věcnou přesnost a přizpůsob jazyk i míru detailu uvedené cílové skupině.',
        '- Uváděj konkrétní příklady, pokud jsou podložené vloženými zdroji.',
        '- U důležitých tvrzení uveď odkaz nebo citaci zdroje, pokud ji notebook dokáže poskytnout. Nevymýšlej citace ani odkazy.',
        '- Výslovně označ, co ve zdrojích chybí nebo v čem si zdroje odporují. Odděl doložené informace od nejistoty a nedomýšlej nepodložené skutečnosti.',
        '- Neuváděj osobní údaje žáků, ani pokud se objevují ve zdrojích.'
      ].join('\n')
    ].join('\n\n');
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    for (const input of requiredText) {
      input.setCustomValidity(input.value.trim() ? '' : 'Vyplňte toto pole textem.');
    }
    if (!form.reportValidity()) return;

    const values = Object.fromEntries(new FormData(form));
    for (const name of Object.keys(values)) values[name] = values[name].trim();
    const type = outputTypes.get(values.type);
    const length = lengths.get(values.length);
    const difficulty = difficulties.get(values.difficulty);
    if (!type || !length || !difficulty) {
      status.textContent = 'Vyberte platný typ výstupu, délku a obtížnost.';
      return;
    }

    result.value = buildPrompt(values, type, length, difficulty);
    result.readOnly = false;
    copyButton.disabled = false;
    status.textContent = 'Prompt je připravený k úpravě nebo zkopírování.';
    result.focus();
    result.setSelectionRange(0, 0);
    result.scrollTop = 0;
  });

  form.addEventListener('input', (event) => {
    if (event.target.validity?.customError) event.target.setCustomValidity('');
  });

  result.addEventListener('input', () => {
    copyButton.disabled = !result.value.trim();
    status.textContent = '';
  });

  copyButton.addEventListener('click', async () => {
    const text = result.value;
    try {
      await navigator.clipboard.writeText(text);
      if (result.value === text) status.textContent = 'Prompt byl zkopírován do schránky.';
    } catch {
      if (result.value !== text) return;
      result.focus();
      result.select();
      status.textContent = 'Schránka není dostupná. Označený prompt zkopírujte klávesami Ctrl+C nebo ⌘+C.';
    }
  });

  form.addEventListener('reset', () => {
    for (const input of requiredText) input.setCustomValidity('');
    result.value = '';
    result.readOnly = true;
    copyButton.disabled = true;
    status.textContent = 'Formulář byl vymazán.';
  });

  fields.disabled = false;
})();
