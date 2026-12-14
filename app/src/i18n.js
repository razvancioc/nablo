// Interface language. Romanian is the source language of the code; English is applied on top:
// whole labels by exact match, longer sentences by patterns that keep names and numbers.
(function () {
  let lang = 'ro';
  try { lang = localStorage.getItem('calcul.lang') || ((navigator.language || '').toLowerCase().startsWith('ro') ? 'ro' : 'en'); } catch (e) { /* no storage */ }

  const EXACT = {
    'definește ·': 'defines ·', 'afișează ·': 'shows ·', 'alege unitatea ·': 'picks the unit ·', 'sau Ctrl+– indice · Ctrl+G literă grecească ·': 'or Ctrl+– subscript · Ctrl+G Greek letter ·',
    'funcție ·': 'function ·', 'matrice ·': 'matrix ·', 'interval ·': 'range ·', 'program ·': 'program ·', '· ⇧↵ rând nou': '· ⇧↵ new line', 'Caută': 'Search',
    'Exemplu arbore': 'Shaft example', 'Pagina': 'Page', 'din': 'of', 'Clic ca să schimbi numele': 'Click to rename', 'scrie := ·': 'types := ·', 'α  următoarea literă devine grecească': 'α  next letter becomes Greek', 'Margini': 'Margins', 'Exact (mm)': 'Exact (mm)', 'Personalizat…': 'Custom…',
    'Normal (25,4 mm)': 'Normal (25.4 mm)', 'Îngust (12,7 mm)': 'Narrow (12.7 mm)', 'Moderat (19,1 / 25,4 mm)': 'Moderate (19.1 / 25.4 mm)', 'Lat (50,8 / 25,4 mm)': 'Wide (50.8 / 25.4 mm)', 'Limbă': 'Language',
    'Calcul': 'Math', 'Text': 'Text', 'Grafic': 'Plot', 'Imagine': 'Image', 'Script': 'Script',
    'Variabile': 'Variables', 'Cuprins': 'Outline', 'Istoric': 'History', 'Caută': 'Search',
    'Foaie': 'Sheet', 'Pagină': 'Page', 'Limbă': 'Language', 'Vizualizare': 'View', 'Salvat': 'Saved', 'Modificat': 'Edited',
    'Salvează': 'Save', 'Salvează…': 'Save…', 'Anulează': 'Undo', 'Refă': 'Redo', 'Mărește': 'Zoom in', 'Micșorează': 'Zoom out',
    'Totul calculat': 'All calculated', 'Arată': 'Show', 'Document': 'Document', 'Format': 'Paper', 'Orientare': 'Orientation',
    'Portret': 'Portrait', 'Peisaj': 'Landscape', 'Margini (mm)': 'Margins (mm)', 'Dimensiune': 'Size',
    'Pagini la tipărire': 'Printed pages', 'Primul indice în matrice': 'First array index',
    'St': 'L', 'Sus': 'T', 'Dr': 'R', 'Jos': 'B', 'Stânga': 'Left', 'Dreapta': 'Right',
    'Rezultat': 'Result', 'Definiție': 'Definition', 'Definiție cu rezultat': 'Definition with result', 'Funcție': 'Function',
    'Verificare': 'Check', 'Simbolic': 'Symbolic', 'Expresie': 'Expression', 'Editează': 'Edit', 'Șterge': 'Delete',
    'Afișare': 'Display', 'Zecimale': 'Decimals', 'Zecimale ': 'Decimals ', 'nimic': 'nothing', 'Depinde de': 'Depends on', 'Folosit în': 'Used in',
    'Afișează în': 'Show in', 'În alte unități': 'In other units', 'Mai puține zecimale': 'Fewer decimals', 'Mai multe zecimale': 'More decimals',
    'Condiția este îndeplinită': 'The condition holds', 'Condiția nu este îndeplinită': 'The condition fails',
    'Fără valoare încă.': 'No value yet.', 'calcule': 'calculations', 'texte': 'texts', 'verificări trec': 'checks pass', 'eroare': 'error', 'erori': 'errors',
    'funcție': 'function', 'Toate verificările trec': 'All checks pass',
    'Selectează un calcul ca să-i vezi valoarea în alte unități, de ce depinde și unde mai e folosit.': 'Select a calculation to see its value in other units, what it depends on and where it is used.',
    'Selectează un calcul ca să-i vezi valoarea, unitățile și legăturile.': 'Select a calculation to see its value, units and links.',
    'Variabilele definite cu := apar aici.': 'Variables defined with := appear here.', 'Nicio variabilă cu acest nume.': 'No variable with this name.',
    'Niciun text găsit.': 'No text found.', 'Textele îngroșate sau mari devin titluri aici.': 'Bold or large texts become headings here.',
    'Versiuni păstrate în acest browser': 'Versions kept in this browser',
    'Versiunile apar aici când deschizi sau salvezi foaia, și automat la câteva minute cât lucrezi.': 'Versions appear here when you open or save the sheet, and every few minutes while you work.',
    'Deschis': 'Opened', 'Automat': 'Automatic', 'Înainte de revenire': 'Before restore', '‹ Înapoi': '‹ Back',
    'Ce s-a schimbat de atunci până acum': 'What changed since then', 'Revino la această versiune': 'Restore this version',
    'Nicio diferență față de foaia de acum.': 'No differences from the current sheet.', 'Rezultate schimbate': 'Changed results', 'Compar…': 'Comparing…',
    'Include': 'Include', 'Permite scripturile': 'Allow scripts', 'Python e gata': 'Python is ready', 'Se încarcă Python…': 'Loading Python…',
    'Fișierul conține scripturi JavaScript sau Python. Rulează-le doar dacă ai încredere în cine l-a scris.': 'This file contains JavaScript or Python scripts. Run them only if you trust whoever wrote it.',
    'Grafic · clic pentru a-l modifica': 'Plot · click to edit', 'Diagramă din fișier · doar citire': 'Chart from file · read only',
    'Bloc de rezolvare · clic pe un calcul ca să-l modifici': 'Solve block · click a calculation to edit it', 'Tabelul nu a putut fi citit': 'The table could not be read',
    'Verificare îndeplinită': 'Check passes', 'Verificare neîndeplinită': 'Check fails',
    'Document gol': 'Blank document', 'Foaie albă': 'Empty sheet', 'Document nou': 'New document', 'Arbore la torsiune': 'Shaft in torsion',
    'Diametru necesar, grafic, program': 'Required diameter, plot, program', 'Grindă simplu rezemată': 'Simply supported beam',
    'Sarcină uniformă: reacțiuni, moment, săgeată': 'Uniform load: reactions, moment, deflection', 'Asamblare cu șurub': 'Bolted joint',
    'Forță de strângere și tensiuni': 'Clamping force and stresses', 'Oscilator amortizat': 'Damped oscillator', 'Ecuație diferențială cu rkfixed': 'Differential equation with rkfixed',
    'Calcul nou (scrie direct pe foaie)': 'New calculation (type straight on the sheet)', 'Text nou (sau tasta " pe foaie)': 'New text (or press " on the sheet)',
    'Grafic XY': 'XY plot', 'Script JavaScript sau Python': 'JavaScript or Python script', 'Inserează imagine': 'Insert image',
    'Anulează (⌘Z)': 'Undo (⌘Z)', 'Refă (⇧⌘Z)': 'Redo (⇧⌘Z)', 'Document nou ': 'New document', 'Deschide .mcdx (⌘O)': 'Open .mcdx (⌘O)', 'Deschide': 'Open', 'Deschide…': 'Open…',
    'Include altă foaie (.mcdx)': 'Include another sheet (.mcdx)', 'Include altă foaie': 'Include another sheet', 'Include altă foaie…': 'Include another sheet…',
    'Exportă PDF': 'Export PDF', 'Exportă PDF ca imagine': 'Export PDF as image', 'Alege „Salvează ca PDF” în fereastra de tipărire.': 'Choose “Save as PDF” in the print window.', 'Tipărirea nu merge aici; folosesc PDF-ul ca imagine.': 'Printing is not available here; making the PDF as an image.', 'Exportă variabilele în Excel': 'Export variables to Excel', 'Export Excel': 'Export Excel', 'Salvează .mcdx (⌘S)': 'Save .mcdx (⌘S)',
    'Inspector': 'Inspector', 'Bară laterală': 'Sidebar', 'Instalează pe Mac': 'Install on Mac', 'Deschide aplicația': 'Open the app',
    'Fișier': 'File', 'Inserează': 'Insert', 'Imagine…': 'Image…', 'Script JavaScript': 'JavaScript script', 'Script Python': 'Python script', 'Mărime reală': 'Actual size',
    'Editor calcul': 'Math editor', 'Expresie ': 'Expression', 'definește': 'define', 'egal (ecuație)': 'equals (equation)', 'program': 'program',
    'Gata ↵': 'Done ↵', 'Editor grafic': 'Plot editor', 'Contur': 'Contour', '+ Curbă': '+ Trace', 'Șterge curba': 'Delete trace', 'Titlu': 'Title', 'Rotire': 'Rotation', 'Înclinare': 'Tilt',
    'X poate fi o variabilă de tip interval sau un nume nou (se alege automat −10…10)': 'X can be a range variable or a new name (−10…10 is chosen automatically)',
    'Clic pe foaie și scrie pentru un calcul nou; „ pentru text': 'Click the sheet and type for a new calculation; " for text',
    'Salvează documentul': 'Save the document', 'Fișierul .mcdx se scrie direct pe Mac, la calea de mai jos.': 'The .mcdx file is written straight to your Mac, at the path below.',
    'Lasă fișierul .mcdx sau imaginea aici': 'Drop the .mcdx file or image here', 'Se deschide…': 'Opening…', 'Șabloane': 'Templates', 'Limbaj': 'Language', 'Cod': 'Code',
    'Titlu': 'Heading', 'Subtitlu': 'Subheading', 'Normal': 'Normal', 'Verificări': 'Checks', 'Fără titlu': 'Untitled', 'Exemplu arbore': 'Shaft example',
    'Unitate (SI)': 'Unit (SI)', 'Valoare': 'Value', 'Variabilă': 'Variable', 'Am redeschis documentul la care lucrai.': 'Reopened the document you were working on.',
    'Imaginea nu poate fi citită.': 'The image cannot be read.', 'Foaia e goală': 'The sheet is empty', 'Pregătesc PDF-ul…': 'Preparing the PDF…',
    'Se încarcă motorul simbolic…': 'Loading the symbolic engine…', 'Python calculează…': 'Python is calculating…',
    'Se încarcă Python (prima dată durează câteva secunde)…': 'Loading Python (the first time takes a few seconds)…',
    'Python rulează doar în aplicație, în browser': 'Python only runs in the app, in the browser', 'Motorul simbolic nu este disponibil': 'The symbolic engine is not available',
    'Salvarea nu a mers aici. Instalează aplicația pe Mac.': 'Saving did not work here. Install the app on your Mac.',
    'Date de intrare': 'Input data', 'Moment de torsiune': 'Torque', 'Diametru necesar': 'Required diameter', 'Funcții proprii': 'User functions',
    'Program și rezolvare de ecuații': 'Program and equation solving', 'Diagrama de moment': 'Bending moment diagram', 'Reacțiuni și moment maxim': 'Reactions and maximum moment',
    'Secțiunea de calcul': 'Design cross-section', 'Forța de strângere și tensiunea': 'Clamping force and stress', 'Deplasarea x(t)': 'Displacement x(t)',
    'Arbore de transmisie: predimensionare la torsiune': 'Drive shaft: preliminary sizing in torsion',
    'Exemplu de lucru. Apasă pe orice calcul ca să-l modifici; rezultatele se recalculează imediat.': 'Worked example. Click any calculation to change it; results update immediately.',
    'coeficient de siguranță față de τ admisibil': 'safety factor against allowable τ', 'Grafic: tensiunea în funcție de diametru': 'Plot: stress versus diameter',
    'τ (MPa) față de D (mm)': 'τ (MPa) versus D (mm)', 'Grindă simplu rezemată cu sarcină uniform distribuită': 'Simply supported beam with uniformly distributed load',
    'Modifică datele de intrare; restul se recalculează.': 'Change the input data; everything else updates.', 'M (kN·m) în lungul grinzii (m)': 'M (kN·m) along the beam (m)',
    'Asamblare cu șurub pretensionat': 'Preloaded bolted joint', 'Oscilator masă–arc cu amortizare': 'Damped mass–spring oscillator',
    'm·x″ + c·x′ + k·x = 0, rezolvată numeric (Runge–Kutta).': 'm·x″ + c·x′ + k·x = 0, solved numerically (Runge–Kutta).',
  };
  // [RO pattern, EN replacement]; names and numbers pass through
  const PAT = [
    [/^(\d+) erori$/, '$1 errors'], [/^(\d+) eroare$/, '$1 error'], [/^(\d+) calcule · (\d+) texte$/, '$1 calculations · $2 texts'],
    [/^(\d+) (verificare nu trece|verificări nu trec)$/, (m, n) => `${n} ${n === '1' ? 'check fails' : 'checks fail'}`],
    [/^matrice (\d+)×(\d+)$/, 'matrix $1×$2'], [/^(\d+) valori$/, '$1 values'], [/^Pagina (\d+) din (\d+)$/, 'Page $1 of $2'], [/^din (\d+)$/, 'of $1'],
    [/^(\d+) (definiție|definiții) preluate/, (m, n) => `${n} definition${n === '1' ? '' : 's'} included`], [/ · (\d+) cu erori în foaia inclusă$/, ' · $1 with errors in the included sheet'],
    [/^Foaia citește date din /, 'This sheet reads data from '], [/^Alege (.+)$/, 'Choose $1'],
    [/^Azi, /, 'Today, '], [/^Ieri, /, 'Yesterday, '],
    [/^Salvat ca (.+)\.zip\. Șterge „\.zip” din nume ca să-l deschizi\.$/, 'Saved as $1.zip. Remove “.zip” from the name to open it.'],
    [/^Salvat în (.+)$/, 'Saved to $1'], [/^Salvat (.+)$/, 'Saved $1'], [/^Exportat (.+)$/, 'Exported $1'], [/^Deschis: (.+)$/, 'Opened: $1'],
    [/^Pregătesc PDF-ul… pagina (\d+) din (\d+)$/, 'Preparing the PDF… page $1 of $2'], [/^Nu am putut face PDF-ul: /, 'Could not make the PDF: '],
    [/^Nu am putut deschide fișierul: /, 'Could not open the file: '], [/^Eroare la salvare: /, 'Save error: '], [/^Nu am putut scrie fișierul: /, 'Could not write the file: '],
    [/^Nu am putut citi versiunea: /, 'Could not read the version: '], [/^Eroare la pornire: /, 'Startup error: '],
    [/^Am revenit la versiunea din (.+)\. Versiunea de dinainte e și ea în istoric\.$/, 'Restored the version from $1. The previous version is in the history too.'],
    [/^(.+) e legat de „(.+)”$/, '$1 is linked to “$2”'], [/^(.+) e inclus\. Definițiile lui se pot folosi sub această linie\.$/, '$1 is included. Its definitions can be used below this line.'],
    [/^Lipsește fișierul „(.+)”\. Apasă „Alege fișierul” din bara de sus a foii\.$/, 'Missing file “$1”. Press “Choose” in the bar at the top of the sheet.'],
    [/^Se încarcă (.+)…$/, 'Loading $1…'],
    [/^(.+) nu este definit$/, '$1 is not defined'], [/^Funcția (.+) nu este definită$/, 'The function $1 is not defined'], [/^(.+) nu este o funcție$/, '$1 is not a function'], [/^(.+) este o funcție$/, '$1 is a function'],
    [/^(.+) primește (\d+) argumente$/, '$1 takes $2 arguments'], [/^Dă o valoare de pornire pentru (.+)$/, 'Give a starting value for $1'],
    [/^Caracter neașteptat: „(.+)”$/, 'Unexpected character: “$1”'], [/^Neașteptat: „(.+)”$/, 'Unexpected: “$1”'], [/^Lipsește „(.+)”$/, 'Missing “$1”'],
    [/^Scripturile din acest fișier sunt oprite\. Apasă „Permite scripturile” sus pe foaie\.$/, 'Scripts in this file are blocked. Press “Allow scripts” at the top of the sheet.'],
    [/^(\w+): rezultatul nu este un număr finit$/, '$1: the result is not a finite number'], [/^(\w+): lista rezultată este goală$/, '$1: the returned list is empty'],
    [/^(\w+): scriptul nu a întors nimic \(folosește return în JS sau ultima expresie în Python\)$/, '$1: the script returned nothing (use return in JS, or a last expression in Python)'],
    [/^(\w+): primul argument este codul, între ghilimele$/, '$1: the first argument is the code, in quotes'],
    [/^(.+): nu am găsit o formă închisă$/, '$1: no closed form found'], [/^Simbolic: nu știu să tratez „(.+)”$/, 'Symbolic: cannot handle “$1”'],
    [/^(.+): argumentul trebuie să fie scalar$/, '$1: the argument must be a scalar'], [/^(.+): argumentul trebuie să fie fără unitate$/, '$1: the argument must be unitless'],
    [/^(.+): unități diferite$/, '$1: different units'], [/^(.+) primește un argument$/, '$1 takes one argument'],
    [/^Partea dreaptă are (\d+) valori, stânga (\d+)$/, 'The right side has $1 values, the left $2'], [/^X are (\d+) valori, Y are (\d+)$/, 'X has $1 values, Y has $2'],
    [/^Eroare internă: /, 'Internal error: '],
  ];
  const ERR = {
    'Unitățile nu se potrivesc la adunare/scădere': 'Units do not match in addition/subtraction', 'Putere invalidă pentru unitate': 'Invalid power for a unit',
    'O funcție nu poate fi folosită ca valoare': 'A function cannot be used as a value', 'Împărțire la zero': 'Division by zero', 'Exponentul trebuie să fie fără unitate': 'The exponent must be unitless',
    'Unitățile nu se potrivesc la comparație': 'Units do not match in the comparison', 'Dimensiuni incompatibile la înmulțirea matricelor': 'Incompatible sizes in matrix multiplication',
    'Matrice singulară': 'Singular matrix', 'Inversa cere matrice pătratică': 'The inverse needs a square matrix', 'Expresie incompletă': 'Incomplete expression', 'Listă goală': 'Empty list',
    'Indice în afara matricei': 'Index outside the matrix', 'Recursie prea adâncă': 'Recursion too deep', 'Pas de interval invalid': 'Invalid range step',
    'Programul nu întoarce nicio valoare': 'The program returns no value', 'Bucla while nu se termină': 'The while loop does not end', 'Unități diferite într-o ecuație': 'Different units in an equation',
    'Nu am găsit o soluție; schimbă valorile de pornire': 'No solution found; change the starting values', 'root nu a găsit o soluție; încearcă altă valoare de pornire': 'root found no solution; try another starting value',
    'Find cere un bloc „given” cu ecuații (==) deasupra': 'Find needs a “given” block with equations (==) above it', 'Nu există soluție': 'There is no solution',
    'Unitate invalidă': 'Invalid unit', 'Unitatea afișată nu are aceeași dimensiune': 'The display unit has a different dimension', 'Lipsește ghilimeaua de închidere': 'Missing closing quote',
    'Rândurile matricei au lungimi diferite': 'Matrix rows have different lengths', 'În stânga lui := trebuie un nume': 'A name is needed on the left of :=', 'Integrala nu converge': 'The integral does not converge',
    'Scripturile primesc valori, nu funcții': 'Scripts take values, not functions', 'Cititorul Excel nu s-a încărcat': 'The Excel reader did not load',
  };
  Object.assign(EXACT, ERR);
  function L(s) {
    if (lang !== 'en' || typeof s !== 'string' || !s) return s;
    const lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0], t = s.trim();
    if (!t) return s;
    if (Object.prototype.hasOwnProperty.call(EXACT, t)) return lead + EXACT[t] + tail;
    for (const [re, to] of PAT) if (re.test(t)) return lead + t.replace(re, to) + tail;
    return s;
  }
  const SKIP = '.tx, .katex, textarea, input, [contenteditable], .src, .hrow, .nm, .cv, #docName, .chksum .nm';
  function walk(root) {
    if (lang !== 'en' || !root) return;
    if (root.nodeType === 3) { const p = root.parentElement; if (p && !p.closest(SKIP)) { const v = L(root.data); if (v !== root.data) root.data = v; } return; }
    if (root.nodeType !== 1 || root.closest(SKIP)) return;
    for (const a of ['title', 'aria-label', 'placeholder']) { const v = root.getAttribute(a); if (v) { const w = L(v); if (w !== v) root.setAttribute(a, w); } }
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode: n => (n.nodeType === 1 && n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    let n; while ((n = tw.nextNode())) {
      if (n.nodeType === 3) { const v = L(n.data); if (v !== n.data) n.data = v; }
      else for (const a of ['title', 'aria-label', 'placeholder']) { const v = n.getAttribute(a); if (v) { const w = L(v); if (w !== v) n.setAttribute(a, w); } }
    }
  }
  function tr(n) { if (n.nodeType === 3) { if (n.parentElement && n.parentElement.closest(SKIP)) return; const v = L(n.data); if (v !== n.data) n.data = v; } else if (n.nodeType === 1) walk(n); }
  function start() {
    document.documentElement.lang = lang;
    if (lang !== 'en') return;
    walk(document.body);
    document.querySelectorAll('input, textarea').forEach(e => { for (const a of ['placeholder', 'aria-label', 'title']) { const v = e.getAttribute(a); if (v) e.setAttribute(a, L(v)); } });
    new MutationObserver(ms => { for (const m of ms) { if (m.type === 'childList') m.addedNodes.forEach(tr); else tr(m.target); } })
      .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['title', 'aria-label', 'placeholder'] });
  }
  globalThis.I18N = { get lang() { return lang; }, L, start, set(l) { try { localStorage.setItem('calcul.lang', l); } catch (e) { /* */ } } };
  globalThis.MC = globalThis.MC || {}; MC.L = L;
})();
