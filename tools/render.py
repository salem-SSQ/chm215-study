"""Render every SMILES used in the question banks to an SVG skeletal drawing.
Usage: python tools/render.py data/*.js   (writes assets/mols.js)
Drawings are black-and-white bond-line structures like the exam papers, coloured with currentColor so they
follow the site's light/dark theme. No R/S or E/Z labels are drawn (they would give answers away)."""
import json, os, re, subprocess, sys
from rdkit import Chem
from rdkit.Chem import rdDepictor
from rdkit.Chem.Draw import rdMolDraw2D
from rdkit.Chem import rdAbbreviations

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
rdDepictor.SetPreferCoordGen(True)
# Draw nitro and nitrile groups as NO2 / CN labels, the way the exam papers do.
ABBREV = [a for a in rdAbbreviations.GetDefaultAbbreviations() if a.label in ('NO2', 'CN')]

# Groups on a benzene-type ring are written as text (OCH3, CH(CH3)2, CO2H ...), the way the exam papers draw them.
# Chains elsewhere stay as lines. Larger groups are matched first.
_sub = lambda t: t.replace('3', '<sub>3</sub>').replace('2', '<sub>2</sub>')
RING_GROUPS = [(Chem.MolFromSmarts(sm), _sub(e), _sub(w)) for sm, e, w in [
    ("*-[CX4H1]([CH3])[CH3]", "CH(CH3)2", "(H3C)2HC"),
    ("*-[CX4H0]([CH3])([CH3])[CH3]", "C(CH3)3", "(H3C)3C"),
    ("*-[CH2][CH1]=O", "CH2CHO", "OHCCH2"),
    ("*-[CH2][CH3]", "CH2CH3", "H3CH2C"),
    ("*-[OX2][CH3]", "OCH3", "H3CO"),
    ("*-C(=O)[OX2H1]", "CO2H", "HO2C"),
    ("*-S(=O)(=O)[OX2H1]", "SO3H", "HO3S"),
    ("*-[CH1]=O", "CHO", "OHC"),
    ("*-[CH3]", "CH3", "H3C"),
]]

def conjugated_ring_atom(m, idx):
    """True for an atom of an aromatic ring, or of a ring with two or more double bonds (anti/non-aromatic rings)."""
    a = m.GetAtomWithIdx(idx)
    if a.GetIsAromatic():
        return True
    for ring in m.GetRingInfo().BondRings():
        if any(m.GetBondWithIdx(b).GetBeginAtomIdx() == idx or m.GetBondWithIdx(b).GetEndAtomIdx() == idx for b in ring):
            if sum(1 for b in ring if m.GetBondWithIdx(b).GetBondType() in (Chem.BondType.DOUBLE, Chem.BondType.AROMATIC)) >= 2:
                return True
    return False

def label_ring_groups(m, all_rings=False):
    """Groups on a benzene-type ring become text: the RING_GROUPS above. Longer chains stay lines (U21 Final Q14 draws
    propylbenzene that way). all_rings=True (figures with `condensed: true`) writes any simple chain on any ring as
    text too: CH2OH, CH2SCH3 on benzene (Exam II S21 Q13), CH2CH3 on a cyclohexene (U21 Final Q3)."""
    used = {a.GetIdx() for a in m.GetAtoms() if a.HasProp('_displayLabel')}
    drop = []
    rw = Chem.RWMol(m)
    ok = lambda r: m.GetAtomWithIdx(r).IsInRing() and (all_rings or conjugated_ring_atom(m, r))
    for pat, east, west in RING_GROUPS:
        for match in m.GetSubstructMatches(pat):
            ring, grp = match[0], match[1:]
            if used & set(grp) or not ok(ring) or m.GetAtomWithIdx(grp[0]).IsInRing():
                continue
            used |= set(grp)
            head = rw.GetAtomWithIdx(grp[0])
            head.SetProp('_displayLabel', east)
            head.SetProp('_displayLabelW', west)
            drop += grp[1:]
    for a in m.GetAtoms():
        if not all_rings or not ok(a.GetIdx()):
            continue
        for n in a.GetNeighbors():
            if n.GetIdx() in used or n.IsInRing() or n.GetDegree() == 1:
                continue
            lab = chain_label(m, a.GetIdx(), n.GetIdx())
            if lab and not used & set(lab[2]):
                used |= set(lab[2])
                rw.GetAtomWithIdx(n.GetIdx()).SetProp('_displayLabel', lab[0])
                rw.GetAtomWithIdx(n.GetIdx()).SetProp('_displayLabelW', lab[1])
                drop += lab[2][1:]
    for i in sorted(drop, reverse=True):
        rw.RemoveAtom(i)
    return rw.GetMol()

