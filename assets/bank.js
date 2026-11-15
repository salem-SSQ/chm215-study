/* Collects the question banks in data/*.js (each file calls CHM.chapter / CHM.notes / CHM.add / CHM.extra). */
'use strict';
window.CHM_BANK = { chapters: {}, notes: {}, questions: [], extra: {} };
window.CHM = {
  chapter(c) { CHM_BANK.chapters[c.n] = c; },
  notes(n, arr) { CHM_BANK.notes[n] = arr; },
  add(n, arr) { for (const q of arr) { q.ch = n; CHM_BANK.questions.push(q); } },
  extra(kind, arr) { (CHM_BANK.extra[kind] = CHM_BANK.extra[kind] || []).push(...arr); },
};
