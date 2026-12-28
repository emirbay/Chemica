import aqueous from './pka-aqueous.json' with { type: 'json' };

// Selected aqueous macroscopic dissociation constants. For bases, pKa refers to BH+.
// Sorted by proton loss. The SMILES field is used to build the matching index offline.
export const sources = {
  "poly": [
    "Gdańsk University of Technology · Polyprotic acids, 25 °C",
    "https://chem.pg.edu.pl/documents/175289/4237217/8Materialy%20pomocnicze%20do%20wykladow_Polyprotic%20acids%20and%20bases.pdf#page=1"
  ],
  "constants": [
    "Dissociation constants of organic acids and bases",
    "https://www.elch.chem.msu.ru/rus/fnm/tables.pdf"
  ],
  "diamines": [
    "Yakugaku Zasshi 99 (1979) · Dissociation constants of amines, p. 480",
    "https://doi.org/10.1248/yakushi1947.99.5_476"
  ],
  "acid": [
    "Acid dissociation constants at 25 °C · Introductory Chemistry",
    "https://courses.lumenlearning.com/suny-introductorychemistry/back-matter/appendix-selected-acid-dissociation-constants-at-25c-2/"
  ],
  "carboxyl": [
    "OpenStax Organic Chemistry · Table 20.3",
    "https://openstax.org/books/organic-chemistry/pages/20-2-structure-and-properties-of-carboxylic-acids"
  ],
  "amine": [
    "OpenStax Organic Chemistry · Table 24.1",
    "https://openstax.org/books/organic-chemistry/pages/24-3-basicity-of-amines"
  ],
  "amino": [
    "OpenStax Organic Chemistry · Table 26.1",
    "https://openstax.org/books/organic-chemistry/pages/26-1-structures-of-amino-acids"
  ],
  "asa": [
    "Acetylsalicylic acid monograph · 25 °C",
    "https://bag-p-001.sitecorecontenthub.cloud/api/public/content/aspirin-pm-en-3a624514de39438d9d34218c7a2a1933#page=22"
  ],
  "lactic": [
    "General Chemistry · Acid–base equilibria",
    "https://chem.libretexts.org/%40api/deki/pages/349756/pdf/16.4%253A%2BQuantitative%2BAspects%2Bof%2BAcid-Base%2BEquilibria.pdf#page=18"
  ],
  "diacid": [
    "General Chemistry · Acid–base strength",
    "https://chem.libretexts.org/Bookshelves/General_Chemistry/Book%3A_General_Chemistry%3A_Principles_Patterns_and_Applications_%28Averill%29/16%3A_Aqueous_AcidBase_Equilibriums/16.03%3A_Molecular_Structure_and_Acid-Base_Strength"
  ]
};

