import * as THREE from 'three';

let sharedBatTexture = null;
export function setSharedBatTexture(tex) {
  sharedBatTexture = tex;
}

/**
 * High-resolution procedural portrait face texture mapped onto the head sphere.
 * Creates realistic adult facial shading, eyes (sclera/iris/pupil/catchlight),
 * feathered brows, nose bridge, lips, and varied beard/stubble styles per player.
 */
function makeFaceTexture(skinHex, seed = 1) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  const base = new THREE.Color(skinHex);
  const dark = base.clone().multiplyScalar(0.72);
  const warm = base.clone().lerp(new THREE.Color(0xc26d5a), 0.14);
  const light = base.clone().lerp(new THREE.Color(0xfff0e2), 0.18);

  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle ambient face shading around cheeks/temple/jaw
  const vig = ctx.createRadialGradient(128, 118, 28, 128, 128, 128);
  vig.addColorStop(0, `rgba(${Math.round(light.r * 255)},${Math.round(light.g * 255)},${Math.round(light.b * 255)},0.35)`);
  vig.addColorStop(0.65, 'rgba(0,0,0,0)');
  vig.addColorStop(1, `rgba(${Math.round(dark.r * 255)},${Math.round(dark.g * 255)},${Math.round(dark.b * 255)},0.58)`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle warm blush on cheekbones & nose bridge
  ctx.fillStyle = `rgba(${Math.round(warm.r * 255)},${Math.round(warm.g * 255)},${Math.round(warm.b * 255)},0.22)`;
  ctx.beginPath(); ctx.ellipse(88, 134, 24, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(168, 134, 24, 15, 0, 0, Math.PI * 2); ctx.fill();

  // Optional beard / athletic stubble (distinct across squad!)
  const beardType = seed % 3; // 0: full neat beard, 1: light stubble, 2: goatee/mustache
  if (beardType === 0) {
    ctx.fillStyle = 'rgba(26, 18, 14, 0.72)';
    ctx.beginPath();
    ctx.moveTo(64, 146);
    ctx.quadraticCurveTo(68, 212, 128, 224);
    ctx.quadraticCurveTo(188, 212, 192, 146);
    ctx.lineTo(176, 152);
    ctx.quadraticCurveTo(166, 192, 128, 196);
    ctx.quadraticCurveTo(90, 192, 80, 152);
    ctx.closePath();
    ctx.fill();
    // Mustache
    ctx.beginPath();
    ctx.ellipse(128, 162, 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (beardType === 1) {
    ctx.fillStyle = 'rgba(28, 20, 15, 0.24)';
    ctx.beginPath();
    ctx.ellipse(128, 188, 52, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 420; i++) {
      const rx = 74 + Math.random() * 108;
      const ry = 154 + Math.random() * 62;
      if (Math.hypot((rx - 128) / 56, (ry - 185) / 36) < 1) {
        ctx.fillStyle = 'rgba(20,14,10,0.28)';
        ctx.fillRect(rx, ry, 1.4, 1.4);
      }
    }
  } else {
    // Neat mustache + light chin stubble
    ctx.fillStyle = 'rgba(24, 17, 13, 0.56)';
    ctx.beginPath();
    ctx.ellipse(128, 160, 22, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    ctx.ellipse(128, 198, 20, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Eye sockets soft shadow
  ctx.fillStyle = 'rgba(35, 18, 10, 0.20)';
  ctx.beginPath(); ctx.ellipse(94, 108, 20, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(162, 108, 20, 12, 0, 0, Math.PI * 2); ctx.fill();

  // Realistic eyes (sclera + iris + pupil + highlight)
  const drawEye = (ex, ey) => {
    ctx.fillStyle = '#f2ede8';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 11, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Upper lash line
    ctx.strokeStyle = '#14100d';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(ex, ey - 0.5, 11.5, 6.2, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    // Iris
    ctx.fillStyle = seed % 5 === 0 ? '#4d6b53' : '#3a2314';
    ctx.beginPath();
    ctx.arc(ex, ey, 4.9, 0, Math.PI * 2);
    ctx.fill();
    // Pupil
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(ex, ey, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // Catchlight glint
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(ex + 1.8, ey - 1.6, 1.3, 0, Math.PI * 2);
    ctx.fill();
  };
  drawEye(94, 108);
  drawEye(162, 108);

  // Feathered natural eyebrows
  ctx.strokeStyle = '#1c130e';
  ctx.lineWidth = 5.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(76, 95);
  ctx.quadraticCurveTo(96, 87, 112, 94);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(144, 94);
  ctx.quadraticCurveTo(160, 87, 180, 95);
  ctx.stroke();

  // Nose bridge highlight & nostrils shadow
  ctx.strokeStyle = `rgba(${Math.round(dark.r * 255)},${Math.round(dark.g * 255)},${Math.round(dark.b * 255)},0.38)`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(118, 108);
  ctx.lineTo(115, 140);
  ctx.moveTo(138, 108);
  ctx.lineTo(141, 140);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,245,235,0.22)';
  ctx.beginPath();
  ctx.ellipse(128, 128, 4.5, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(32,16,10,0.52)';
  ctx.beginPath(); ctx.ellipse(121, 143, 4, 2.5, 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(135, 143, 4, 2.5, -0.25, 0, Math.PI * 2); ctx.fill();

  // Natural athletic lips (focused neutral expression)
  ctx.fillStyle = '#9c5a52';
  ctx.beginPath();
  ctx.moveTo(108, 174);
  ctx.quadraticCurveTo(128, 168, 148, 174);
  ctx.quadraticCurveTo(128, 177, 108, 174);
  ctx.fill();
  ctx.fillStyle = '#b46e66';
  ctx.beginPath();
  ctx.moveTo(110, 175);
  ctx.quadraticCurveTo(128, 185, 146, 175);
  ctx.quadraticCurveTo(128, 177, 110, 175);
  ctx.fill();
  ctx.strokeStyle = 'rgba(42,16,14,0.6)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(106, 174);
  ctx.quadraticCurveTo(128, 176, 150, 174);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural athletic jersey front & back canvas textures with fabric folds,
 * collar trim, weave shading, and crisp squad number.
 */
function makeJerseyTexture(primaryHex, secondaryHex, accentHex, numberStr = '', isFront = false, teamCode = '') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, 256);
  const base = new THREE.Color(primaryHex);
  const dark = base.clone().multiplyScalar(0.66);
  const light = base.clone().lerp(new THREE.Color(0xffffff), 0.10);
  g.addColorStop(0, `#${light.getHexString()}`);
  g.addColorStop(0.55, `#${base.getHexString()}`);
  g.addColorStop(1, `#${dark.getHexString()}`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle vertical cloth drape / compression fold shadows
  for (let i = 0; i < 6; i++) {
    const fx = 22 + i * 42;
    const fg = ctx.createLinearGradient(fx - 12, 0, fx + 12, 0);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(0.5, 'rgba(0,0,0,0.09)');
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(fx - 12, 0, 24, 256);
  }

  // Side mesh accent panels
  ctx.fillStyle = secondaryHex;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(44, 0); ctx.lineTo(22, 256); ctx.lineTo(0, 256); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(256, 0); ctx.lineTo(212, 0); ctx.lineTo(234, 256); ctx.lineTo(256, 256); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;

  // Fine breathable knit micro-texture
  ctx.fillStyle = 'rgba(255,255,255,0.028)';
  for (let y = 0; y < 256; y += 3) ctx.fillRect(0, y, 256, 1);

  if (isFront) {
    ctx.strokeStyle = secondaryHex;
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(86, 0); ctx.lineTo(128, 42); ctx.lineTo(170, 0); ctx.stroke();

    ctx.fillStyle = accentHex;
    ctx.font = '900 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(teamCode || 'PRO', 128, 108);

    ctx.fillStyle = secondaryHex;
    ctx.beginPath(); ctx.arc(166, 60, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = accentHex; ctx.lineWidth = 2; ctx.stroke();
  } else if (numberStr) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(72, 46, 112, 9);
    ctx.fillStyle = accentHex;
    ctx.font = '900 100px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 5;
    ctx.strokeText(numberStr, 128, 134);
    ctx.fillText(numberStr, 128, 134);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Refined adult-proportioned athletic torso (broad lats, slim athletic waist).
 */
function makeTorsoGeometry() {
  const pts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.132, 0.03),  // slimmer athletic waist
    new THREE.Vector2(0.146, 0.16),  // tapered obliques
    new THREE.Vector2(0.178, 0.34),  // ribcage
    new THREE.Vector2(0.208, 0.49),  // broad athletic shoulders/chest
    new THREE.Vector2(0.184, 0.56),  // trapezius slope
    new THREE.Vector2(0.072, 0.60),  // neck base
    new THREE.Vector2(0.01, 0.605),
  ];
  const geo = new THREE.LatheGeometry(pts, 22);
  geo.scale(1.06, 1.0, 0.66);
  geo.computeVertexNormals();
  return geo;
}

let cachedTorsoGeo = null;
function getTorsoGeo() {
  if (!cachedTorsoGeo) cachedTorsoGeo = makeTorsoGeometry();
  return cachedTorsoGeo;
}

function makeSculptedPad(padMat, whiteMat, strapMat) {
  const pad = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.080, 0.068, 0.46, 14, 1, false, -Math.PI * 0.48, Math.PI * 0.96),
    padMat
  );
  shell.position.set(0, -0.22, 0.012);
  shell.castShadow = true;
  pad.add(shell);

  for (let i = -3; i <= 3; i++) {
    const ang = i * 0.21;
    const rib = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.010, 0.40, 4, 8),
      i === 0 ? whiteMat : padMat
    );
    rib.position.set(Math.sin(ang) * 0.077, -0.22, Math.cos(ang) * 0.077 + 0.008);
    pad.add(rib);
  }

  for (let k = 0; k < 2; k++) {
    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.080, 0.048, 14, 1, false, -Math.PI * 0.5, Math.PI),
      whiteMat
    );
    roll.position.set(0, 0.03 + k * 0.048, 0.015);
    roll.castShadow = true;
    pad.add(roll);
  }

  const flap = new THREE.Mesh(
    new THREE.SphereGeometry(0.076, 12, 8, 0, Math.PI, 0, Math.PI * 0.6),
    padMat
  );
  flap.rotation.y = -Math.PI / 2;
  flap.position.set(0, 0.082, 0.018);
  pad.add(flap);

  for (const sy of [-0.09, -0.30]) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.063, 0.008, 6, 16), strapMat);
    strap.rotation.x = Math.PI / 2;
    strap.position.set(0, sy, 0);
    pad.add(strap);
  }

  return pad;
}

/**
 * Create realistic adult-proportioned (1:7.5) 3D cricketer with painted portrait face,
 * matte breathable jersey fabric, lacquered physical helmet + titanium grille,
 * curved ribbed pads, tapered willow bat, and cleats.
 */
export function createCricketer({
  role = 'fielder',
  team,
  skinColor = 0xd09461,
  number = 18,
  isLeftHand = false,
}) {
  const root = new THREE.Group();
  root.userData.role = role;
  root.userData.isLeftHand = isLeftHand;

  const isUmpire = role === 'umpire';
  const primaryHex = isUmpire ? '#f1f5f9' : team.primary;
  const secondaryHex = isUmpire ? '#1e293b' : team.secondary;
  const accentHex = isUmpire ? '#0f172a' : (team.accent || '#ffffff');
  const pantsCol = isUmpire ? 0x111827 : new THREE.Color(team.pants).getHex();
  const helmetCol = new THREE.Color(team.helmet || team.primary).getHex();
  const padCol = new THREE.Color(team.pad || '#f1f5f9').getHex();

  // Realistic PBR material response (matte athletic cloth, soft skin, glossy helmet!)
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.62, metalness: 0.02 });
  const faceTex = makeFaceTexture(skinColor, number || 18);
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.60, metalness: 0.02 });
  const jerseyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(primaryHex).getHex(),
    roughness: 0.86,
    metalness: 0.02,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(secondaryHex).getHex(),
    roughness: 0.68,
    metalness: 0.06,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsCol, roughness: 0.88, metalness: 0.02 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42, metalness: 0.06 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.34, metalness: 0.1 });
  const padMat = new THREE.MeshStandardMaterial({
    color: role === 'keeper' ? 0xf1f5f9 : padCol,
    roughness: 0.50,
    metalness: 0.06,
  });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: helmetCol,
    roughness: 0.22,
    metalness: 0.22,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.26, metalness: 0.9 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1a130e, roughness: 0.9 });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.86 });

  const blobShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 22),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.36, depthWrite: false })
  );
  blobShadow.rotation.x = -Math.PI / 2;
  blobShadow.position.y = 0.018;
  root.add(blobShadow);

  // Pelvis at taller realistic adult height (1.03m!)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 1.03, 0);
  root.add(pelvis);

  const hipMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.132, 0.115, 8, 16), pantsMat);
  hipMesh.rotation.z = Math.PI / 2;
  hipMesh.scale.set(0.84, 1.0, 0.72);
  hipMesh.castShadow = true;
  pelvis.add(hipMesh);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.02, 8, 20), trimMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.12, 0.76, 1);
  belt.position.y = 0.062;
  pelvis.add(belt);

  // Torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.06, 0);
  pelvis.add(torso);

  const torsoMesh = new THREE.Mesh(getTorsoGeo(), jerseyMat);
  torsoMesh.castShadow = true;
  torso.add(torsoMesh);

  const frontTex = makeJerseyTexture(primaryHex, secondaryHex, accentHex, '', true, isUmpire ? 'UMP' : team.code);
  const frontPanel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.188, 0.155, 0.40, 16, 1, true, -0.82, 1.64),
    new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.85, side: THREE.FrontSide })
  );
  frontPanel.position.set(0, 0.30, 0.015);
  frontPanel.scale.set(1.03, 1.0, 0.71);
  torso.add(frontPanel);

  const backTex = makeJerseyTexture(primaryHex, secondaryHex, accentHex, isUmpire ? '' : String(number), false, '');
  const backPanel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.188, 0.155, 0.40, 16, 1, true, Math.PI - 0.85, 1.7),
    new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.85, side: THREE.FrontSide })
  );
  backPanel.position.set(0, 0.30, -0.015);
  backPanel.scale.set(1.03, 1.0, 0.71);
  torso.add(backPanel);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.018, 8, 18), trimMat);
  collar.rotation.x = Math.PI / 2 + 0.12;
  collar.position.set(0, 0.575, 0.008);
  torso.add(collar);

  // ===== NECK & REALISTIC ADULT HEAD (1:7.5 ratio!) =====
  const neck = new THREE.Group();
  neck.position.set(0, 0.585, 0.01);
  torso.add(neck);

  const neckCyl = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.075, 6, 12), skinMat);
  neckCyl.position.y = 0.042;
  neck.add(neckCyl);

  const head = new THREE.Group();
  head.position.set(0, 0.148, 0.012);
  neck.add(head);

  // Realistic adult head radius (0.098 instead of bulky 0.118!)
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.098, 24, 20), skinMat);
  cranium.scale.set(0.88, 1.09, 0.98);
  cranium.castShadow = true;
  head.add(cranium);

  // Mapped high-resolution portrait face overlay on front of cranium!
  const faceShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.100, 22, 18, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.16, Math.PI * 0.68),
    faceMat
  );
  faceShell.scale.set(0.88, 1.09, 0.98);
  // Rotate so face texture center aligns precisely with +Z forward
  faceShell.rotation.y = Math.PI / 2;
  head.add(faceShell);

  // Subtle sculpted nose bridge protruding for real side-profile silhouette!
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.038, 8), skinMat);
  nose.rotation.x = Math.PI * 0.44;
  nose.position.set(0, -0.005, 0.096);
  head.add(nose);

  // Ears
  for (const ex of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), skinMat);
    ear.scale.set(0.55, 1.15, 0.72);
    ear.position.set(ex * 0.088, -0.004, -0.008);
    head.add(ear);
  }

  // Hair cap
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.102, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hair.scale.set(0.90, 1.06, 0.99);
  hair.position.set(0, 0.014, -0.01);
  head.add(hair);

  // Headgear
  if (role === 'batsman' || role === 'keeper') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.114, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62),
      helmetMat
    );
    dome.scale.set(0.95, 1.05, 1.0);
    dome.position.set(0, 0.02, -0.005);
    dome.castShadow = true;
    head.add(dome);

    for (const sx of [-1, 1]) {
      const earGuard = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.094, 0.088), helmetMat);
      earGuard.position.set(sx * 0.102, -0.032, 0.008);
      head.add(earGuard);
    }

    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.064, 0.024), helmetMat);
    stem.position.set(0, -0.064, -0.094);
    head.add(stem);

    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.118, 0.124, 0.016, 18, 1, false, -0.82, 1.64),
      helmetMat
    );
    visor.position.set(0, 0.048, 0.028);
    visor.rotation.x = 0.22;
    head.add(visor);

    for (const gy of [0.004, -0.026, -0.056]) {
      const hBar = new THREE.Mesh(
        new THREE.TorusGeometry(0.112, 0.0048, 6, 18, Math.PI * 0.72),
        metalMat
      );
      hBar.rotation.x = Math.PI / 2;
      hBar.rotation.z = Math.PI * 0.14;
      hBar.position.set(0, gy, 0.022);
      head.add(hBar);
    }
    for (const gx of [-0.054, -0.018, 0.018, 0.054]) {
      const vBar = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.082, 6), metalMat);
      vBar.position.set(gx, -0.024, 0.122);
      head.add(vBar);
    }
  } else if (isUmpire) {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.235, 0.02, 24), whiteMat);
    brim.position.y = 0.062;
    brim.castShadow = true;
    head.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.112, 0.088, 20), whiteMat);
    crown.position.y = 0.108;
    head.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.113, 0.113, 0.02, 20), strapMat);
    band.position.y = 0.08;
    head.add(band);
    const shades = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.028, 0.026),
      new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.12, metalness: 0.85 })
    );
    shades.position.set(0, 0.015, 0.092);
    head.add(shades);
  } else {
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.108, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      helmetMat
    );
    capDome.scale.set(0.94, 1.04, 1.0);
    capDome.position.set(0, 0.022, 0);
    capDome.castShadow = true;
    head.add(capDome);
    const capBill = new THREE.Mesh(
      new THREE.CylinderGeometry(0.108, 0.114, 0.014, 16, 1, false, -0.78, 1.56),
      trimMat
    );
    capBill.position.set(0, 0.04, 0.038);
    capBill.rotation.x = 0.16;
    head.add(capBill);
  }

  // ===== ARMS =====
  function makeArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.228, 0.495, 0);
    torso.add(shoulder);

    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), jerseyMat);
    delt.scale.set(0.92, 1.0, 0.90);
    delt.castShadow = true;
    shoulder.add(delt);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.060, 0.055, 0.16, 14), jerseyMat);
    sleeve.position.y = -0.088;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.007, 6, 14), trimMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.164;
    shoulder.add(cuff);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.043, 0.145, 6, 12), skinMat);
    upperArm.position.y = -0.23;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.31, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.040, 10, 10), skinMat);
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.037, 0.20, 6, 12), skinMat);
    forearm.position.y = -0.14;
    forearm.castShadow = true;
    elbow.add(forearm);

    const isGloved = role === 'batsman' || role === 'keeper';
    let hand;
    if (isGloved) {
      hand = new THREE.Group();
      const palm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.041, 0.06, 6, 12),
        role === 'keeper' ? trimMat : whiteMat
      );
      palm.scale.set(1.06, 1.0, 0.84);
      hand.add(palm);
      const wristBand = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.043, 0.036, 12), trimMat);
      wristBand.position.y = 0.048;
      hand.add(wristBand);
      hand.position.y = -0.295;
    } else {
      hand = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.042, 6, 10), skinMat);
      hand.scale.set(0.95, 1.0, 0.65);
      hand.position.y = -0.285;
    }
    elbow.add(hand);

    return { shoulder, elbow, hand };
  }

  const armL = makeArm(-1);
  const armR = makeArm(1);

  // ===== LEGS (longer athletic proportions!) =====
  function makeLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.098, -0.05, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.34, 8, 14), pantsMat);
    thigh.position.y = -0.235;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.47, 0);
    hip.add(knee);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), pantsMat);
    knee.add(kneeJoint);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.33, 8, 14), pantsMat);
    shin.position.y = -0.225;
    shin.castShadow = true;
    knee.add(shin);

    if (role === 'batsman' || role === 'keeper') {
      const pad = makeSculptedPad(padMat, whiteMat, strapMat);
      knee.add(pad);
    }

    const footGroup = new THREE.Group();
    footGroup.position.set(0, -0.46, 0.045);
    const shoeUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.145, 6, 12), shoeMat);
    shoeUpper.rotation.x = Math.PI / 2;
    shoeUpper.scale.set(1.04, 1.0, 0.76);
    shoeUpper.castShadow = true;
    footGroup.add(shoeUpper);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.02, 0.215), trimMat);
    sole.position.set(0, -0.03, 0);
    footGroup.add(sole);
    knee.add(footGroup);

    return { hip, knee, foot: footGroup };
  }

  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // ===== ENGLISH WILLOW BAT =====
  let bat = null;
  if (role === 'batsman') {
    bat = new THREE.Group();
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.018, 0.30, 12),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.92 })
    );
    handle.position.y = -0.08;
    bat.add(handle);

    const gripRing = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 6, 12), trimMat);
    gripRing.rotation.x = Math.PI / 2;
    gripRing.position.y = -0.21;
    bat.add(gripRing);

    const bladeMat = sharedBatTexture
      ? new THREE.MeshStandardMaterial({ map: sharedBatTexture, roughness: 0.45, metalness: 0.05 })
      : new THREE.MeshStandardMaterial({ color: 0xe7cf9d, roughness: 0.48 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.04), bladeMat);
    blade.position.y = -0.50;
    blade.castShadow = true;
    bat.add(blade);

    const spine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.032, 0.52, 8),
      new THREE.MeshStandardMaterial({ color: 0xdcc088, roughness: 0.48 })
    );
    spine.position.set(0, -0.49, -0.018);
    spine.scale.set(1.2, 1, 0.72);
    bat.add(spine);

    const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.053, 0.04, 12), strapMat);
    toe.rotation.x = Math.PI / 2;
    toe.scale.set(1.0, 1.0, 0.32);
    toe.position.set(0, -0.785, 0);
    bat.add(toe);

    const dominantHand = isLeftHand ? armL.elbow : armR.elbow;
    bat.position.set(0, -0.285, 0.032);
    dominantHand.add(bat);
  }

  let heldBall = null;
  if (role === 'bowler') {
    heldBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.06 })
    );
    heldBall.position.set(0, -0.30, 0.025);
    armR.elbow.add(heldBall);
  }

  const rig = {
    root, pelvis, torso, neck, head, armL, armR, legL, legR, bat, heldBall, role, isLeftHand,
  };

  resetPose(rig);
  return rig;
}

