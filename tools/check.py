"""Validate question-bank files. Usage: python tools/check.py data/ch05.js [more files]
Checks schema, unique ids, answer ranges, that every SMILES parses, and that structure choices are distinct."""
import json, subprocess, sys, os
from rdkit import Chem

HERE = os.path.dirname(os.path.abspath(__file__))
files = sys.argv[1:]
raw = subprocess.run(['node', os.path.join(HERE, 'extract.mjs'), *files], capture_output=True, text=True)
if raw.returncode:
    print(raw.stderr); sys.exit(1)
data = json.loads(raw.stdout)
errs, warns = [], []
FIGKEYS = {'smiles', 'newman', 'fischer', 'chair', 'text'}
TYPES = {'mcq', 'tf', 'multi', 'order', 'type', 'sort', 'atoms'}

def smi_ok(s, where):
    if not isinstance(s, str) or Chem.MolFromSmiles(s) is None:
        errs.append(f"{where}: bad SMILES {s!r}")
        return None
    return Chem.CanonSmiles(s)

def fig(f, where):
    """f is a figure object (or a SMILES string where allowed). Returns canonical key for dup checks."""
    if isinstance(f, str):
        return smi_ok(f, where)
    if not isinstance(f, dict):
        errs.append(f"{where}: figure must be an object"); return None
    if 'smiles' in f:
        if isinstance(f['smiles'], list):
            return '|'.join(str(smi_ok(s, where)) for s in f['smiles'])
        return smi_ok(f['smiles'], where)
    if 'row' in f:
        return '|'.join(str(fig(x, where)) for x in f['row'])
    if 'rxn' in f:
        r = f['rxn']
        for k in ('from', 'to'):
            v = r.get(k)
            if v is None: errs.append(f"{where}: rxn needs '{k}'"); continue
            for x in (v if isinstance(v, list) else [v]):
                if x != '?': fig(x, where)
        return None
    if not (set(f) & FIGKEYS):
        errs.append(f"{where}: unknown figure {f}")
    return json.dumps(f, sort_keys=True)

def parse_h(smi):
    ps = Chem.SmilesParserParams(); ps.removeHs = False
    return Chem.MolFromSmiles(smi, ps)

def carbon_class(a):
    return sum(1 for n in a.GetNeighbors() if n.GetSymbol() == 'C')

def rule_set(m, rule):
    """Atom indices a named rule picks out (used by `verify`)."""
    if rule == 'stereocentres':
        return {i for i, _ in Chem.FindMolChiralCenters(m, includeUnassigned=True, useLegacyImplementation=False)}
    if rule in ('sp', 'sp2', 'sp3'):
        hy = {'sp': Chem.HybridizationType.SP, 'sp2': Chem.HybridizationType.SP2, 'sp3': Chem.HybridizationType.SP3}[rule]
        return {a.GetIdx() for a in m.GetAtoms() if a.GetSymbol() != 'H' and a.GetHybridization() == hy}
    if rule in ('1°', '2°', '3°', '4°'):
        n = int(rule[0])
        return {a.GetIdx() for a in m.GetAtoms() if a.GetSymbol() == 'C' and carbon_class(a) == n}
    return None

def pickable(m, q):
    pk = q.get('pick')
    if isinstance(pk, list): return set(pk)
    if isinstance(pk, str):
        els = {x.strip() for x in pk.split(',')}
        return {a.GetIdx() for a in m.GetAtoms() if a.GetSymbol() in els}
    return {a.GetIdx() for a in m.GetAtoms()}

def check_atoms(q, w):
    m = parse_h(q.get('smiles', ''))
    if m is None: errs.append(f"{w}: atoms question needs a valid smiles"); return
    bonds = q.get('target') == 'bonds'
    n = m.GetNumBonds() if bonds else m.GetNumAtoms()
    pk = set(range(n)) if bonds else pickable(m, q)
    a, grade = q.get('answer'), q.get('grade', 'set')
    if grade not in ('set', 'any', 'each'): errs.append(f"{w}: grade must be set|any|each"); return
    sets = a if grade in ('any', 'each') else [a]
    if not (isinstance(sets, list) and sets and all(isinstance(x, list) and x and all(isinstance(i, int) for i in x) for x in sets)):
        errs.append(f"{w}: atoms answer must be a list of indices (grade any/each: a list of lists)"); return
    for x in sets:
        for i in x:
            if not 0 <= i < n: errs.append(f"{w}: index {i} out of range (0-{n - 1})")
            elif i not in pk: errs.append(f"{w}: answer index {i} is not pickable")
    if q.get('max') == 1 and grade == 'set' and len(a) != 1: errs.append(f"{w}: max 1 needs exactly one answer index")
    if 'verify' in q:
        want = rule_set(m, q['verify'])
        if want is None: errs.append(f"{w}: unknown verify rule {q['verify']!r}")
        elif grade == 'set' and set(a) != want & pk:
            errs.append(f"{w}: verify {q['verify']} gives {sorted(want & pk)} but answer is {sorted(a)}")

