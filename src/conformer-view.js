// Orthographic, depth-tested sphere and cylinder rendering. The view rotates
// the camera basis, never the exported molecular coordinates. Canvas2D also
// works in embedded browsers without a WebGL context.
const colors = {
  C: [65,82,104], H: [232,239,247], O: [236,57,63], N: [52,101,232],
  P: [245,131,43], S: [247,193,35], F: [100,211,161], Cl: [42,183,95],
  Br: [174,65,44], I: [135,75,190], Gd: [29,161,167], Na: [143,94,217], K: [134,70,176],
  Cu: [194,104,55], Fe: [179,85,47], Zn: [104,128,169], Mg: [93,175,90], Ca: [94,157,79],
};
const radii = { H: 1.2, C: 1.7, O: 1.52, N: 1.55, F: 1.47, Cl: 1.75, Br: 1.85, I: 1.98, S: 1.8, P: 1.8, Gd: 2.35, Na: 2.15, K: 2.4 };
const sub = (a,b) => a.map((v,i) => v-b[i]);
const dot = (a,b) => a.reduce((sum,x,i) => sum + x*b[i], 0);
const unit = a => a.map(x => x / Math.hypot(...a));
const cross = ([a,b,c],[x,y,z]) => [b*z-c*y,c*x-a*z,a*y-b*x];
const mix = (a,b,t) => a.map((x,i) => x*Math.cos(t)+b[i]*Math.sin(t));

export function measure(points) {
  const [a,b,c] = points;
  if (!c) return Math.hypot(...sub(a,b));
  const cos = dot(unit(sub(a,b)), unit(sub(c,b)));
  return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
}

// Start with the long molecular axis across the screen, and the widest
// perpendicular spread mostly vertical. Keep a right-handed basis.
function frame(points) {
  const [origin] = points;
  let x = [1,0,0], y = [0,1,0], longest = 0;
  for (const a of points) for (const b of points) {
    const d = sub(a,b);
    if (dot(d,d) > longest) { longest = dot(d,d); x = unit(d); }
  }
  let best = 0;
  for (const p of [...points, origin.map((n,i) => n + Number(i === (Math.abs(x[1]) < 0.9 ? 1 : 0))*0.01)]) {
    const v = sub(p, origin);
    const ortho = sub(v, x.map(n => n*dot(x,v)));
    if (dot(ortho,ortho) > best) { best = dot(ortho,ortho); y = unit(ortho); }
  }
  const z = unit(cross(x,y));
  y = mix(y,z,0.42);
  return [mix(x,y,0.20), mix(y,x,-0.20), mix(z,cross(z,x),-0.42)];
}