# Wedge-dash R/S drawings on the papers write the groups around the stereocentre as text, with the H shown
# (Quiz #4 Q1, Sample Exam II Q2a, Sample Final Q8b). A figure opts in with `condensed: true`.
STEREO_GROUPS = [(Chem.MolFromSmarts(sm), _sub(e), _sub(w)) for sm, e, w in [
    ("*-[CX4H0]([CH3])([CH3])[CH3]", "C(CH3)3", "(H3C)3C"),
    ("*-[CX4H1]([CH3])[CH3]", "CH(CH3)2", "(H3C)2HC"),
    ("*-[CH2][CH2][CH3]", "CH2CH2CH3", "H3CH2CH2C"),
    ("*-[CH2][CH3]", "CH2CH3", "H3CH2C"),
    ("*-[CH1]=[CH2]", "CH=CH2", "H2C=HC"),
    ("*-[CH2][OH]", "CH2OH", "HOH2C"),
    ("*-C(=O)[OH]", "CO2H", "HO2C"),
    ("*-[CH1]=O", "CHO", "OHC"),
    ("*-[OX2][CH3]", "OCH3", "H3CO"),
    ("*-[CH3]", "CH3", "H3C"),
]]
METHYL = Chem.MolFromSmarts("*-[CH3]")

def chain_label(m, centre, head):
    """Condensed text for an unbranched acyclic chain hanging off a stereocentre or ring, e.g. CH2CH=CHCN (F20 Final
    Q1). Methyl branches are written (CH3). Returns (east, west, atoms) or None when the group must stay a drawing
    (rings, other branches, a C=C with cis/trans, a C=O, a triple bond other than a nitrile, or a charge)."""
    if m.GetBondBetweenAtoms(centre, head).GetBondType() != Chem.BondType.SINGLE:
        return None
    tok, bonds, atoms = [], [], []
    prev, cur = centre, head
    while cur is not None:
        a = m.GetAtomWithIdx(cur)
        if a.IsInRing() or a.GetFormalCharge() or a.GetNumRadicalElectrons():
            return None
        atoms.append(cur)
        nxt = [n for n in a.GetNeighbors() if n.GetIdx() != prev]
        me = [n for n in nxt if n.GetSymbol() == 'C' and n.GetDegree() == 1 and n.GetTotalNumHs() == 3]
        rest = [n for n in nxt if n not in me]
        if not rest and len(me) == 1:  # a lone CH3 ends the chain: CH2CH3, SCH3
            rest, me = me, []
        if a.GetSymbol() == 'C' and len(rest) == 1 and rest[0].GetSymbol() == 'N' and rest[0].GetDegree() == 1 \
                and m.GetBondBetweenAtoms(cur, rest[0].GetIdx()).GetBondType() == Chem.BondType.TRIPLE and not me:
            tok.append(('CN', 'NC'))
            atoms.append(rest[0].GetIdx())
            break
        if len(rest) > 1:
            return None
        h = a.GetTotalNumHs()
        hs = '' if not h else 'H' if h == 1 else f'H{h}'
        br = '' if not me else '(CH3)' if len(me) == 1 else f'(CH3){len(me)}'
        # West form, used when the chain is written backwards: the far end comes first, with its branches in
        # front, (CH3)2CHCH2, and an end heteroatom with its H in front, HOCH2; inner atoms read BrCH(CH3).
        end = br + (hs + a.GetSymbol() if a.GetSymbol() != 'C' else a.GetSymbol() + hs)
        tok.append((a.GetSymbol() + hs + br, end if not rest else a.GetSymbol() + hs + br))
        atoms += [x.GetIdx() for x in me]
        if not rest:
            break
        b = m.GetBondBetweenAtoms(cur, rest[0].GetIdx())
        if b.GetBondType() == Chem.BondType.DOUBLE and b.GetStereo() == Chem.BondStereo.STEREONONE \
                and a.GetSymbol() == rest[0].GetSymbol() == 'C':
            bonds.append('=')
        elif b.GetBondType() == Chem.BondType.SINGLE:
            bonds.append('')
        else:
            return None
        prev, cur = cur, rest[0].GetIdx()
    east = tok[0][0] + ''.join(bonds[i] + tok[i + 1][0] for i in range(len(tok) - 1))
    # On the left of the stereocentre the chain is written backwards, CH3CH2 / NCCH=CHCH2 (F20 Final Q1).
    west = tok[-1][1] + ''.join(bonds[i] + tok[i][1] for i in range(len(tok) - 2, -1, -1))
    return _sub(east), _sub(west), atoms

