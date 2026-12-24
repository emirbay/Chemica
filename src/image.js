/** Sizes and backgrounds for the engine's SVG output, and SVG -> PNG/JPEG. */
export function prepareSvg(raw, { width, height, zoomMode, background }) {
  const doc = new DOMParser().parseFromString(raw, 'image/svg+xml');
  const svg = doc.documentElement;
  if (svg.localName !== 'svg') throw new Error('The structure could not be drawn');
  const px = (v) => parseFloat(v) || 0;
  const vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
  const [x, y, w, h] = vb.length === 4 ? vb : [0, 0, px(svg.getAttribute('width')) || 1, px(svg.getAttribute('height')) || 1];
  const W = width || Math.ceil(w);
  const H = height || Math.ceil(h);
  let box = [x, y, w, h];
  if (zoomMode === 'autoshrink' && w <= W && h <= H) box = [x - (W - w) / 2, y - (H - h) / 2, W, H];
  svg.setAttribute('viewBox', box.join(' '));
  svg.setAttribute('width', W);
  svg.setAttribute('height', H);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  if (background) svg.setAttribute('style', `background-color:${background}`);
  return { source: new XMLSerializer().serializeToString(svg), width: W, height: H, background };
}

export async function svgToRaster({ source, width, height, background }, kind) {
  const url = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d');
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);
    return c.toDataURL(`image/${kind}`, 0.92);
  } finally {
    URL.revokeObjectURL(url);
  }
}