export function createView(canvas, pick, hover) {
  const ctx = canvas.getContext('2d');
  let atoms, bonds, coordinates, basis, centered, scale, projected, frameId;
  let pixels, depth, ids, width, height, ratio;
  let overlay, refPoints, centeredRef, background, largest;
  let movingOn=true, referenceOn=true, offsets=false;
  let zoom = 1, space = false, hydrogen = true, selected = [], mode = 1;
  const visible = i => hydrogen || atoms[i].element !== 'H';
  const radius = i => {
    const r = radii[atoms[i].element] ?? 1.95;
    return space ? r : atoms[i].element === 'H' ? 0.235 : 0.235*r;
  };
  function center() {
    const included = (refPoints ?? coordinates).filter((_,i) => visible(i));
    if (!included.length) { centered = coordinates; scale = 1; return; }
    const mid = [0,1,2].map(k => included.reduce((sum,p) => sum+p[k], 0)/included.length);
    centered = coordinates.map(p => sub(p,mid));
    const extent = points => Math.max(...points.map((p,i)=>visible(i) ? Math.hypot(...p)+radius(i) : 0));
    scale = extent(centered);
    // Keep a fixed camera and scale while browsing fits, including symmetry
    // permutations that change the order of reference atoms.
    if (overlay) {
      centeredRef = refPoints.map(p=>sub(p,mid));
      scale = Math.max(scale,extent(centeredRef));
      for (const row of overlay.fits) scale=Math.max(scale,extent(row.coordinates.map(p=>sub(p,mid))));
    }
  }
  function reset() {
    if (!coordinates) return;
    const heavy = (refPoints ?? coordinates).filter((_,i) => atoms[i].element !== 'H');
    basis = frame(heavy.length >= 3 ? heavy : coordinates);
    zoom = 1;
    center();
    draw();
  }
  function rotate(dx,dy) {
    const [x,y,z] = basis;
    const z1 = mix(z,x,-dx);
    basis = [mix(x,z,dx),mix(y,z1,-dy),mix(z1,y,dy)];
    draw();
  }
  function magnify(factor) {
    zoom = Math.max(0.35,Math.min(4,zoom*factor));
    draw();
  }
  // Intersect viewing rays with the circular cross-section of a sphere or
  // a bond cylinder. At every pixel keep only the nearest surface.
  function surface(p, q, r, rgb, index, offset = 0) {
    let [x,y,z] = p;
    const dx = q ? q[0]-x : 0, dy = q ? q[1]-y : 0, dz = q ? q[2]-z : 0;
    const length = Math.hypot(dx,dy);
    if (q && length < 0.01) return;
    const ux = q ? dx/length : 1, uy = q ? dy/length : 0;
    const slope = q ? dz/length : 0, tilt = Math.hypot(1,slope);
    x -= uy*offset;
    y += ux*offset;
    const left = Math.max(0,Math.floor(x+Math.min(0,dx)-r));
    const right = Math.min(width-1,Math.ceil(x+Math.max(0,dx)+r));
    const bottom = Math.min(height-1,Math.ceil(y+Math.max(0,dy)+r));
    const top = Math.max(0,Math.floor(y+Math.min(0,dy)-r));
    const data = pixels.data;
    for (let v = top; v <= bottom; v++) for (let u = left; u <= right; u++) {
      const a = (u-x)*ux+(v-y)*uy;
      const b = (v-y)*ux-(u-x)*uy;
      const sq = r*r-b*b-(q ? 0 : a*a);
      if (sq <= 0) continue;
      const h = Math.sqrt(sq);
      const t = a+h*slope/tilt;
      if (q && (t < 0 || t > length)) continue;
      const d = z + a*slope + h*tilt;
      const k = v*width+u;
      if (d <= depth[k]) continue;
      depth[k] = d;
      ids[k] = index;
      const along = q ? -h*slope/tilt : a;
      const nx = (along*ux-b*uy)/r, ny = (along*uy+b*ux)/r, nz = h/(tilt*r);
      const diffuse = Math.max(0, -0.4*nx-0.61*ny+0.68*nz);
      const shine = Math.max(0, -0.24*nx-0.34*ny+0.909*nz);
      const light = 0.49+0.49*diffuse+0.12*nz;
      const gloss = 96*shine**26 + 9*shine**4;
      const j = k*4;
      data[j] = rgb[0]*light+gloss;
      data[j+1] = rgb[1]*light+gloss;
      data[j+2] = rgb[2]*light+gloss;
      data[j+3] = 255;
    }
  }
  function render() {
    frameId = 0;
    if (!coordinates || !canvas.clientWidth || !canvas.clientHeight) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    ratio = Math.min(2, 1250/Math.max(w,h));
    if (!pixels || width !== Math.round(w*ratio) || height !== Math.round(h*ratio)) {
      width = canvas.width = Math.round(w*ratio);
      height = canvas.height = Math.round(h*ratio);
      pixels = ctx.createImageData(width,height);
      depth = new Float32Array(width*height);
      ids = new Int16Array(width*height);
    }
    depth.fill(-Infinity);
    ids.fill(-1);
    pixels.data.fill(0);
    const k = zoom * Math.min(width-32*ratio,height-30*ratio) / (2*scale);
    const project = points => points.map((p,i) => [
      width/2 + dot(p,basis[0])*k, height/2 - dot(p,basis[1])*k, dot(p,basis[2])*k, radius(i)*k,
    ]);
    const moving = project(centered), ref = overlay && project(centeredRef);
    projected = overlay && !movingOn ? ref : moving;
    function layer(points, uniform, thickness) {
      const color = i => uniform ?? colors[atoms[i].element] ?? [41,154,165];
      if (!space) for (const {a,b,order,type} of bonds) {
        if (!visible(a) || !visible(b)) continue;
        const p = points[a], q = points[b];
        const mid = p.map((v,i) => (v+q[i])/2);
        for (let j = 0; j < order; j++) {
          const off = (j-(order-1)*0.5)*k*0.20;
          const r = thickness*k*(order === 1 ? 0.115 : 0.073);
          if (type === 9 || type === 10) {
            // A dashed connector distinguishes supplied dative and hydrogen bonds.
            for (let j = 0; j < 6; j++) {
              const along = t => p.map((x,l) => x+(q[l]-x)*t);
              surface(along(j/6),along((j+.58)/6),k*.062,[65,134,154],-1);
            }
            continue;
          }
          const tint = i => color(i).map(v => v*0.72+53);
          surface(p,mid,r,tint(a),-1,off);
          surface(mid,q,r,tint(b),-1,off);
        }
      }
      points.forEach((p,i) => { if (visible(i)) surface(p,null,p[3]*thickness,color(i),i); });
    }
    if (!overlay) layer(moving,null,1);
    else {
      if (movingOn) layer(moving,[37,105,214],1);
      if (referenceOn) {
        if (movingOn) {
          if (background?.length!==pixels.data.length) background=new Uint8ClampedArray(pixels.data.length);
          background.set(pixels.data);
          pixels.data.fill(0);
          depth.fill(-Infinity);
        }
        layer(ref,[238,132,37],movingOn && !space ? .70 : 1);
        if (movingOn) {
          // Composite the depth-tested layers independently. Coincident bonds
          // remain visible even when one structure sits behind the other.
          const data=pixels.data;
          for (let i=0;i<data.length;i+=4) {
            if (!background[i+3]) continue;
            const alpha=data[i+3] ? (space ? .47 : .79) : 0;
            for (let j=i;j<i+3;j++) data[j]=background[j]+(data[j]-background[j])*alpha;
            data[i+3]=255;
          }
        }
      }
    }
    ctx.putImageData(pixels,0,0);
    ctx.save();
    ctx.scale(ratio,ratio);
    if (overlay && movingOn && referenceOn && offsets) {
      ctx.save();
      ctx.beginPath();
      moving.forEach((p,i)=>{
        if (!visible(i)) return;
        ctx.moveTo(p[0]/ratio,p[1]/ratio);
        ctx.lineTo(ref[i][0]/ratio,ref[i][1]/ratio);
      });
      ctx.strokeStyle='#183852cc';
      ctx.lineWidth=1.5;
      ctx.setLineDash([3,3]);
      ctx.stroke();
      ctx.setLineDash([]);
      // Distinct rings identify both ends of a displacement, even when
      // another atom occupies almost the same position in the other layer.
      const ids=selected.length ? selected.filter(visible) : [largest];
      for (const i of ids) {
        for (const [point,color,pad] of [[moving[i],'#1b5fcf',5],[ref[i],'#c26006',2]]) {
          ctx.beginPath();
          ctx.arc(point[0]/ratio,point[1]/ratio,point[3]/ratio+pad,0,2*Math.PI);
          ctx.strokeStyle='#ffffffdf';
          ctx.lineWidth=3;
          ctx.stroke();
          ctx.strokeStyle=color;
          ctx.lineWidth=1.7;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    const marked = selected.filter(visible);
    if (mode > 1 && marked.length > 1) {
      ctx.beginPath();
      for (const i of marked) ctx.lineTo(projected[i][0]/ratio,projected[i][1]/ratio);
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = '#1455bd';
      ctx.lineWidth = 2;
      ctx.setLineDash([4,3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    marked.forEach((i,n) => {
      if (overlay && movingOn && referenceOn && offsets && mode===1) return;
      const [x,y,,r] = projected[i].map(v => v/ratio);
      ctx.beginPath();
      ctx.arc(x,y,r+3,0,2*Math.PI);
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'white';
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#1969d2';
      ctx.stroke();
      if (mode === 1) return;
      ctx.fillStyle = '#1754bb';
      ctx.beginPath();
      ctx.arc(x,y-r-4,8,0,2*Math.PI);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = 'white';
      ctx.font = 'bold 11px system-ui';
      ctx.fillText(String(n+1),x,y-r);
    });
    ctx.restore();
  }
  function draw() { if (!frameId) frameId = requestAnimationFrame(render); }
  function hit(e) {
    if (!ids) return -1;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX-rect.left)*ratio), y = Math.floor((e.clientY-rect.top)*ratio);
    return x >= 0 && x < width && y >= 0 && y < height ? ids[y*width+x] : -1;
  }
  const fingers = new Map();
  let dragged, pinch;
  const span = () => Math.hypot(...sub(...fingers.values()));
  canvas.onpointerdown = e => {
    if (!coordinates || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,[e.clientX,e.clientY]);
    dragged = fingers.size > 1;
    if (dragged) pinch = span();
  };
  canvas.onpointermove = e => {
    if (!coordinates) return;
    if (!fingers.has(e.pointerId)) {
      const i = hit(e);
      canvas.style.cursor = i < 0 ? 'grab' : 'pointer';
      hover(i);
      return;
    }
    const [dx,dy] = sub([e.clientX,e.clientY],fingers.get(e.pointerId));
    if (!dragged && Math.hypot(dx,dy) < 3) return;
    dragged = true;
    hover(-1);
    fingers.set(e.pointerId,[e.clientX,e.clientY]);
    if (fingers.size === 1) rotate(dx*0.013,dy*0.013);
    if (fingers.size === 2) {
      const next = span();
      if (pinch && next) magnify(next/pinch);
      pinch = next;
    }
  };
  canvas.onpointerup = e => {
    if (fingers.delete(e.pointerId) && !dragged) pick(hit(e));
  };
  canvas.onpointercancel = canvas.onlostpointercapture = e => fingers.delete(e.pointerId);
  canvas.onpointerleave = () => hover(-1);
  canvas.onwheel = e => { e.preventDefault(); magnify(Math.exp(-e.deltaY*0.0015)); };
  canvas.onkeydown = e => {
    const arrows = { ArrowLeft: [-0.16,0], ArrowRight: [0.16,0], ArrowUp: [0,-0.16], ArrowDown: [0,0.16] };
    if (arrows[e.key]) rotate(...arrows[e.key]);
    else if (e.key === '+' || e.key === '=') magnify(1.2);
    else if (e.key === '-') magnify(1/1.2);
    else if (e.key === 'Home') reset();
    else return;
    e.preventDefault();
  };
  const observer = new ResizeObserver(draw);
  observer.observe(canvas);
  return {
    show(result,index,comparison,reference) {
      const sameFrame = comparison && comparison===overlay;
      overlay=comparison;
      ({atoms,bonds}=result);
      const fit=overlay?.fits[index];
      coordinates=fit?.coordinates ?? result.conformers[index].coordinates;
      refPoints=null;
      if (fit) {
        largest=fit.pairs.reduce((big,p)=>p.distance>big.distance?p:big).moving;
        refPoints=coordinates.slice();
        for (const pair of fit.pairs) refPoints[pair.moving]=reference.conformers[0].coordinates[pair.reference];
      }
      if (sameFrame) { center(); draw(); }
      else reset();
    },
    layers(moving,reference,lines) {
      movingOn=moving;
      referenceOn=reference;
      offsets=lines;
      draw();
    },
    style(fill, showH) {
      space = fill;
      hydrogen = showH;
      if (coordinates) { center(); draw(); }
    },
    mark(indices, count) { selected = indices; mode = count; draw(); },
    reset, magnify,
    destroy() { observer.disconnect(); cancelAnimationFrame(frameId); },
  };
}
