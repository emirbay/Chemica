import { Molecule } from 'openchemlib';
import { METALS, SYMBOLS } from './elements.js';
import { alignedRmsd, fit, transform } from './conformer-fit.js';

const incompatible = 'The heavy-atom structures differ. Check connectivity, bond orders, charges and isotopes.';
const stereoError = 'Incompatible or ambiguous stereochemistry. Check the 3D coordinates and the stereoisomer.';
const tooComplex = 'Too many equivalent atom mappings for an exact comparison. Choose a smaller molecule.';

// Work on fresh heavy-atom graphs. File numbers and atom order are not identities.
function graph(model) {
  if (!model?.atoms?.length || !Array.isArray(model.bonds) || !model.conformers?.length) {
    throw new Error('Choose a generated molecule or a 3D MOL or SDF record.');
  }
  if (model.fragments || model.source === 'fragments') throw new Error('Select one molecular fragment before comparing.');
  const {atoms,bonds} = model;
  for (const {coordinates} of model.conformers) {
    if (!Array.isArray(coordinates) || coordinates.length!==atoms.length || !coordinates.every(p=>Array.isArray(p) && p.length===3 && p.every(x=>Number.isFinite(x) && Math.abs(x)<=1e6))) {
      throw new Error('Invalid 3D positions for comparison.');
    }
  }
  const ids = atoms.flatMap((a,i)=>a.element === 'H' ? [] : [i]);
  const n = ids.length;
  if (n<3 || n>80) throw new Error('Compare molecules with 3–80 non-hydrogen atoms.');
  if (atoms.some(a=>METALS.has(a.element)) || bonds.some(b=>[9,10].includes(b.type))) {
    throw new Error('The viewer can display metal complexes and coordination bonds. Alignment requires ordinary covalent bonds.');
  }
  if (atoms.some(a=>a.radical || (a.element==='H' && (a.isotope || a.charge || a.massDifference)))) {
    throw new Error('Comparison does not support radicals or charged or isotope-labeled hydrogens.');
  }
  const adj = ids.map(()=>[]), edge = ids.map(()=>new Uint8Array(n));
  const key = ids.map(i=>{
    const {element,charge=0,isotope=0,massDifference=0} = atoms[i];
    return [element,charge,isotope,massDifference].join(':');
  });
  const m = new Molecule(n,bonds.length);
  for (const i of ids) {
    const {element,charge=0} = atoms[i];
    const no = SYMBOLS.indexOf(element)+1;
    if (!no) throw new Error('Unknown atom in 3D comparison.');
    const k=m.addAtom(no);
    m.setAtomCharge(k,charge);
    if (atoms[i].isotope) m.setAtomMass(k,atoms[i].isotope);
  }
  const hydrogens = new Set(), edges = [];
  for (const bond of bonds) {
    const {a,b} = bond, t = bond.type ?? bond.order;
    const i = ids.indexOf(a), j = ids.indexOf(b);
    if (!atoms[a] || !atoms[b] || a===b || ![1,2,3,4].includes(t)) throw new Error('Invalid bond for comparison.');
    if (i<0 || j<0) {
      const h = i<0 ? a : b;
      if (t!==1 || i===j || hydrogens.has(h)) throw new Error('Each hydrogen must have a single covalent bond to one heavy atom.');
      hydrogens.add(h);
      continue;
    }
    if (edge[i][j]) throw new Error('Repeated bond for comparison.');
    edge[i][j] = edge[j][i] = t;
    adj[i].push(j);
    adj[j].push(i);
    const k = m.addBond(i,j);
    m.setBondType(k,[0,Molecule.cBondTypeSingle,Molecule.cBondTypeDouble,Molecule.cBondTypeTriple,Molecule.cBondTypeDelocalized][t]);
    edges.push({i,j,k,t});
  }
  const seen = new Set([0]);
  for (const i of seen) for (const j of adj[i]) seen.add(j);
  if (seen.size!==n || hydrogens.size+n!==atoms.length) throw new Error('Compare a single connected molecule. Select one fragment first.');
  // Normalize equivalent aromatic Kekulé assignments, never arbitrary changes in bond order.
  ids.forEach((id,i)=>{
    const [x,y,z]=model.conformers[0].coordinates[id];
    m.setAtomX(i,x); m.setAtomY(i,y); m.setAtomZ(i,z);
  });
  m.ensureHelperArrays(Molecule.cHelperCIP);
  const centers=ids.map((_,i)=>[1,2].includes(m.getAtomParity(i)));
  // Fused ring perception can mark a bridge through a saturated carbon as
  // aromatic. Use only rings whose neutral carbons can participate.
  const rings=m.getRingSet(), aromatic=new Set();
  for (let r=0;r<rings.getSize();r++) {
    if (!rings.isAromatic(r)) continue;
    if (rings.getRingAtoms(r).some(i=>m.getAtomicNo(i)===6 && !m.getAtomCharge(i) &&
      adj[i].every(j=>edge[i][j]===1))) continue;
    for (const k of rings.getRingBonds(r)) aromatic.add(k);
  }
  let phosphorusRing=false;
  for (const {i,j,k,t} of edges) {
    if (t===4 && !m.isRingBond(k)) throw new Error('An aromatic bond must be in a ring.');
    if (aromatic.has(k)) {
      edge[i][j] = edge[j][i] = 4;
      if ([atoms[ids[i]].element,atoms[ids[j]].element].sort().join('')==='NP') phosphorusRing=true;
    }
  }
  return {ids,n,adj,edge,key,centers,phosphorusRing,atoms:ids.map(i=>atoms[i])};
}