def condense_stereo(m):
    """Explicit H on each acyclic stereocentre, with its groups written as text around a C."""
    centres = [a.GetIdx() for a in m.GetAtoms()
               if a.GetChiralTag() != Chem.ChiralType.CHI_UNSPECIFIED and not a.IsInRing()]
    if centres:
        m = Chem.AddHs(m, onlyOnAtoms=centres, addCoords=False)
    rw = Chem.RWMol(m)
    used, drop = set(centres), []
    for pat, east, west in STEREO_GROUPS:
        for match in m.GetSubstructMatches(pat):
            if match[0] not in centres or used & set(match[1:]):
                continue
            used |= set(match[1:])
            head = rw.GetAtomWithIdx(match[1])
            head.SetProp('_displayLabel', east)
            head.SetProp('_displayLabelW', west)
            drop += match[2:]
    for c in centres:
        for n in m.GetAtomWithIdx(c).GetNeighbors():
            if n.GetIdx() in used or n.GetAtomicNum() == 1 or n.GetDegree() == 1:
                continue
            lab = chain_label(m, c, n.GetIdx())
            if lab and not used & set(lab[2]):
                used |= set(lab[2])
                rw.GetAtomWithIdx(n.GetIdx()).SetProp('_displayLabel', lab[0])
                rw.GetAtomWithIdx(n.GetIdx()).SetProp('_displayLabelW', lab[1])
                drop += lab[2][1:]
    # A C≡CH group keeps its triple bond (the label font has no ≡): C and CH labels on the two carbons.
    for c, t in m.GetSubstructMatches(Chem.MolFromSmarts("[CX2]#[CH1]")):
        if c not in used and any(n.GetIdx() in centres for n in m.GetAtomWithIdx(c).GetNeighbors()):
            rw.GetAtomWithIdx(c).SetProp('_displayLabel', 'C')
            rw.GetAtomWithIdx(t).SetProp('_displayLabel', 'CH')
            rw.GetAtomWithIdx(t).SetProp('_displayLabelW', 'HC')
    for c in centres:
        rw.GetAtomWithIdx(c).SetProp('_displayLabel', 'C')
    for i in sorted(drop, reverse=True):
        rw.RemoveAtom(i)
    return rw.GetMol()

