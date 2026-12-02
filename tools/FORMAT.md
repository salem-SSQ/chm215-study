# Question-bank format

Each chapter lives in `data/chNN.js` (two digits: `ch01.js` … `ch08.js`, `ch14.js`). The file is plain
JavaScript that calls four functions. Nothing else goes in the file.

```js
CHM.chapter({ n: 5, title: "Stereochemistry", topics: ["Chirality", "R/S", "Relationships", "Optical activity", "Meso & counting"] });

CHM.notes(5, [                       // the chapter's cheat sheet (short, exam-focused)
  { h: "Counting stereoisomers", li: ["Maximum 2^n, n = number of stereocentres.", "A meso form lowers the count."] },
]);

CHM.add(5, [ /* questions, see below */ ]);

CHM.extra("routes", [ /* optional: synthesis routes, see below */ ]);
CHM.extra("tables", [ /* optional: data tables given with the exam, see below */ ]);
```

## Writing text

Plain text. Write formulas plainly and the site subscripts them: `CH3CH2OH`, `H2SO4`, `C10H16`, `SN2`,
`E1`, `pKa`. Write charges with `^`: `NH4^+`, `OH^-`, `CH3O^-`, `SO4^2-`. Use `->` for an arrow.
Use `*text*` for italics (e.g. `*sec*-butyl`, `*cis*`). No HTML.

## Figures

A figure is one of:

| Figure | Meaning |
| --- | --- |
| `{ smiles: "C[C@H](O)CC" }` | Skeletal (bond-line) drawing made from SMILES. Small groups on a benzene-type ring are always written as text (CH3, CH2CH3, OCH3, CH(CH3)2, CO2H, CHO), as on the papers; longer chains stay lines (U21 Final Q14 draws propylbenzene that way). Radicals get a clear dot. |
| `{ smiles: "C=C[C@H](O)C(C)C", condensed: true }` | The paper's condensed-label style: an acyclic stereocentre is drawn as a C with its H shown and its groups as text (Quiz #4 Q1, F20 Final Q1), simple chains on any ring become text (CH2CH3 on a cyclohexene, U21 Final Q3; CH2OH on benzene, Exam II S21 Q13), and every CH3 is written out. Use it only where the paper draws the structure that way. Works for MCQ choices too. |
| `{ newman: { front: ["Br","H","H"], back: ["Cl","H","Cl"] } }` | Staggered Newman projection. Front bonds point up, lower-right, lower-left; back bonds point upper-right, down, upper-left. Add `eclipsed: true` for eclipsed (back bonds then sit just behind the front ones: up, lower-right, lower-left). |
| `{ fischer: { top: "CH3", rows: [["H","OH"],["Cl","H"]], bottom: "CH2CH3" } }` | Fischer projection, one `[left, right]` pair per stereocentre, top to bottom. |
| `{ chair: { "1a": "CH3", "1e": "H", "3e": "Br" } }` | Cyclohexane chair. Keys are carbon number 1-6 plus `a` (axial) or `e` (equatorial). Carbon 1 is the right-hand tip (its axial bond points up), C2 is the next carbon along the back (upper) edge, C3 the back-left carbon, C4 the left-hand tip (axial down), C5 the front-left carbon, C6 the front-right carbon. Axial bonds alternate: up at C1, C3, C5; down at C2, C4, C6. So 1,2-cis = one axial + one equatorial; 1,2-trans = both equatorial or both axial; 1,3-cis = both equatorial or both axial; 1,4-trans = both equatorial or both axial. Positions left out are H and not drawn. |
| `{ text: "CH3CH2CH(CH3)CH2Br" }` | A big condensed formula. |

A question's `fig` can also be:

- `{ row: [figure, figure, ...], labels: ["A", "B", ...] }`: several figures side by side.
- `{ rxn: { from: X, over: "NaOC2H5", under: "C2H5OH", to: Y } }`: a reaction. `from` and `to` are a SMILES
  string, a figure, `"?"` or a list of those (shown with `+`). `over`/`under` are the reagent text above and
  below the arrow (either may be left out). Multi-step reagents: `over: "1. O3, -78 °C\n2. Zn/HOAc"`.

### SMILES rules (important)

- **Always Kekulé form**: write benzene as `C1=CC=CC=C1`, never `c1ccccc1`. The drawing must look like the
  exam's drawing (alternating double bonds), never give the answer away with an aromatic circle.
