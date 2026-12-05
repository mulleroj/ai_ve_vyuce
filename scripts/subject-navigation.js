'use strict';

const SUBJECTS = [
  { id: 'matematika', label: 'Matematika', file: 'matematika.html' },
  { id: 'cestina', label: 'Čeština', file: 'cestina.html' },
  { id: 'anglictina', label: 'Angličtina', file: 'anglictina.html' },
  { id: 'prirodoveda', label: 'Přírodní vědy', file: 'prirodoveda.html' },
  { id: 'dejepis', label: 'Dějepis', file: 'dejepis.html' }
];

const TOOLS = [
  { href: 'prompty.html', label: 'Knihovna promptů' },
  { href: 'asistenti.html', label: 'AI asistenti' },
  { href: 'aktivity.html', label: 'Výukové aktivity' },
  { href: 'vibe-coding.html', label: 'Vibe coding' },
  { href: 'qr-kod.html', label: 'Generátor QR kódů' }
];

const { render } = require('./build-site-header');

function buildActivityNavigation() {
  return render('aktivity.html');
}

module.exports = { SUBJECTS, TOOLS, buildActivityNavigation };
