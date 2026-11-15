// Load the question-bank files (data/*.js) and print everything as JSON.
// Usage: node tools/extract.mjs data/ch01.js data/ch02.js ...  > out.json
import fs from 'node:fs';
import vm from 'node:vm';
const out = { chapters: {}, notes: {}, questions: [], extra: {} };
const CHM = {
  chapter(c) { out.chapters[c.n] = c; },
  notes(n, arr) { out.notes[n] = arr; },
  add(n, arr) { for (const q of arr) { q.ch = n; out.questions.push(q); } },
  extra(kind, arr) { (out.extra[kind] ||= []).push(...arr); },
};
for (const f of process.argv.slice(2)) {
  vm.runInNewContext(fs.readFileSync(f, 'utf8'), { CHM }, { filename: f });
}
process.stdout.write(JSON.stringify(out, null, 1));