// Refine both graphs in the same color space. Equal colors are candidates
// only. Every edge and non-edge must still agree in the final bijection.
function correspondence(a,b) {
  if (a.n!==b.n) throw new Error('Different heavy-atom counts ('+a.n+' and '+b.n+'). Choose the same molecule.');
  let left = a.key, right = b.key;
  let previous = 0;
  for (let round=0;round<a.n;round++) {
    const tags = new Map();
    const refine = (g,labels)=>g.adj.map((neighbors,i)=>{
      const tag = labels[i]+'|'+neighbors.map(j=>g.edge[i][j]+'-'+labels[j]).sort().join(',');
      if (!tags.has(tag)) tags.set(tag,tags.size);
      return tags.get(tag);
    });
    left = refine(a,left);
    right = refine(b,right);
    if (tags.size===previous) break;
    previous = tags.size;
  }
  if ([...left].sort().join()!==[...right].sort().join()) throw new Error(incompatible);
  const candidates = left.map(tag=>right.flatMap((v,i)=>v===tag?[i]:[]));
  // Visit the most constrained atoms first and prefer the connected frontier.
  const order = [], done = new Set();
  while (done.size<a.n) {
    let best, score = -Infinity;
    for (let i=0;i<a.n;i++) {
      if (done.has(i)) continue;
      const degree = a.adj[i].filter(j=>done.has(j)).length;
      const priority = 100*degree - candidates[i].length + a.adj[i].length/10;
      if (priority>score) { best=i; score=priority; }
    }
    order.push(best);
    done.add(best);
  }
  return {candidates,order,labels:left};
}

const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function sign(points,indices,tetra) {
  const [i,j,k,l] = indices;
  if (tetra) {
    const a=sub(points[i],points[l]), b=sub(points[j],points[l]), c=sub(points[k],points[l]);
    const volume = a[0]*(b[1]*c[2]-b[2]*c[1]) + a[1]*(b[2]*c[0]-b[0]*c[2]) + a[2]*(b[0]*c[1]-b[1]*c[0]);
    return Math.abs(volume)<1e-5 ? 0 : Math.sign(volume);
  }
  const axis=sub(points[k],points[j]), u=sub(points[i],points[j]), v=sub(points[l],points[k]);
  const side=dot(u,v)*dot(axis,axis)-dot(u,axis)*dot(v,axis);
  return Math.abs(side)<1e-5 ? 0 : Math.sign(side);
}