export function resetPose(rig) {
  rig.pelvis.position.set(0, 1.03, 0);
  rig.pelvis.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.armL.shoulder.rotation.set(0, 0, 0.09);
  rig.armL.elbow.rotation.set(-0.22, 0, 0);
  rig.armR.shoulder.rotation.set(0, 0, -0.09);
  rig.armR.elbow.rotation.set(-0.22, 0, 0);
  rig.legL.hip.rotation.set(0, 0, 0);
  rig.legL.knee.rotation.set(0, 0, 0);
  rig.legR.hip.rotation.set(0, 0, 0);
  rig.legR.knee.rotation.set(0, 0, 0);
  if (rig.bat) rig.bat.rotation.set(-0.2, 0, 0);
}

/**
 * 4D Real-time cricket animation curves:
 * walk_in -> sprint -> gather_leap -> bowl_action -> follow_through,
 * bat_idle -> bat_backlift -> bat_swing, emotions, fielding, umpire signals.
 */
export function animateCricketer(rig, state, t, extra = {}) {
  const breath = Math.sin(t * 2.5) * 0.013;
  const side = rig.isLeftHand ? -1 : 1;

  if (state === 'bat_idle') {
    const sway = Math.sin(t * 1.9) * 0.02;
    rig.pelvis.position.y = 0.90 + breath * 0.9;
    rig.pelvis.rotation.set(0.08, -0.35 * side, 0);
    rig.torso.rotation.set(0.32 + breath, -0.28 * side + sway, 0);
    rig.head.rotation.set(-0.22, 0.56 * side - sway, 0);

    rig.legL.hip.rotation.set(-0.32, 0, 0.14);
    rig.legL.knee.rotation.set(0.42, 0, 0);
    rig.legR.hip.rotation.set(-0.24, 0, -0.14);
    rig.legR.knee.rotation.set(0.34, 0, 0);

    const tap = Math.sin(t * 4.4) * 0.045;
    rig.armR.shoulder.rotation.set(-0.56 + tap, -0.35 * side, -0.18 * side);
    rig.armR.elbow.rotation.set(-0.76, 0, 0);
    rig.armL.shoulder.rotation.set(-0.68 + tap, 0.35 * side, 0.16 * side);
    rig.armL.elbow.rotation.set(-0.66, 0, 0);
    if (rig.bat) rig.bat.rotation.set(0.88, 0, 0.25 * side);
  } else if (state === 'bat_backlift') {
    const p = Math.min(1, extra.progress || 0);
    rig.pelvis.position.y = 0.88;
    rig.pelvis.rotation.set(0.1, -0.45 * side, 0);
    rig.torso.rotation.set(0.34, -0.58 * side * p, 0);
    rig.head.rotation.set(-0.22, 0.72 * side * p, 0);
    rig.legL.hip.rotation.set(-0.46 * p, 0, 0.16);
    rig.legL.knee.rotation.set(0.48, 0, 0);
    rig.legR.hip.rotation.set(-0.18, 0, -0.15);
    rig.legR.knee.rotation.set(0.28, 0, 0);
    rig.armR.shoulder.rotation.set(-1.38 * p - 0.3, -0.4 * side, -0.25 * side);
    rig.armR.elbow.rotation.set(-0.56, 0, 0);
    rig.armL.shoulder.rotation.set(-1.12 * p - 0.3, 0.36 * side, 0.15 * side);
    rig.armL.elbow.rotation.set(-0.52, 0, 0);
    if (rig.bat) rig.bat.rotation.set(1.3, 0, 0.18 * side);
  } else if (state === 'bat_swing') {
    const p = Math.min(1, extra.progress || 0);
    const shotType = extra.shotType || 'ground';
    const aim = extra.aimAngle || 0;
    const ease = 1 - Math.pow(1 - p, 3);
    const isLoft = shotType === 'loft';
    const isDefend = shotType === 'defend';

    rig.pelvis.position.y = isLoft ? 0.92 + ease * 0.08 : 0.85;
    rig.pelvis.rotation.set(0.12, (-0.35 + ease * 0.65) * side, 0);
    const torsoTwist = (-0.52 + ease * 1.48) * side + aim * 0.28;
    rig.torso.rotation.set(0.30 - (isLoft ? ease * 0.52 : 0.08), torsoTwist * 0.55, 0);
    rig.head.rotation.set(-0.14, -torsoTwist * 0.38, 0);

    rig.legL.hip.rotation.set(-0.62 * (extra.footwork === 'back' ? 0.3 : 1), 0, 0.16);
    rig.legL.knee.rotation.set(0.58, 0, 0);
    rig.legR.hip.rotation.set(0.28, 0, -0.14);
    rig.legR.knee.rotation.set(0.24, 0, 0);

    if (isDefend) {
      rig.armR.shoulder.rotation.set(-0.78, 0.05, -0.15 * side);
      rig.armR.elbow.rotation.set(-0.55, 0, 0);
      rig.armL.shoulder.rotation.set(-0.84, 0.12, 0.15 * side);
      rig.armL.elbow.rotation.set(-0.52, 0, 0);
      if (rig.bat) rig.bat.rotation.set(0.35, 0, 0.05);
    } else if (isLoft) {
      const swingX = 0.68 - ease * 3.18;
      rig.armR.shoulder.rotation.set(swingX, aim * 0.38, -0.26 * side);
      rig.armR.elbow.rotation.set(-0.24, 0, 0);
      rig.armL.shoulder.rotation.set(swingX + 0.12, aim * 0.32, 0.22 * side);
      rig.armL.elbow.rotation.set(-0.22, 0, 0);
      if (rig.bat) rig.bat.rotation.set(-0.48 + ease * 0.36, 0, 0);
    } else {
      const swingX = 0.45 - ease * 2.2;
      rig.armR.shoulder.rotation.set(swingX, aim * 0.42, -0.2 * side);
      rig.armR.elbow.rotation.set(-0.32, 0, 0);
      rig.armL.shoulder.rotation.set(swingX + 0.08, aim * 0.35, 0.18 * side);
      rig.armL.elbow.rotation.set(-0.28, 0, 0);
      if (rig.bat) rig.bat.rotation.set(-0.15, 0, aim * 0.22);
    }
  } else if (state === 'keeper_idle') {
    const bob = Math.sin(t * 3.8) * 0.022;
    rig.pelvis.position.y = 0.70 + bob;
    rig.torso.rotation.set(0.58, 0, 0);
    rig.head.rotation.set(-0.52, 0, 0);
    rig.legL.hip.rotation.set(-0.96, 0, 0.28);
    rig.legL.knee.rotation.set(1.3, 0, 0);
    rig.legR.hip.rotation.set(-0.96, 0, -0.28);
    rig.legR.knee.rotation.set(1.3, 0, 0);
    rig.armL.shoulder.rotation.set(-0.88, 0.18, 0.24);
    rig.armL.elbow.rotation.set(-0.55, 0, 0);
    rig.armR.shoulder.rotation.set(-0.88, -0.18, -0.24);
    rig.armR.elbow.rotation.set(-0.55, 0, 0);
  } else if (state === 'field_idle') {
    const bounce = Math.abs(Math.sin(t * 2.7)) * 0.02;
    rig.pelvis.position.y = 0.96 + bounce;
    rig.torso.rotation.set(0.26, Math.sin(t * 1.4) * 0.06, 0);
    rig.head.rotation.set(-0.20, 0, 0);
    rig.legL.hip.rotation.set(-0.20, 0, 0.13);
    rig.legL.knee.rotation.set(0.30, 0, 0);
    rig.legR.hip.rotation.set(-0.20, 0, -0.13);
    rig.legR.knee.rotation.set(0.30, 0, 0);
    rig.armL.shoulder.rotation.set(-0.40, 0, 0.2);
    rig.armL.elbow.rotation.set(-0.5, 0, 0);
    rig.armR.shoulder.rotation.set(-0.40, 0, -0.2);
    rig.armR.elbow.rotation.set(-0.5, 0, 0);
  } else if (state === 'bowl_walk') {
    // Realistic calm walk-in protecting the ball near the chest at start of run-up
    const stride = Math.sin(t * 5.2);
    rig.pelvis.position.y = 1.0 + Math.abs(Math.cos(t * 5.2)) * 0.03;
    rig.torso.rotation.set(0.12, stride * 0.08, 0);
    rig.head.rotation.set(-0.08, -stride * 0.04, 0);
    rig.legL.hip.rotation.set(stride * 0.42, 0, 0.04);
    rig.legL.knee.rotation.set(Math.max(0.06, -stride * 0.42 + 0.18), 0, 0);
    rig.legR.hip.rotation.set(-stride * 0.42, 0, -0.04);
    rig.legR.knee.rotation.set(Math.max(0.06, stride * 0.42 + 0.18), 0, 0);
    rig.armL.shoulder.rotation.set(-0.45 - stride * 0.15, 0.25, 0.12);
    rig.armL.elbow.rotation.set(-1.15, 0, 0);
    rig.armR.shoulder.rotation.set(-0.55 + stride * 0.15, -0.25, -0.12);
    rig.armR.elbow.rotation.set(-1.25, 0, 0);
  } else if (state === 'run') {
    const freq = extra.speed ? extra.speed * 1.48 : 11.2;
    const stride = Math.sin(t * freq);
    const bob = Math.abs(Math.cos(t * freq)) * 0.08;
    rig.pelvis.position.y = 0.98 + bob;
    rig.pelvis.rotation.set(0.16, stride * 0.14, 0);
    rig.torso.rotation.set(0.24, -stride * 0.2, 0);
    rig.head.rotation.set(-0.24, stride * 0.08, 0);

    rig.legL.hip.rotation.set(stride * 0.88, 0, 0.05);
    rig.legL.knee.rotation.set(Math.max(0.1, -stride * 1.0 + 0.38), 0, 0);
    rig.legR.hip.rotation.set(-stride * 0.88, 0, -0.05);
    rig.legR.knee.rotation.set(Math.max(0.1, stride * 1.0 + 0.38), 0, 0);

    rig.armL.shoulder.rotation.set(-stride * 0.92, 0, 0.14);
    rig.armL.elbow.rotation.set(-1.1, 0, 0);
    rig.armR.shoulder.rotation.set(stride * 0.92, 0, -0.14);
    rig.armR.elbow.rotation.set(-1.1, 0, 0);
    if (rig.bat) rig.bat.rotation.set(0.62, 0, 0.14);
  } else if (state === 'bowl_gather') {
    // Distinct airborne bound & side-on torso coil before release!
    const p = Math.min(1, extra.progress || 0);
    const leap = Math.sin(p * Math.PI);
    rig.pelvis.position.y = 1.03 + leap * 0.32;
    rig.pelvis.rotation.set(0.05, 0.72 * p, 0);
    rig.torso.rotation.set(-0.18 * p, 0.85 * p, 0);
    rig.head.rotation.set(0.12 * p, -0.78 * p, 0);
    // Front arm drives skyward!
    rig.armL.shoulder.rotation.set(-2.55 * p, 0, 0.28);
    rig.armL.elbow.rotation.set(-0.25, 0, 0);
    // Bowling arm cocks back smoothly
    rig.armR.shoulder.rotation.set(0.85 * p, 0, -0.22);
    rig.armR.elbow.rotation.set(-0.55 * p, 0, 0);
    rig.legL.hip.rotation.set(-0.95 * p, 0, 0.1);
    rig.legL.knee.rotation.set(1.05 * p, 0, 0);
    rig.legR.hip.rotation.set(0.35 * p, 0, -0.1);
    rig.legR.knee.rotation.set(0.65 * p, 0, 0);
  } else if (state === 'bowl_action') {
    // Explosive full 360° bowling windmill & braced front knee release!
    const p = Math.min(1, extra.progress || 0);
    const isSpin = Boolean(extra.isSpin);
    rig.pelvis.position.y = 1.00 - p * 0.05;
    rig.pelvis.rotation.set(0.08, (1 - p * 2.0) * 0.52, 0);
    rig.torso.rotation.set(0.18 + p * 0.38, (1 - p * 2.3) * 0.65, 0);
    rig.head.rotation.set(-0.16, -(1 - p * 2.3) * 0.45, 0);

    rig.armR.shoulder.rotation.set(isSpin ? -1.4 - p * 2.7 : 0.9 - p * Math.PI * 2.08, 0, -0.2);
    rig.armR.elbow.rotation.set(isSpin ? -0.45 : -0.04, 0, 0);
    rig.armL.shoulder.rotation.set(-2.55 + p * 3.1, 0, 0.2);
    rig.armL.elbow.rotation.set(-0.62 * p, 0, 0);

    // Front leg braces firm at delivery!
    rig.legL.hip.rotation.set(-0.78 * (1 - p * 0.2), 0, 0.1);
    rig.legL.knee.rotation.set(0.18 + 0.12 * p, 0, 0);
    rig.legR.hip.rotation.set(0.68 * p, 0, -0.08);
    rig.legR.knee.rotation.set(0.45, 0, 0);
  } else if (state === 'dive') {
    rig.pelvis.position.y = 0.44;
    rig.pelvis.rotation.set(0, 0, Math.PI * 0.42 * (extra.dir || 1));
    rig.torso.rotation.set(-0.1, 0, 0);
    rig.armL.shoulder.rotation.set(-2.55, 0, 0.2);
    rig.armR.shoulder.rotation.set(-2.75, 0, -0.2);
    rig.legL.hip.rotation.set(0.2, 0, 0.1);
    rig.legR.hip.rotation.set(0.45, 0, -0.1);
  } else if (state === 'celebrate') {
    const hop = Math.abs(Math.sin(t * 7.8)) * 0.25;
    rig.pelvis.position.y = 1.03 + hop;
    rig.torso.rotation.set(-0.14, Math.sin(t * 4.2) * 0.24, 0);
    rig.armL.shoulder.rotation.set(-2.9 + Math.sin(t * 9.5) * 0.22, 0, 0.36);
    rig.armR.shoulder.rotation.set(-2.9 - Math.sin(t * 9.5) * 0.22, 0, -0.36);
    rig.armL.elbow.rotation.set(-0.2, 0, 0);
    rig.armR.elbow.rotation.set(-0.2, 0, 0);
    rig.legL.hip.rotation.set(-hop * 0.9, 0, 0.12);
    rig.legR.hip.rotation.set(hop * 0.4, 0, -0.12);
  } else if (state === 'bat_raise') {
    rig.pelvis.position.y = 1.03 + breath;
    rig.torso.rotation.set(-0.08, Math.sin(t * 2.2) * 0.18, 0);
    rig.head.rotation.set(-0.16, Math.sin(t * 2.2) * 0.25, 0);
    rig.armR.shoulder.rotation.set(-2.68 + Math.sin(t * 4) * 0.12, 0, -0.26);
    rig.armR.elbow.rotation.set(-0.2, 0, 0);
    rig.armL.shoulder.rotation.set(-0.25, 0, 0.34);
    rig.armL.elbow.rotation.set(-0.62, 0, 0);
    if (rig.bat) rig.bat.rotation.set(-0.2, 0, 0);
  } else if (state === 'disappointed') {
    rig.pelvis.position.y = 0.96 + breath * 0.4;
    rig.torso.rotation.set(0.36, Math.sin(t * 1.5) * 0.08, 0);
    rig.head.rotation.set(0.46, Math.sin(t * 3.0) * 0.16, 0);
    rig.armL.shoulder.rotation.set(-0.2, 0, 0.45);
    rig.armL.elbow.rotation.set(-1.1, 0, 0);
    rig.armR.shoulder.rotation.set(-0.2, 0, -0.45);
    rig.armR.elbow.rotation.set(-1.1, 0, 0);
    if (rig.bat) rig.bat.rotation.set(0.4, 0, 0.2);
  } else if (state === 'umpire_signal') {
    const sig = extra.signal || 'idle';
    resetPose(rig);
    if (sig === 'OUT') {
      rig.armR.shoulder.rotation.set(-2.95, 0, -0.12);
      rig.armR.elbow.rotation.set(-0.1, 0, 0);
    } else if (sig === 'SIX') {
      rig.armL.shoulder.rotation.set(-3.0, 0, 0.14);
      rig.armR.shoulder.rotation.set(-3.0, 0, -0.14);
    } else if (sig === 'FOUR') {
      const wave = Math.sin(t * 8.5) * 0.35;
      rig.armR.shoulder.rotation.set(-1.35 + wave, 0.4 + wave * 0.5, -1.25);
    } else if (sig === 'WIDE') {
      rig.armL.shoulder.rotation.set(0, 0, 1.52);
      rig.armR.shoulder.rotation.set(0, 0, -1.52);
    } else if (sig === 'NOBALL') {
      rig.armR.shoulder.rotation.set(0, 0, -1.52);
    } else {
      rig.pelvis.position.y = 1.03 + breath * 0.4;
      rig.armL.shoulder.rotation.set(-0.32, 0, 0.16);
      rig.armR.shoulder.rotation.set(-0.32, 0, -0.16);
    }
  } else {
    rig.pelvis.position.y = 1.03 + breath * 0.5;
    rig.torso.rotation.set(0.04, 0, 0);
    rig.armL.shoulder.rotation.set(0, 0, 0.1 + breath * 0.6);
    rig.armR.shoulder.rotation.set(0, 0, -0.1 - breath * 0.6);
  }
}