ids = set()
topics = {n: set(c.get('topics', [])) for n, c in data['chapters'].items()}
for q in data['questions']:
    w = q.get('id', '?')
    if w in ids: errs.append(f"duplicate id {w}")
    ids.add(w)
    for k in ('id', 'topic', 'type', 'q', 'why'):
        if not q.get(k): errs.append(f"{w}: missing {k}")
    if str(q['ch']) in topics and q.get('topic') not in topics[str(q['ch'])]:
        errs.append(f"{w}: topic {q.get('topic')!r} not in chapter topic list")
    t = q.get('type')
    if t not in TYPES: errs.append(f"{w}: bad type {t}"); continue
    if q.get('level') not in (1, 2, 3): errs.append(f"{w}: level must be 1, 2 or 3")
    if 'fig' in q: fig(q['fig'], w)
    ch = q.get('choices')
    if t in ('mcq', 'multi', 'order'):
        if not isinstance(ch, list) or len(ch) < 2: errs.append(f"{w}: needs choices"); continue
        keys = [c if isinstance(c, str) else fig(c, w) for c in ch]
        if len(set(map(str, keys))) != len(keys): errs.append(f"{w}: two choices are the same")
    if t == 'mcq' and not (isinstance(q.get('answer'), int) and 0 <= q['answer'] < len(ch)):
        errs.append(f"{w}: mcq answer must be a valid index")
    if t == 'multi' and not (isinstance(q.get('answer'), list) and q['answer'] and all(isinstance(i, int) and 0 <= i < len(ch) for i in q['answer'])):
        errs.append(f"{w}: multi answer must be a list of indices")
    if t == 'tf' and not isinstance(q.get('answer'), bool): errs.append(f"{w}: tf answer must be true/false")
    if t == 'order':
        if 'answer' in q: errs.append(f"{w}: order questions list choices in the correct order; no answer field")
        if not (isinstance(q.get('ends'), list) and len(q['ends']) == 2): errs.append(f"{w}: order needs ends: [topLabel, bottomLabel]")
    if t == 'type':
        a = q.get('answer')
        if not (isinstance(a, list) and a and all(isinstance(x, (str, int, float)) for x in a)):
            errs.append(f"{w}: type answer must be a list of accepted answers")
        if q.get('kind') not in ('number', 'name', 'text'): errs.append(f"{w}: type needs kind number|name|text")
    if t == 'atoms':
        check_atoms(q, w)
    if t == 'sort':
        g, it = q.get('groups'), q.get('items')
        if not (isinstance(g, list) and len(g) >= 2 and isinstance(it, list) and len(it) >= 3):
            errs.append(f"{w}: sort needs groups and items"); continue
        for i, x in enumerate(it):
            if not (isinstance(x, dict) and isinstance(x.get('g'), int) and 0 <= x['g'] < len(g)):
                errs.append(f"{w}: item {i} needs g index")
            else:
                fig({k: v for k, v in x.items() if k != 'g'} if 'text' in x or 'smiles' in x or set(x) & FIGKEYS else x, w)
for kind, arr in data['extra'].items():
    for r in arr:
        w = f"{kind}:{r.get('id','?')}"
        if kind == 'routes':
            fig(r.get('start'), w); fig(r.get('target'), w)
            for i, s in enumerate(r.get('steps', [])):
                if not (isinstance(s.get('answer'), int) and 0 <= s['answer'] < len(s.get('choices', []))): errs.append(f"{w} step {i}: bad answer")
                fig(s.get('product'), w)
        if kind == 'tables':
            n = len(r.get('head', []))
            if not n or not r.get('rows'): errs.append(f"{w}: a table needs head and rows")
            for row in r.get('rows', []):
                if len(row) != n: errs.append(f"{w}: row {row} does not match the head")
        elif kind != 'routes':
            errs.append(f"unknown extra kind {kind!r}")
table_ids = {t.get('id') for t in data['extra'].get('tables', [])}
for q in data['questions']:
    if 'table' in q and q['table'] not in table_ids:
        errs.append(f"{q.get('id')}: table {q['table']!r} is not defined by CHM.extra(\"tables\")")

by = {}
for q in data['questions']:
    by.setdefault(q['ch'], {}).setdefault(q['topic'], 0); by[q['ch']][q['topic']] += 1
for n, tps in sorted(by.items()):
    print(f"Ch {n}: {sum(tps.values())} questions  " + ', '.join(f"{k} {v}" for k, v in tps.items()))
for k, v in data['extra'].items(): print(f"extra {k}: {len(v)}")
for e in errs: print('ERROR', e)
print('OK' if not errs else f"{len(errs)} errors")
