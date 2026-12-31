// Horn's quaternion alignment. A proper rotation cannot superimpose a mirror
// image. Correspondences use the input atom order, without matching hydrogens.
export function alignedRmsd(a,b) {
  return solve(a,b,false);
}

// fit(a,b) maps columns by R a + t into the frame of b. Only the winning
// correspondence needs eigenvectors. Duplicate pruning uses eigenvalues alone.
export function fit(a,b) {
  return solve(a,b,true);
}

export function transform(point, {rotation,translation}) {
  return rotation.map(([x,y,z],i) => x*point[0]+y*point[1]+z*point[2]+translation[i]);
}

function solve(a,b,withTransform) {
  const centers=[];
  const centered = xyz => {
    const mean = [0, 1, 2].map(k => xyz.reduce((s, p) => s + p[k], 0) / xyz.length);
    if (withTransform) centers.push(mean);
    return xyz.map(p => p.map((x, k) => x - mean[k]));
  };
  const left = centered(a), right = centered(b);
  const cov = Array(9).fill(0);
  let norm = 0;
  for (let n = 0; n < left.length; n++) {
    for (let i = 0; i < 3; i++) {
      norm += left[n][i] ** 2 + right[n][i] ** 2;
      for (let j = 0; j < 3; j++) cov[3*i+j] += left[n][i] * right[n][j];
    }
  }
  const [xx,xy,xz,yx,yy,yz,zx,zy,zz] = cov;
  const m = [
    [xx+yy+zz, yz-zy, zx-xz, xy-yx],
    [yz-zy, xx-yy-zz, xy+yx, zx+xz],
    [zx-xz, xy+yx, yy-xx-zz, yz+zy],
    [xy-yx, zx+xz, yz+zy, zz-xx-yy],
  ];
  const vectors = withTransform && [[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]];
  // Jacobi diagonalization of a real symmetric 4x4 matrix.
  for (let iter = 0; iter < 12; iter++) {
    for (let i = 0; i < 3; i++) for (let j = i+1; j < 4; j++) {
      if (Math.abs(m[i][j]) < 1e-12) continue;
      const angle = Math.atan2(2*m[i][j], m[j][j]-m[i][i]) / 2;
      const c = Math.cos(angle), s = Math.sin(angle);
      for (let k = 0; k < 4; k++) {
        const x = m[k][i], y = m[k][j];
        m[k][i] = c*x-s*y;
        m[k][j] = s*x+c*y;
        if (vectors) {
          const u = vectors[k][i], v = vectors[k][j];
          vectors[k][i] = c*u-s*v;
          vectors[k][j] = s*u+c*v;
        }
      }
      for (let k = 0; k < 4; k++) {
        const x = m[i][k], y = m[j][k];
        m[i][k] = c*x-s*y;
        m[j][k] = s*x+c*y;
      }
    }
  }
  const optimum = Math.max(...m.map((row,i) => row[i]));
  if (!vectors) return Math.sqrt(Math.max(0, norm-2*optimum) / a.length);
  const best = m.findIndex((row,i) => row[i] === optimum);
  const [w,x,y,z] = vectors.map(row=>row[best]);
  const rotation = [
    [1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)],
    [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)],
    [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)],
  ];
  const moved = transform(centers[0],{rotation,translation:[0,0,0]});
  const translation = centers[1].map((v,i)=>v-moved[i]);
  return {rotation,translation};
}