// Compute orientation from the actual coordinates. Hydrogen coordinates and
// file wedge annotations are unnecessary for ordinary carbon stereocenters.
function stereoTests(g,labels) {
  const tests = [];
  const different = list=>new Set(list.map(j=>labels[j])).size===list.length;
  g.adj.forEach((list,i)=>{
    const {element:e,charge} = g.atoms[i];
    const single = list.every(j=>g.edge[i][j]===1);
    const tetra = (e==='C' && !charge && single) || (e==='N' && charge===1 && single)
      || (e==='S' && (list.length===4 || (list.length===3 && !single))) || e==='P' || e==='Si';
    if (tetra && (list.length===3 || list.length===4) && (different(list) || g.centers[i])) {
      tests.push({tetra:true,indices:list.length===3 ? [...list,i] : list});
    }
    for (const j of list) {
      if (j<=i || g.edge[i][j]!==2 || !['C','N'].includes(e) || !['C','N'].includes(g.atoms[j].element)) continue;
      const u=list.filter(k=>k!==j), v=g.adj[j].filter(k=>k!==i);
      if (!u.length || !v.length || !different(u) || !different(v)) continue;
      if (u.some(k=>g.edge[i][k]!==1) || v.some(k=>g.edge[j][k]!==1)) continue;
      tests.push({tetra:false,indices:[u[0],i,j,v[0]]});
    }
  });
  return tests;
}

// A transform is selected independently for each pose. A symmetry-related
// mapping that is optimal for the first pose can be wrong for the next one.
export function compareModels(moving,reference) {
  if (reference?.conformers?.length!==1) throw new Error('Choose one reference record.');
  const a=graph(moving), b=graph(reference);
  const {order,candidates,labels}=correspondence(a,b);
  const target=b.ids.map(i=>reference.conformers[0].coordinates[i]);
  const tests=stereoTests(a,labels);
  const rows=moving.conformers.map(({coordinates})=>{
    const xyz=a.ids.map(i=>coordinates[i]);
    return {xyz,signs:tests.map(t=>sign(xyz,t.indices,t.tetra)),min:Infinity};
  });
  const map=Array(a.n), used=new Set();
  let visited=0, mappings=0;
  function visit(depth,active) {
    if (++visited>2000000) throw new Error(tooComplex);
    if (depth===a.n) {
      if (++mappings>250000) throw new Error(tooComplex);
      const matched=map.map(j=>target[j]);
      const required=tests.map(t=>sign(matched,t.indices,t.tetra));
      for (const row of active) {
        if (required.some((v,i)=>!v || row.signs[i]!==v)) continue;
        const rmsd=alignedRmsd(row.xyz,matched);
        if (rmsd<row.min) { row.min=rmsd; row.map=map.slice(); }
      }
      return;
    }
    const i=order[depth];
    for (const j of candidates[i]) {
      if (used.has(j) || a.adj[i].some(k=>map[k]!=null && a.edge[i][k]!==b.edge[j][map[k]])) continue;
      map[i]=j;
      used.add(j);
      let keep=active;
      // The minimum sum of squared errors of any subset lower-bounds the
      // full objective. Prune only when no completion could win.
      if (mappings>32 && depth>=3 && depth+2<a.n && candidates[i].length>1) {
        const part=order.slice(0,depth+1), dest=part.map(k=>target[map[k]]);
        keep=active.filter(row=>{
          const d=alignedRmsd(part.map(k=>row.xyz[k]),dest);
          return d*d*part.length <= row.min*row.min*a.n+1e-7;
        });
      }
      if (keep.length) visit(depth+1,keep);
      used.delete(j);
      map[i]=undefined;
    }
  }
  visit(0,rows);
  if (!mappings) throw new Error(incompatible);
  if (rows.some(row=>!row.map)) throw new Error(stereoError);
  const fits=rows.map(({xyz,map},i)=>{
    const motion=fit(xyz,map.map(j=>target[j]));
    const coordinates=moving.conformers[i].coordinates.map(p=>transform(p,motion));
    const pairs=a.ids.map((id,k)=>{
      const j=map[k];
      return {moving:id,reference:b.ids[j],distance:Math.hypot(...sub(coordinates[id],target[j]))};
    });
    const rmsd=Math.sqrt(pairs.reduce((s,p)=>s+p.distance**2,0)/a.n);
    return {rmsd,...motion,coordinates,pairs};
  });
  const byRmsd=fits.map((_,i)=>i).sort((i,j)=>fits[i].rmsd-fits[j].rmsd);
  const warnings = [];
  if (a.phosphorusRing || b.phosphorusRing) warnings.push('Aromatic P–N ring bonds are treated as equivalent. Other tools may match them differently.');
  return {warnings,heavyAtoms:a.n,unit:'Å',fits,byRmsd,bestIndex:byRmsd[0],
    suggestedIndex:(moving.mlOrder ?? moving.diverseOrder)?.[0] ?? 0};
}
