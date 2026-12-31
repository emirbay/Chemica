"""Check assigned 13C reference shifts and survey the built editor's ratings.

Run after npm run build. Use npm run test:nmr-benchmark -- --csv filename.csv
for the individual groups, including unmatched sites and the previous rule.
"""
import argparse
import csv
import statistics
import sys
from collections import Counter
from pathlib import Path

from playwright.sync_api import sync_playwright
from server import serve
from nmr_rules import expected

# Gottlieb, Kotlyar and Nudelman, J. Org. Chem. 1997, Table 2 (CDCl3).
# Map one-based atom positions in each SMILES to the assigned ppm. Never
# pair shifts by their sorted order, which could conceal assignment errors.
PUBLISHED = [
    ('Acetone', 'CC(=O)C', {(2,): 207.07, (1, 4): 30.92}),
    ('Acetic acid', 'CC(=O)O', {(2,): 175.99, (1,): 20.81}),
    ('Benzene', 'c1ccccc1', {(1, 2, 3, 4, 5, 6): 128.37}),
    ('Chloroform', 'ClC(Cl)Cl', {(2,): 77.36}),
    ('Dichloromethane', 'ClCCl', {(2,): 53.52}),
    ('DMSO', 'CS(C)=O', {(1, 3): 40.76}),
    ('Ethanol', 'CCO', {(2,): 58.28, (1,): 18.41}),
    ('Ethyl acetate', 'CCOC(C)=O', {(4,): 171.36, (2,): 60.49, (5,): 21.04, (1,): 14.19}),
    ('Toluene', 'Cc1ccccc1', {(2,): 137.89, (3, 7): 129.07, (4, 6): 128.26, (5,): 125.33, (1,): 21.46}),
    ('THF', 'C1CCOC1', {(3, 5): 67.97, (1, 2): 25.62}),
    ('Methanol', 'CO', {(1,): 50.41}),
    ('Acetonitrile', 'CC#N', {(2,): 116.43, (1,): 1.89}),
    ('1,4-Dioxane', 'C1COCCO1', {(1, 2, 4, 5): 67.14}),
    ('Cyclohexane', 'C1CCCCC1', {(1, 2, 3, 4, 5, 6): 26.94}),
    ('Pyridine', 'c1ccncc1', {(3, 5): 149.90, (1,): 135.96, (2, 6): 123.75}),
]

SURVEY = [
    ('Aspirin', 'CC(=O)Oc1ccccc1C(=O)O'),
    ('Ibuprofen', 'CC(C)Cc1ccc(C(C)C(=O)O)cc1'),
    ('Paracetamol', 'CC(=O)Nc1ccc(O)cc1'),
    ('Caffeine', 'Cn1cnc2c1c(=O)n(C)c(=O)n2C'),
    ('Nicotine', 'CN1CCCC1c1cccnc1'),
    ('Morphine', 'CN1CCC23c4c5ccc(O)c4OC2C(O)C=CC3C1C5'),
    ('Sildenafil', 'CCCc1nn(C)c2c(=O)[nH]c(-c3cc(S(=O)(=O)N4CCN(C)CC4)ccc3OCC)nc12'),
    ('Cholesterol', 'CC(C)CCCC(C)C1CCC2C3CC=C4CC(O)CCC4(C)C3CCC12C'),
    ('Penicillin G', 'CC1(C)SC2C(NC(=O)Cc3ccccc3)C(=O)N2C1C(=O)O'),
    ('Atorvastatin fragment', 'CC(C)c1c(C(=O)Nc2ccccc2)c(-c2ccccc2)c(-c2ccc(F)cc2)n1CCC(O)CC(O)CC(=O)O'),
    ('Salicylic acid', 'OC(=O)c1ccccc1O'),
    ('Sulfanilamide', 'Nc1ccc(S(N)(=O)=O)cc1'),
    ('Naproxen', 'COc1ccc2cc(ccc2c1)C(C)C(=O)O'),
    ('Diphenhydramine', 'CN(C)CCOC(c1ccccc1)c1ccccc1'),
    ('Indole', 'c1ccc2[nH]ccc2c1'),
    ('Benzoic acid', 'O=C(O)c1ccccc1'),
    ('Ethyl benzoate', 'CCOC(=O)c1ccccc1'),
    ('Chlorobenzene', 'Clc1ccccc1'),
    ('Fluorobenzene', 'Fc1ccccc1'),
    ('Bromobenzene', 'Brc1ccccc1'),
    ('Iodobenzene', 'Ic1ccccc1'),
    ('Benzonitrile', 'N#Cc1ccccc1'),
    ('Nitrobenzene', 'O=[N+]([O-])c1ccccc1'),
    ('Methyl phenyl sulfone', 'CS(=O)(=O)c1ccccc1'),
    ('Cyclohexane', 'C1CCCCC1'),
    ('Piperidine', 'C1CCNCC1'),
    ('1,4-Dioxane', 'C1COCCO1'),
    ('Cyclohexanone', 'O=C1CCCCC1'),
    ('Cyclohexanol', 'OC1CCCCC1'),
    ('Acetylacetone', 'CC(=O)CC(C)=O'),
    ('Octane', 'CCCCCCCC'),
    ('tert-Butanol', 'CC(C)(C)O'),
    ('Benzotrifluoride', 'FC(F)(F)c1ccccc1'),
    ('Glycerol', 'OCC(O)CO'),
    ('Phenylalanine', 'NC(Cc1ccccc1)C(=O)O'),
    ('Inositol', 'OC1C(O)C(O)C(O)C(O)C1O'),
    ('Biphenyl', 'c1ccc(-c2ccccc2)cc1'),
    ('Benzophenone', 'O=C(c1ccccc1)c1ccccc1'),
    ('Triethylamine', 'CCN(CC)CC'),
    ('Anisole', 'COc1ccccc1'),
]