def label_methyls(m):
    """Figures with `condensed: true`: every remaining CH3 is written out, as on Sample Final Q8b (H3C at the chain end)."""
    for _, me in m.GetSubstructMatches(METHYL):
        a = m.GetAtomWithIdx(me)
        if not a.HasProp('_displayLabel'):
            a.SetProp('_displayLabel', _sub('CH3'))
            a.SetProp('_displayLabelW', _sub('H3C'))

def radical_dots(m, d):
    """A clear dot (two for a diradical) just outside each radical atom, pointing away from its bonds."""
    out = ''
    for a in m.GetAtoms():
        n = a.GetNumRadicalElectrons()
        if not n:
            continue
        p = d.GetDrawCoords(a.GetIdx())
        nb = [d.GetDrawCoords(x.GetIdx()) for x in a.GetNeighbors()]
        dx, dy = (0.0, -1.0)
        if nb:
            dx = p.x - sum(q.x for q in nb) / len(nb)
            dy = p.y - sum(q.y for q in nb) / len(nb)
            if abs(dx) + abs(dy) < 1e-6:  # straight chain: put the dot above
                dx, dy = -(nb[0].y - p.y), nb[0].x - p.x
        L = (dx * dx + dy * dy) ** 0.5
        dx, dy = dx / L, dy / L
        off = 13 if a.HasProp('_displayLabel') or a.GetSymbol() != 'C' else 8
        cx, cy = p.x + dx * off, p.y + dy * off
        for k in range(n):
            sx = (k - (n - 1) / 2) * 7
            out += f"<circle cx='{cx - dy * sx:.1f}' cy='{cy + dx * sx:.1f}' r='2.8' fill='currentColor'/>"
    return out

def label_tiny(m):
    """A one-carbon molecule (H2C=O, CH3Br, CH2Br2) or a two-carbon hydrocarbon (H2C=CH2) would be drawn as a bare
    line or "=O" with no carbon at all, so write its carbons out."""
    cs = [a for a in m.GetAtoms() if a.GetSymbol() == 'C']
    heavy = [a for a in m.GetAtoms() if a.GetAtomicNum() > 1]
    if not (len(cs) == 1 or (len(cs) == 2 and len(heavy) == 2)):
        return
    for a in cs:
        h = a.GetTotalNumHs()
        if h and not a.HasProp('_displayLabel') and not a.GetNumRadicalElectrons():
            hs = 'H' if h == 1 else f'H<sub>{h}</sub>'
            q = {1: '<sup>+</sup>', -1: '<sup>-</sup>'}.get(a.GetFormalCharge(), '')
            a.SetProp('_displayLabel', 'C' + hs + q)
            a.SetProp('_displayLabelW', hs + 'C' + q)

def collect_condensed(o, acc):
    if isinstance(o, dict):
        if o.get('condensed') and o.get('smiles'):
            acc.update(o['smiles'] if isinstance(o['smiles'], list) else [o['smiles']])
        for v in o.values():
            collect_condensed(v, acc)
    elif isinstance(o, list):
        for x in o:
            collect_condensed(x, acc)

def collect(o, acc):
    if isinstance(o, dict):
        for k, v in o.items():
            if k in ('smiles', 'from', 'to', 'start', 'target', 'product'):
                for s in (v if isinstance(v, list) else [v]):
                    # `from` is also the provenance field ("U21 Final Q7"); SMILES never contain spaces.
                    # `target: "bonds"` is the tap-the-bonds switch on atoms questions, not a SMILES.
                    if isinstance(s, str) and s != '?' and not (k == 'from' and ' ' in s) and not (k == 'target' and s == 'bonds'):
                        acc.add(s)
                    elif isinstance(s, (dict, list)):
                        collect(s, acc)
            else:
                collect(v, acc)
    elif isinstance(o, list):
        for x in o:
            collect(x, acc)

def parse(smi):
    """Parse keeping explicit [H] atoms, so atom numbers match the SMILES (as in tools/chem.py)."""
    ps = Chem.SmilesParserParams()
    ps.removeHs = False
    return Chem.MolFromSmiles(smi, ps)

