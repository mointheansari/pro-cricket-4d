import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Mowed stadium outfield with alternating emerald stripes, subtle mowing checkerboard,
 * grain noise, 30-yard white dotted circle, and boundary rope ring.
 */
export function createOutfieldTexture() {
  const size = 1024;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');

  // Rich base emerald
  ctx.fillStyle = '#246c2e';
  ctx.fillRect(0, 0, size, size);

  // Alternating mowed stripes (vertical & subtle concentric broadcast look)
  const stripeCount = 26;
  const sw = size / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2b7d35' : '#20632a';
    ctx.fillRect(i * sw, 0, sw + 0.5, size);
  }
  // Subtle cross-hatch mowing bands
  for (let j = 0; j < stripeCount; j++) {
    ctx.fillStyle = j % 2 === 0 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.035)';
    ctx.fillRect(0, j * sw, size, sw);
  }

  // Organic grass grain
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 18;
    d[i] = Math.max(0, Math.min(255, d[i] + n * 0.7));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.6));
  }
  ctx.putImageData(img, 0, 0);

  // Radial stadium darkening outside boundary
  const cx = size / 2;
  const cy = size / 2;
  const worldDiam = 152; // radius 76 plane
  const pxPerMeter = size / worldDiam;

  const grad = ctx.createRadialGradient(cx, cy, 42 * pxPerMeter, cx, cy, 76 * pxPerMeter);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.75, 'rgba(12,35,16,0.18)');
  grad.addColorStop(1, 'rgba(8,22,12,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Outer warning track border just outside boundary
  ctx.strokeStyle = 'rgba(15, 70, 26, 0.75)';
  ctx.lineWidth = 4 * pxPerMeter;
  ctx.beginPath();
  ctx.arc(cx, cy, 66.2 * pxPerMeter, 0, Math.PI * 2);
  ctx.stroke();

  // Boundary rope line (crisp white)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 0.5 * pxPerMeter;
  ctx.beginPath();
  ctx.arc(cx, cy, 64.0 * pxPerMeter, 0, Math.PI * 2);
  ctx.stroke();

  // 30-yard circle (27.5m) with crisp dashes
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 0.42 * pxPerMeter;
  ctx.setLineDash([2.2 * pxPerMeter, 1.8 * pxPerMeter]);
  ctx.beginPath();
  ctx.arc(cx, cy, 27.5 * pxPerMeter, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Subtle green square area around the central pitches
  ctx.fillStyle = 'rgba(166, 152, 108, 0.14)';
  ctx.fillRect(cx - 11 * pxPerMeter, cy - 12.5 * pxPerMeter, 22 * pxPerMeter, 25 * pxPerMeter);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Cricket pitch texture with rolled clay, bowler footmarks, cracks, and painted creases.
 */
export function createPitchTexture(pitchHex = 0xc2a97e) {
  const w = 256;
  const h = 1024;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  const base = new THREE.Color(pitchHex);
  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, w, h);

  // Darker worn strip down the middle
  const midGrad = ctx.createLinearGradient(0, 0, w, 0);
  midGrad.addColorStop(0, 'rgba(65,105,48,0.42)');
  midGrad.addColorStop(0.14, 'rgba(180,152,102,0.18)');
  midGrad.addColorStop(0.5, 'rgba(235,216,182,0.12)');
  midGrad.addColorStop(0.86, 'rgba(180,152,102,0.18)');
  midGrad.addColorStop(1, 'rgba(65,105,48,0.42)');
  ctx.fillStyle = midGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle organic clay grain
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = 0.8 + Math.random() * 2.4;
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(90,70,45,0.08)' : 'rgba(255,245,220,0.09)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Realistic bowler landing footmarks / rough patches
  const drawRough = (rx, ry, rw, rh, alpha) => {
    const g = ctx.createRadialGradient(rx, ry, 2, rx, ry, Math.max(rw, rh));
    g.addColorStop(0, `rgba(110,82,52,${alpha})`);
    g.addColorStop(1, 'rgba(110,82,52,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(rx, ry, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawRough(w * 0.38, h * 0.14, 24, 34, 0.36);
  drawRough(w * 0.62, h * 0.14, 22, 30, 0.25);
  drawRough(w * 0.38, h * 0.86, 22, 32, 0.32);
  drawRough(w * 0.62, h * 0.86, 24, 34, 0.38);

  // Subtle pitch cracks on dry/dusty tracks
  ctx.strokeStyle = 'rgba(72,54,32,0.22)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 16; i++) {
    const x = 42 + Math.random() * (w - 84);
    const y = 180 + Math.random() * (h - 360);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 18, y + (Math.random() - 0.5) * 32);
    ctx.stroke();
  }

  // Painted white crease markings (pitch mesh length = 24.4m, stumps at +/- 10.06m)
  const zToY = (z) => ((z + 12.2) / 24.4) * h;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 5;

  const drawEndCrease = (stumpZ, dir) => {
    const yStump = zToY(stumpZ);
    const yPop = zToY(stumpZ + dir * 1.22);
    const leftRet = w * 0.12;
    const rightRet = w * 0.88;

    // Bowling crease
    ctx.beginPath();
    ctx.moveTo(leftRet, yStump);
    ctx.lineTo(rightRet, yStump);
    ctx.stroke();

    // Popping crease (extended full width)
    ctx.beginPath();
    ctx.moveTo(4, yPop);
    ctx.lineTo(w - 4, yPop);
    ctx.stroke();

    // Return creases
    ctx.beginPath();
    ctx.moveTo(leftRet, yStump - dir * 52);
    ctx.lineTo(leftRet, yPop);
    ctx.moveTo(rightRet, yStump - dir * 52);
    ctx.lineTo(rightRet, yPop);
    ctx.stroke();

    // Wide guide lines
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.24, yStump);
    ctx.lineTo(w * 0.24, yPop);
    ctx.moveTo(w * 0.76, yStump);
    ctx.lineTo(w * 0.76, yPop);
    ctx.stroke();
    ctx.lineWidth = 5;
  };

  drawEndCrease(-10.06, 1);  // Bowler end
  drawEndCrease(10.06, -1);  // Striker end

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Raised white-seam leather cricket ball texture.
 */
export function createBallTexture(color = '#f8fafc') {
  const w = 256;
  const h = 128;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);

  // Subtle leather dimple shading
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }

  // Primary dark/red seam band for white ball, cream for red ball
  const isWhite = color.toLowerCase().startsWith('#f');
  ctx.fillStyle = isWhite ? '#b91c1c' : '#7f1d1d';
  ctx.fillRect(0, h / 2 - 7, w, 14);

  // Double stitching lines
  ctx.strokeStyle = isWhite ? '#fef3c7' : '#ffffff';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(0, h / 2 - 4);
  ctx.lineTo(w, h / 2 - 4);
  ctx.moveTo(0, h / 2 + 4);
  ctx.lineTo(w, h / 2 + 4);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * English willow cricket bat grain texture.
 */