def v081(signal):
    """The 0.8.1 rating rule, applied to the same matches for comparison."""
    level, n, sd = signal['level'], signal['observations'], signal['std']
    if signal['saturated']:
        if sd is not None and sd > 5:
            return 'low'
        return 'high' if sd is not None and sd <= 2 and n >= 3 else 'medium'
    if level == 2 or n < 3 or sd is None or sd > 5:
        return 'low'
    if level >= 4 and n >= 10 and sd <= 2:
        return 'high'
    return 'medium'


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--csv', type=Path, help='write group assignments and ratings')
args = parser.parse_args()
rows = []


def check_groups(name, smiles, result, drawing, reference=None):
    # Separate check on the editor's bond graph. These fixtures have no H atoms drawn.
    neighbors = [set() for atom in drawing['atoms']]
    for bond in drawing['bonds']:
        a, b = bond['atoms']
        neighbors[a].add(b)
        neighbors[b].add(a)
    groups = result['signals'] + result['unmatched']
    carbon_ids = [i+1 for i, a in enumerate(drawing['atoms']) if a['label'] == 'C']
    if sorted(i for group in groups for i in group['atoms']) != carbon_ids:
        problems.append(f'{name}: carbon assignments missing or duplicated')
    for s in groups:
        positions = tuple(s['atoms'])
        old_rating = target = error = None
        if 'level' in s:
            seen = {positions[0] - 1}
            distance = 0
            while len(seen) < len(neighbors):
                expanded = seen.union(*(neighbors[i] for i in seen))
                if seen == expanded:
                    raise ValueError(f'{name}: disconnected fixture')
                seen = expanded
                distance += 1
            whole = distance <= s['level'] - 1
            old_rating = v081(s)
            if whole != s['saturated'] or s['confidence'] != expected(s, result):
                problems.append(f'{name} {positions}: incorrect coverage or confidence')
            if reference is not None and positions in reference:
                target = reference[positions]
                error = round(abs(s['ppm'] - target), 5)
        rows.append(dict(dataset='published' if reference else 'survey', molecule=name, smiles=smiles,
                         atoms=' '.join(map(str, positions)), type=s['type'], ppm=s.get('ppm'),
                         experimental_ppm=target, absolute_error_ppm=error, level=s.get('level'),
                         observations=s.get('observations'), sd=s.get('std'),
                         refined=s.get('refined'), whole=s.get('saturated'),
                         previous_rating=old_rating, rating=s.get('confidence')))