def _charge(a):
    q = a.GetFormalCharge()
    if not q:
        return ''
    return f"<sup>{'' if abs(q) == 1 else abs(q)}{'+' if q > 0 else '-'}</sup>"

def forward_labels(m):
    """Every label reads the same way on the left of a bond as on the right: OCH3 not H3CO, OH not HO, NH2 not H2N,
    NO2 not O2N, CO2H not HO2C (the student finds the mirrored forms confusing). Labels we set ourselves get their
    left-hand form replaced; heteroatoms that carry H or a charge, and charged carbons, get an explicit label so
    RDKit does not mirror them either."""
    # RDKit leaves a trailing subscript out of the left-hand label's box, so the bond would run over the "3" of
    # CH3; a normal space after it keeps the bond clear.
    west = lambda lab: lab + ' ' if lab.endswith('</sub>') else lab
    for a in m.GetAtoms():
        if a.HasProp('_displayLabel'):
            a.SetProp('_displayLabelW', west(a.GetProp('_displayLabel')))
            continue
        h, sym = a.GetTotalNumHs(), a.GetSymbol()
        if a.GetAtomicNum() in (0, 1) or a.GetIsotope() or a.GetNumRadicalElectrons():
            continue
        if sym == 'C' and not a.GetFormalCharge():
            continue
        if not h and not a.GetFormalCharge():
            continue
        lab = sym + ('' if not h else 'H' if h == 1 else f'H<sub>{h}</sub>') + _charge(a)
        a.SetProp('_displayLabel', lab)
        a.SetProp('_displayLabelW', west(lab))

def svg_for(smi, labels=True, condensed=False):
    """Returns (svg, coords): coords = {"a": [[x, y] or None per SMILES atom], "b": [[i, j] per SMILES bond]}.
    labels=False keeps every atom drawn (tap-the-atoms questions need them all).
    condensed=True writes the groups around acyclic stereocentres as text (see condense_stereo)."""
    m = parse(smi)
    if m is None:
        return None, None
    bonds = [[b.GetBeginAtomIdx(), b.GetEndAtomIdx()] for b in m.GetBonds()]
    natoms = m.GetNumAtoms()
    for a in m.GetAtoms():
        a.SetIntProp('orig', a.GetIdx())
    if condensed:
        m = condense_stereo(m)
    if labels:
        m = label_ring_groups(m, all_rings=condensed)
        label_tiny(m)
    if condensed:
        label_methyls(m)
    m = rdAbbreviations.CondenseMolAbbreviations(m, ABBREV, maxCoverage=0.45)
    forward_labels(m)
    if not m.GetNumConformers():
        # A SMILES can fix the layout with CXSMILES coordinates, "C=C(C)[N+](=O)[O-] |(x,y,;...)|", so two
        # resonance forms keep every atom in the same place (otherwise RDKit may draw both the same way).
        rdDepictor.Compute2DCoords(m)
    d = rdMolDraw2D.MolDraw2DSVG(-1, -1)
    o = d.drawOptions()
    o.useBWAtomPalette()
    o.clearBackground = False
    o.fixedBondLength = 34
    if condensed and any(a.GetChiralTag() != Chem.ChiralType.CHI_UNSPECIFIED and not a.IsInRing() for a in m.GetAtoms()):
        # Text groups at both ends of a bond leave little line to see the wedge: draw bonds 1.7x longer, same text size.
        o.scalingFactor = 34
        o.baseFontSize = 0.6 * 20 / 34
    o.bondLineWidth = 2
    o.padding = 0.12
    o.multipleBondOffset = 0.18
    o.additionalAtomLabelPadding = 0.08
    o.addStereoAnnotation = False
    o.minFontSize = 13
    o.maxFontSize = 17
    # RDKit's radical dot is tiny and sits off to one side, so it reads as a full stop; draw our own (below).
    o.includeRadicals = False
    rdMolDraw2D.PrepareAndDrawMolecule(d, m, kekulize=True)
    d.FinishDrawing()
    dots = radical_dots(m, d)
    xy = [None] * natoms
    for a in m.GetAtoms():
        if a.HasProp('orig'):
            p = d.GetDrawCoords(a.GetIdx())
            xy[a.GetIntProp('orig')] = [round(p.x, 1), round(p.y, 1)]
    s = d.GetDrawingText()
    s = re.sub(r'<\?xml[^>]*\?>\s*', '', s)
    s = re.sub(r'<!-- END OF HEADER -->\s*', '', s)
    s = s.replace('#000000', 'currentColor').replace('#000', 'currentColor')
    s = re.sub(r"<svg version='1.1' baseProfile='full'\s+xmlns='http://www.w3.org/2000/svg'\s+xmlns:rdkit='http://www.rdkit.org/xml'\s+xmlns:xlink='http://www.w3.org/1999/xlink'\s+xml:space='preserve'\s*", "<svg class='mol' xmlns='http://www.w3.org/2000/svg' ", s)
    s = re.sub(r"class='(bond|atom)-\d+[^']*'\s*", '', s)
    s = s.replace("style='fill:none;fill-rule:evenodd;stroke:currentColor;stroke-width:2.0px;stroke-linecap:butt;stroke-linejoin:miter;stroke-opacity:1'", "class='b'")
    s = s.replace("style='fill:none;stroke:currentColor;stroke-width:2.0px;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:10;stroke-opacity:1;'", "class='h'")
    if dots:
        # room for a dot on an atom at the edge of the drawing
        w, h = (float(x) for x in re.search(r"width='([\d.]+)px' height='([\d.]+)px'", s).groups())
        M = 10
        s = re.sub(r"width='[\d.]+px' height='[\d.]+px' viewBox='[^']*'",
                   f"width='{w + 2 * M:.0f}px' height='{h + 2 * M:.0f}px' viewBox='{-M} {-M} {w + 2 * M:.0f} {h + 2 * M:.0f}'", s)
        s = s.replace('</svg>', dots + '</svg>')
    s = re.sub(r'\s+', ' ', s).replace('> <', '><')
    return s.strip(), {'a': xy, 'b': bonds}