export function createBatTexture() {
  const w = 128;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#e7cf9d';
  ctx.fillRect(0, 0, w, h);

  for (let x = 0; x < w; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(138,100,45,0.16)' : 'rgba(255,244,214,0.14)';
    ctx.fillRect(x, 0, 3, h);
  }

  // Brand sticker across upper-mid face
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(10, 42, w - 20, 56);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(10, 42, w - 20, 10);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('APEX', w / 2, 82);
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('PRO 4D', w / 2, 95);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Animated-looking high-density stadium crowd tier texture.
 */
export function createCrowdTexture() {
  const w = 512;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  // Dark concrete tier backing
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(0, 0, w, h);

  // Deeper realistic stadium jersey distribution (fewer jarring neon blocks)
  const jerseyColors = [
    '#1e3a8a', '#1d4ed8', '#334155', '#475569', '#e2e8f0',
    '#b45309', '#991b1b', '#065f46', '#0f4c9c', '#64748b',
    '#f8fafc', '#1e293b', '#c2410c', '#eab308',
  ];

  // 16 rows of stadium seating & spectators
  const rows = 16;
  const rowH = h / rows;
  for (let r = 0; r < rows; r++) {
    // Concrete step shadow
    ctx.fillStyle = r % 2 === 0 ? '#0c1322' : '#141e30';
    ctx.fillRect(0, r * rowH, w, rowH);
    const shade = 0.72 + (r / rows) * 0.28;
    // Crowd silhouettes
    for (let x = 2; x < w; x += 5) {
      if (Math.random() < 0.2) continue; // empty seat
      const color = jerseyColors[Math.floor(Math.random() * jerseyColors.length)];
      const jitterY = (Math.random() - 0.5) * 2.0;
      ctx.globalAlpha = shade * (0.85 + Math.random() * 0.15);
      // Torso
      ctx.fillStyle = color;
      ctx.fillRect(x, r * rowH + 5 + jitterY, 3.8, rowH - 6);
      // Head
      ctx.fillStyle = Math.random() < 0.5 ? '#c69364' : '#7a4b2a';
      ctx.beginPath();
      ctx.arc(x + 1.9, r * rowH + 3.6 + jitterY, 1.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Subtle top/bottom ambient occlusion shadow across tier
  const ao = ctx.createLinearGradient(0, 0, 0, h);
  ao.addColorStop(0, 'rgba(5,10,20,0.52)');
  ao.addColorStop(0.28, 'rgba(5,10,20,0.08)');
  ao.addColorStop(0.85, 'rgba(5,10,20,0.1)');
  ao.addColorStop(1, 'rgba(5,10,20,0.45)');
  ctx.fillStyle = ao;
  ctx.fillRect(0, 0, w, h);

  // Vertical concrete stair aisles
  ctx.fillStyle = 'rgba(10,16,28,0.82)';
  for (let x = 0; x < w; x += 128) {
    ctx.fillRect(x, 0, 10, h);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(9, 1);
  return tex;
}

/**
 * Crisp sponsor LED boundary board texture (original fictional sports brands).
 */
export function createBoundaryBoardTexture() {
  const w = 1024;
  const h = 96;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  const panels = [
    { bg: '#0f172a', fg: '#facc15', text: 'APEX SPORTS' },
    { bg: '#0284c7', fg: '#ffffff', text: 'STRIDE PRO' },
    { bg: '#b91c1c', fg: '#fef08a', text: 'NOVA 4D' },
    { bg: '#047857', fg: '#ffffff', text: 'PULSE ENERGY' },
  ];
  const pw = w / panels.length;
  panels.forEach((p, idx) => {
    ctx.fillStyle = p.bg;
    ctx.fillRect(idx * pw, 0, pw, h);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(idx * pw, 0, pw, 8);
    ctx.fillStyle = p.fg;
    ctx.font = '900 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.text, idx * pw + pw / 2, h / 2 + 2);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(7, 1);
  return tex;
}

/**
 * Sky dome vertical gradient texture for Day, Dusk, and Night atmospheres.
 */
export function createSkyTexture(topHex, bottomHex, mode = 'day') {
  const w = 64;
  const h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  const top = new THREE.Color(topHex);
  const bot = new THREE.Color(bottomHex);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, `#${top.getHexString()}`);
  grad.addColorStop(0.55, `#${top.clone().lerp(bot, 0.55).getHexString()}`);
  grad.addColorStop(0.75, `#${bot.getHexString()}`);
  grad.addColorStop(1, mode === 'night' ? '#091120' : '#4a6b4e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (mode === 'night') {
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.6})`;
      ctx.fillRect(Math.random() * w, Math.random() * (h * 0.55), 1.2, 1.2);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