root = Path(__file__).resolve().parents[1]
server = serve(0, str(root))
url = 'http://127.0.0.1:' + str(server.server_port)
problems = []

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page()
    page.set_default_timeout(60000)
    page.goto(url + '/test/other.html')
    page.add_script_tag(url=url + '/dist/chemica.js')
    page.evaluate("async()=>{window.e=await Chemica.createEditor('sketch')}")

    def predict(name, smiles, reference=None):
        result, drawing = page.evaluate("""async s => {
          await e.importStructure('smiles', s);
          return [await e.predictNMR({nucleus:'13C'}), JSON.parse(await e.exportStructure('ket')).mol0];
        }""", smiles)
        check_groups(name, smiles, result, drawing, reference)
        return result

    print('Published shifts · Gottlieb et al. 1997, Table 2, CDCl3\n')
    print(f"{'compound':16s} {'predicted':>34s}   {'worst':>6s}  ratings")
    errors = []
    suggested = []
    for name, smiles, reference in PUBLISHED:
        result = predict(name, smiles, reference)
        signals = result['signals']
        if {tuple(s['atoms']) for s in signals} != reference.keys():
            problems.append(f'{name}: predicted groups differ from published assignments')
            continue
        gaps = [abs(s['ppm'] - reference[tuple(s['atoms'])]) for s in signals]
        errors += gaps
        # Hide atom labels from the matcher, then score using the published assignments.
        comparison = page.evaluate('([result, peaks]) => Chemica.compareNMR(result, peaks)',
                                   [result, sorted(reference.values(), reverse=True)])
        for row, pair in zip(rows[-len(signals):], comparison['rows']):
            assert row['atoms'] == ' '.join(map(str, pair['atoms']))
            row.update(automatic_ppm=pair['observed'], compatible=pair['observed'] == row['experimental_ppm'],
                       review=pair['ambiguous'])
            if pair['observed'] is not None:
                suggested.append(row)
        ratings = ''.join(s['confidence'][0].upper() for s in signals)
        shifts = ', '.join(f'{s["ppm"]:.1f}' for s in signals)
        print(f'{name:16s} {shifts:>34s}   {max(gaps):6.2f}  {ratings}')
        if max(gaps) > 2:
            problems.append(f'{name}: out by {max(gaps):.2f} ppm')
    print(f'\n{len(errors)} shifts · mean {statistics.mean(errors):.2f} ppm · '
          f'median {statistics.median(errors):.2f} · worst {max(errors):.2f} · '
          f'above 2 ppm: {sum(1 for x in errors if x > 2)}')

    if len(suggested) != 29 or not all(r['compatible'] for r in suggested):
        problems.append('Published carbon peak assignments changed')
    print('Automatic', len(suggested), 'compatible', sum(r['compatible'] for r in suggested),
          'review', sum(r['review'] for r in suggested))
    print('\n\nSurvey of 40 molecules · no reference shifts, distribution only\n')
    print(f"{'compound':24s} {'C':>3s} {'matched':>8s} {'whole':>6s}  levels 5/4/3/2   ratings H/M/L")
    ratings, spreads, levels_all, whole, carbons, matched = {}, {}, {}, 0, 0, 0
    for name, smiles in SURVEY:
        result = predict(name, smiles)
        signals = result['signals']
        carbons += result['carbonCount']
        matched += result['carbonCount'] - sum(len(u['atoms']) for u in result['unmatched'])
        counts = {k: sum(1 for s in signals if s['level'] == k) for k in (5, 4, 3, 2)}
        tally = {k: sum(1 for s in signals if s['confidence'] == k) for k in ('high', 'medium', 'low')}
        complete = sum(1 for s in signals if s['saturated'])
        whole += complete
        for s in signals:
            ratings[s['confidence']] = ratings.get(s['confidence'], 0) + 1
            levels_all[s['level']] = levels_all.get(s['level'], 0) + 1
            if s['std'] is not None:
                spreads.setdefault(s['confidence'], []).append(s['std'])
        print(f'{name:24s} {result["carbonCount"]:3d} {len(signals):8d} {complete:6d}'
              f'  {counts[5]:3d}/{counts[4]:3d}/{counts[3]:3d}/{counts[2]:3d}'
              f'      {tally["high"]:3d}/{tally["medium"]:3d}/{tally["low"]:3d}')

    total = sum(ratings.values())
    if len(SURVEY) != 40 or carbons != 382 or matched < 364 or total < 273:
        problems.append('Survey fell below the 0.8.1 coverage baseline')
    if len(PUBLISHED) != 15 or len(errors) != 29:
        problems.append('The 29 assigned references must all be compared')
    print(f'\n{carbons} carbons · {matched} matched ({100 * matched / carbons:.1f}%) · '
          f'{total} signals · {whole} covering the whole molecule')
    print('levels: ' + ', '.join(f'{k}: {levels_all.get(k, 0)}' for k in (5, 4, 3, 2)))
    for rating in ('high', 'medium', 'low'):
        n = ratings.get(rating, 0)
        known = spreads.get(rating, [])
        spread = f'{statistics.median(known):.2f} ppm' if known else 'none reported'
        print(f'  {rating:7s} {n:4d} ({100 * n / total:4.1f}%)  median SD {spread}'
              f'  (SD reported for {len(known)} of {n})')
    browser.close()

server.shutdown()
server.server_close()

for dataset in ('published', 'survey'):
    subset = [r for r in rows if r['dataset'] == dataset and r['rating']]
    for prefix in ('previous_', ''):
        counts = Counter(r[prefix + 'rating'] for r in subset)
        print(dataset, prefix.rstrip('_') or 'current', dict(counts))
    print('Changed ratings', sum(r['previous_rating'] != r['rating'] for r in subset))

if args.csv:
    with args.csv.open('w', newline='', encoding='utf-8') as out:
        writer = csv.DictWriter(out, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)

if problems:
    print('\nFAILED')
    for line in problems:
        print('  ' + line)
    sys.exit(1)
print('\nEvery rating follows the documented rule and every published shift is within 2 ppm.')
