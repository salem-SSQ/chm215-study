"""Quick RDKit facts about SMILES strings, for checking answers.
Usage: python tools/chem.py "SMILES" ["SMILES" ...]
       python tools/chem.py --atoms "SMILES"   (numbered atom and bond table, for `type: "atoms"` questions)
Prints: canonical SMILES, formula, index of hydrogen deficiency, stereocentres with CIP labels,
double-bond E/Z, sp/sp2/sp3 counts of heavy atoms."""
import sys
from rdkit import Chem
from rdkit.Chem.rdMolDescriptors import CalcMolFormula
from rdkit.Chem import rdCIPLabeler

def ihd(m):
    mh = Chem.AddHs(m)
    c = sum(1 for a in mh.GetAtoms() if a.GetSymbol() == 'C')
    h = sum(1 for a in mh.GetAtoms() if a.GetSymbol() == 'H')
    x = sum(1 for a in mh.GetAtoms() if a.GetSymbol() in ('F', 'Cl', 'Br', 'I'))
    n = sum(1 for a in mh.GetAtoms() if a.GetSymbol() in ('N', 'P'))
    return (2 * c + 2 + n - h - x) / 2

def atoms_table(s):
    ps = Chem.SmilesParserParams(); ps.removeHs = False
    m = Chem.MolFromSmiles(s, ps)
    if m is None:
        print(f"{s}\n  !! does not parse"); return
    rdCIPLabeler.AssignCIPLabels(m)
    cents = dict(Chem.FindMolChiralCenters(m, includeUnassigned=True, useLegacyImplementation=False))
    print(f"{s}\n  atom  el  chg  H  hyb   C-class  stereo")
    for a in m.GetAtoms():
        i = a.GetIdx()
        cc = sum(1 for n in a.GetNeighbors() if n.GetSymbol() == 'C')
        cls = f"{cc}°" if a.GetSymbol() == 'C' else ''
        st = (a.GetProp('_CIPCode') if a.HasProp('_CIPCode') else '?') if i in cents else ''
        hyb = str(a.GetHybridization()).replace('SP', 'sp')
        print(f"  {i:>4}  {a.GetSymbol():<2}  {a.GetFormalCharge():>3}  {a.GetTotalNumHs():>1}  {hyb:<5} {cls:<8} {st}")
    print("  bonds: " + '  '.join(f"{b.GetIdx()}:{b.GetBeginAtomIdx()}-{b.GetEndAtomIdx()}{'=' if b.GetBondTypeAsDouble() == 2 else '#' if b.GetBondTypeAsDouble() == 3 else ''}" for b in m.GetBonds()))

args = sys.argv[1:]
if args and args[0] == '--atoms':
    for s in args[1:]: atoms_table(s)
    sys.exit(0)
for s in args:
    m = Chem.MolFromSmiles(s)
    if m is None:
        print(f"{s}\n  !! does not parse"); continue
    rdCIPLabeler.AssignCIPLabels(m)
    cents = Chem.FindMolChiralCenters(m, includeUnassigned=True, useLegacyImplementation=False)
    labs = []
    for idx, _ in cents:
        a = m.GetAtomWithIdx(idx)
        labs.append(f"{a.GetSymbol()}{idx}:{a.GetProp('_CIPCode') if a.HasProp('_CIPCode') else '?'}")
    dbs = []
    for b in m.GetBonds():
        if b.HasProp('_CIPCode'):
            dbs.append(f"{b.GetBeginAtomIdx()}={b.GetEndAtomIdx()}:{b.GetProp('_CIPCode')}")
    hyb = {}
    for a in m.GetAtoms():
        k = str(a.GetHybridization()); hyb[k] = hyb.get(k, 0) + 1
    print(f"{s}\n  canonical {Chem.MolToSmiles(m)}  formula {CalcMolFormula(m)}  IHD {ihd(m):g}"
          f"\n  stereocentres {labs or 'none'}  double-bond stereo {dbs or 'none'}  hybridisation {hyb}")