- Show the stereochemistry the question needs (`@`, `@@`, `/`, `\`). Leave it out when the question is not
  about stereo.
- Charged species: `[CH2+]`, `[CH-]1C=CC=C1`, `[NH4+]`, `C[O-]`.
- To fix the layout (e.g. resonance forms that must keep every atom in place, so the answer visibly differs
  from the structure shown), add CXSMILES coordinates, one `x,y,` per atom in SMILES order:
  `"C=C(C)[N+](=O)[O-] |(1.48,-2.55,;0,-1.7,;...)|"` (c1-119). Use bond lengths of about 1.7 around charged
  N/O groups; at 1.0 the bond between two labels can vanish.
- Check every structure with `tools/chem.py` (formula, IHD, stereocentres with R/S, E/Z). It is the source of
  truth for R/S and E/Z labels: never guess them.

## Questions

Every question has `id` (unique, e.g. `c5-012`), `topic` (one of the chapter's `topics`), `type`, `level`
(1 = basic, 2 = exam standard, 3 = hardest exam questions), `q` (the prompt), `why` (1-3 sentence
explanation shown after answering, saying *why*, not just the answer) and optionally `fig` and `from`
(the past exam question it is modelled on, e.g. `"S21 Final Q13"`, `"U21 Final Q8"`, `"F20 Final Q7"`,
`"Sample Final Q1"`, `"Exam2 Spring21 Q4"`, `"Practice quiz Ch.6 Q2"`, or `"Ch 6 slides p.23"`).

**`orig` (provenance, required when it applies).** The site has a switch that hides everything except real
questions, so tag honestly:

- `orig: "exam"`: this *is* a question from a past exam, midterm or quiz (same molecules, same numbers, same
  ask), only converted to a click/typing format. `from` must name the paper and question number.
- `orig: "slide"`: this *is* a worked example, exercise or stated fact from the chapter slides (same
  molecules / same statement). `from` must name the chapter and slide page, e.g. `"Ch 6 slides p.23"`.
- No `orig`: a new question written in the same style (new molecules, new numbers, or a combination the
  sources don't show). `from` may still say what it is modelled on.

If a question changes the molecule, the numbers or what is asked, it is not `exam`/`slide`.

| `type` | Fields | Notes |
| --- | --- | --- |
| `mcq` | `choices` (2-5), `answer` (index) | Choices are text, or figures for structure answers (`{ smiles: "..." }`). The site shuffles choices unless `keep: true` (use `keep` for "a. 1  b. 2 … e. None of the above" lists and for answer sets like numbers). |
| `tf` | `answer` (`true`/`false`) | |
| `multi` | `choices`, `answer` (list of indices) | "Select all that apply". |
| `order` | `choices` in the **correct** order, `ends: ["Highest boiling point", "Lowest"]` | Ranking; the site shuffles. 3-5 items. Items can be text or figures. |
| `type` | `answer` (list of accepted answers, first one is shown), `kind`: `"number"`, `"name"` or `"text"` | Short typed answer. `number`: give `tol` for allowed error (default 0). `name`: IUPAC names; matching ignores case, spaces, hyphens, commas and brackets, so list real variants only: e.g. old style `3-hepten-6-yn-2-ol` **and** new style `hept-3-en-6-yn-2-ol`, `(E)-…`/`trans-…` where both are used. |
| `sort` | `groups` (2-4 names), `items` (figures or `{ text }`, each with `g`: group index) | Drag/tap each item into a group, e.g. aromatic / antiaromatic / nonaromatic. 4-8 items. |
| `atoms` | `smiles`, `answer` (atom indices), optional `pick`, `target`, `max`, `grade`, `verify` | Tap atoms/bonds on the drawing. See below. |

### `atoms`: tap atoms or bonds on the structure (interactive)

The student taps atoms (or bonds) on a large drawing of `smiles`; a counter shows how many are picked, then
**Check** marks right picks green, wrong picks red and missed ones with a dashed green ring. Use it wherever
the paper asks to count or identify atoms: "How many stereocentres? Tap each one", "Tap every sp2 carbon",
"Tap the 3° carbons", "Tap the carbons of the parent chain", "Tap the carbon the nucleophile attacks",
"Tap the most acidic H", "Tap the β-carbons that can lose an H in E2", "Tap the carbon Br adds to"
(Markovnikov), "Tap the atom whose lone pair is part of the aromatic sextet", "Tap the most polar bond".

```js
{ id: "c5-090", topic: "Chirality", type: "atoms", level: 2,
  q: "How many stereocentres does this compound have? Tap each one.",
  smiles: "CC(O)C(Br)CC", pick: "C", answer: [1, 3], verify: "stereocentres",
  why: "C2 (H, CH3, OH, rest) and C3 (H, Br, ethyl, rest) each carry four different groups." }
```

| Field | Meaning |
| --- | --- |
| `smiles` | The molecule to tap (Kekulé; explicit `[H]` atoms are kept and become tappable, e.g. `[H]OC(=O)C`). Give stereo only if the question needs it (don't draw wedges that give the answer away). |
| `answer` | Atom indices in SMILES order (0-based). Get them from `python tools/chem.py --atoms "SMILES"`, which prints every atom's index, element, H count, hybridisation, 1°/2°/3°/4° class and stereocentre flag, plus the numbered bond list. |
| `pick` | Optional. Which atoms can be tapped: `"C"` (carbons only), `"C,N,O"`, `"H"` (explicit H atoms), or a list of indices. Default: every atom. Use `"C"` for carbon questions so the student can't tap O/Br. |
| `target: "bonds"` | Tap bonds instead; `answer` holds bond indices (from the same `--atoms` table). |
| `max: 1` | Single pick (tapping another atom moves the pick). Use for "tap THE carbon…". |
| `grade` | `"set"` (default): exactly the `answer` set. `"any"`: `answer` is a list of sets, any one is right (e.g. two equally long parent chains). `"each"`: `answer` is a list of groups and the student must pick exactly one atom from each group (e.g. "tap one carbon of each kind that gives a different monochlorination product"). |
| `verify` | Optional self-check run by `check.py`: `"stereocentres"`, `"sp"`, `"sp2"`, `"sp3"`, `"1°"`, `"2°"`, `"3°"`, `"4°"`. The checker recomputes the set with RDKit (limited to `pick`) and fails if it differs from `answer`. RDKit calls conjugated O/N "sp2" (e.g. the OH oxygen of an acid), so use `sp*` verification with `pick: "C"`. |

Prefer `atoms` over a plain number answer whenever the count is of atoms the student can see: they learn
which ones, not just how many. `fig` can still be given for extra context (e.g. the reaction), shown above.

A question that needs the pKa table (it is printed on the exam) gets `table: "pka"`: the question shows a
button that opens the table. Do not write questions that only test remembering pKa values; the student will
have the table.

### Extras

`CHM.extra("routes", [...])`: multi-step conversions for the chapter page's "Synthesis practice" (exam Q20
style "show how the following conversion can be carried out"). Each step is a reagent choice; list the right
reagent anywhere (the site shuffles the choices):

```js
{ id: "r8-01", ch: 8, title: "Cyclopentane to cyclopentanone", from: "U21 Final Q20", orig: "exam",
  start: "C1CCCC1", target: "O=C1CCCC1",
  steps: [
    { choices: ["Br2, hv", "HBr", "Br2, CCl4", "NaBr"], answer: 0, product: "BrC1CCCC1", why: "Radical bromination of the alkane." },
    ...
  ] }
```

`CHM.extra("tables", [...])`: a data table given with the exam. It is shown in chapter `ch`'s cheat sheet and
behind the button on every question with `table: <id>`. Column 2 is shown as a number column:

```js
{ id: "pka", ch: 3, title: "pKa table", from: "Ch 3 slides p.3", note: "Lower pKa = stronger acid.",
  head: ["Acid", "pKa", "Conjugate base"],
  rows: [ ["HI", "−10", "I^-"], ["CH3CO2H", "4.8", "CH3CO2^-"], ... ] }
```

## Checking

```bash
python tools/check.py data/ch05.js     # schema, unique ids, SMILES parse, duplicate choices
python tools/chem.py "SMILES" ...      # formula, IHD, R/S, E/Z, hybridisation
python tools/chem.py --atoms "SMILES"  # numbered atoms and bonds for `atoms` questions
```

Use the RDKit venv's Python for both (see the task brief for its path).

## Scope

A topic belongs in the bank only if some past paper (the finals, midterms, quizzes or sample exams) asks
about it. The professor told the class that some slide content is "only for your information": slide-only
material that no past paper asks about stays out.