if __name__ == '__main__':
    files = sys.argv[1:]
    raw = subprocess.run(['node', os.path.join(HERE, 'extract.mjs'), *files], capture_output=True, text=True, check=True)
    data = json.loads(raw.stdout)
    acc = set()
    collect(data['questions'], acc)
    collect(data['extra'], acc)
    out, xy, bad = {}, {}, []
    tap = {q['smiles'] for q in data['questions'] if q.get('type') == 'atoms'}
    cond = set()
    collect_condensed(data['questions'], cond)
    collect_condensed(data['extra'], cond)
    for s in sorted(acc):
        svg, c = svg_for(s, labels=s not in tap)
        if svg is None:
            bad.append(s)
        else:
            out[s] = svg
            xy[s] = c
    # `condensed: true` drawings are stored under "<SMILES> condensed" (SMILES have no spaces), so a tap-the-atoms
    # question on the same SMILES keeps its plain drawing; figs.js asks for this key.
    for s in sorted(cond):
        svg, _ = svg_for(s, condensed=True)
        if svg is not None:
            out[s + ' condensed'] = svg
    with open(os.path.join(ROOT, 'assets', 'mols.js'), 'w') as f:
        f.write('/* Generated by tools/render.py from the SMILES in data/*.js. Do not edit. */\n')
        f.write('window.MOLS=' + json.dumps(out, separators=(',', ':')) + ';\n')
        f.write('window.MOLXY=' + json.dumps(xy, separators=(',', ':')) + ';\n')
    print(f"{len(out)} structures rendered, {len(bad)} failed")
    for b in bad:
        print('  bad SMILES:', b)