export const legacy = [
  ["Glutaric acid","O=C(O)CCCC(=O)O","poly",4.34,5.43],
  ["Adipic acid","O=C(O)CCCCC(=O)O","poly",4.42,5.42],
  ["Phthalic acid","O=C(O)c1ccccc1C(=O)O","poly",2.95,5.41],
  ["Citric acid","OC(=O)CC(O)(CC(=O)O)C(=O)O","poly",3.13,4.761,6.396],
  ["Phosphoric acid","OP(=O)(O)O","poly",2.148,7.199,12.35],
  ["Malonic acid","OC(=O)CC(=O)O","constants",2.85,5.70],
  ["Malic acid","OC(=O)CC(O)C(=O)O","constants",3.40,5.11],
  ["Terephthalic acid","O=C(O)c1ccc(C(=O)O)cc1","constants",3.54,4.34],
  ["Salicylic acid","O=C(O)c1ccccc1O","constants",2.98,13.6],
  ["Ethylenediamine","NCCN","diamines",6.86,9.92],
  ["Piperazine","N1CCNCC1","diamines",5.33,9.73],
  ["Acetic acid","CC(=O)O","carboxyl",4.76],
  ["Aspirin","CC(=O)Oc1ccccc1C(=O)O","asa",3.49],
  ["Benzoic acid","O=C(O)c1ccccc1","acid",4.204],
  ["Lactic acid","CC(O)C(=O)O","lactic",3.86],
  ["Formic acid","O=CO","carboxyl",3.75],
  ["Acrylic acid","C=CC(=O)O","carboxyl",4.25],
  ["Glycolic acid","OCC(=O)O","carboxyl",3.84],
  ["Propionic acid","CCC(=O)O","carboxyl",4.87],
  ["Phenol","Oc1ccccc1","acid",9.99],
  ["Fluoroacetic acid","FCC(=O)O","acid",2.59],
  ["Chloroacetic acid","ClCC(=O)O","acid",2.87],
  ["Bromoacetic acid","BrCC(=O)O","acid",2.9],
  ["Iodoacetic acid","ICC(=O)O","acid",3.18],
  ["Dichloroacetic acid","ClC(Cl)C(=O)O","acid",1.35],
  ["Trichloroacetic acid","ClC(Cl)(Cl)C(=O)O","acid",0.66],
  ["Trifluoroacetic acid","FC(F)(F)C(=O)O","carboxyl",0.23],
  ["Succinic acid","OC(=O)CCC(=O)O","diacid",4.21,5.64],
  ["Oxalic acid","OC(=O)C(=O)O","acid",1.25,3.81],
  ["Ammonia","N","amine",9.26],
  ["Methylamine","CN","amine",10.64],
  ["Ethylamine","CCN","amine",10.75],
  ["Diethylamine","CCNCC","amine",10.98],
  ["Triethylamine","CCN(CC)CC","amine",10.76],
  ["Pyrrolidine","C1CCNC1","amine",11.27],
  ["Aniline","Nc1ccccc1","amine",4.63],
  ["Pyridine","n1ccccc1","amine",5.25],
  ["Imidazole","c1ncc[nH]1","amine",6.95],
  ["Glycine","NCC(=O)O","amino",2.34,9.6],
  ["Alanine","C[C@H](N)C(=O)O","amino",2.34,9.69],
  ["Valine","CC(C)[C@H](N)C(=O)O","amino",2.32,9.62],
  ["Serine","OC[C@H](N)C(=O)O","amino",2.21,9.15],
  ["Leucine","CC(C)C[C@H](N)C(=O)O","amino",2.36,9.6],
  ["Methionine","CSCC[C@H](N)C(=O)O","amino",2.28,9.21],
  ["Proline","O=C(O)[C@@H]1CCCN1","amino",1.99,10.6],
  ["Asparagine","NC(=O)C[C@H](N)C(=O)O","amino",2.02,8.8],
  ["Phenylalanine","N[C@@H](Cc1ccccc1)C(=O)O","amino",1.83,9.13],
  ["Tyrosine","N[C@@H](Cc1ccc(O)cc1)C(=O)O","amino",2.2,9.11,10.07],
  ["Cysteine","N[C@@H](CS)C(=O)O","amino",1.96,8.18,10.28],
  ["Glutamine","N[C@@H](CCC(N)=O)C(=O)O","amino",2.17,9.13],
  ["Tryptophan","N[C@@H](Cc1c[nH]c2ccccc12)C(=O)O","amino",2.83,9.39],
  ["Histidine","N[C@@H](Cc1cnc[nH]1)C(=O)O","amino",1.82,6,9.17],
  ["Lysine","N[C@@H](CCCCN)C(=O)O","amino",2.18,8.95,10.53],
  ["Aspartic acid","N[C@@H](CC(=O)O)C(=O)O","amino",1.88,3.65,9.6],
  ["Glutamic acid","N[C@@H](CCC(=O)O)C(=O)O","amino",2.19,4.25,9.67],
].map(([name, smiles, source, ...pKa]) => ({ name, smiles, pKa, citation: sources[source][0], url: sources[source][1] }));

// Mansouri et al. (2019), Option 1 training files. The numeric ID is the
// "Molecule name" column. See data/pka/NOTICE.txt for attribution.
export const references = legacy.concat(aqueous.map(({ name, smiles, pKa, ...record }) => ({
  name, smiles, pKa: [pKa], ...record,
  citation: `Mansouri et al. (2019) · ${record.type === 'acid' ? 'acidic' : 'basic'} tr ${record.id} · ${record.temperature} °C`,
  url: 'https://doi.org/10.6084/m9.figshare.9877349.v1',
})));
