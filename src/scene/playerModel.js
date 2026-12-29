import * as THREE from 'three';

let sharedBatTexture = null;
export function setSharedBatTexture(tex) {
  sharedBatTexture = tex;
}

/**
 * Procedural athletic jersey front & back canvas textures with collar trim,
 * fabric weave shading, side contour gradients, and crisp squad number.
 */
function makeJerseyTexture(primaryHex, secondaryHex, accentHex, numberStr = '', isFront = false, teamCode = '') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Vertical athletic jersey gradient for realistic torso volume
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  const base = new THREE.Color(primaryHex);
  const dark = base.clone().multiplyScalar(0.68);
  const light = base.clone().lerp(new THREE.Color(0xffffff), 0.12);
  g.addColorStop(0, `#${light.getHexString()}`);
  g.addColorStop(0.55, `#${base.getHexString()}`);
  g.addColorStop(1, `#${dark.getHexString()}`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Diagonal athletic shoulder sash / accent stripes
  ctx.fillStyle = secondaryHex;
  ctx.globalAlpha = 0.88;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(52, 0);
  ctx.lineTo(24, 256);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(204, 0);
  ctx.lineTo(232, 256);
  ctx.lineTo(256, 256);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Subtle fabric micro-weave lines
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 0; y < 256; y += 4) ctx.fillRect(0, y, 256, 1);

  if (isFront) {
    // V-neck collar trim
    ctx.strokeStyle = secondaryHex;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(86, 0);
    ctx.lineTo(128, 42);
    ctx.lineTo(170, 0);
    ctx.stroke();

    // Chest country/club wordmark
    ctx.fillStyle = accentHex;
    ctx.font = '900 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(teamCode || 'PRO', 128, 108);

    // Subtle crest badge on left chest
    ctx.fillStyle = secondaryHex;
    ctx.beginPath();
    ctx.arc(166, 62, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (numberStr) {
    // Big bold squad back number + thin nameplate bar
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(68, 46, 120, 10);
    ctx.fillStyle = accentHex;
    ctx.font = '900 104px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 6;
    ctx.strokeText(numberStr, 128, 134);
    ctx.fillText(numberStr, 128, 134);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Create a sculpted anatomical Lathe torso/limb segment so athletes have smooth
 * muscular round volume instead of flat boxes.
 */
function makeTorsoGeometry() {
  const pts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.145, 0.03),  // waist
    new THREE.Vector2(0.155, 0.14),  // lower core
    new THREE.Vector2(0.185, 0.30),  // ribcage widening
    new THREE.Vector2(0.215, 0.44),  // athletic broad chest/lats
    new THREE.Vector2(0.195, 0.51),  // trapezius slope
    new THREE.Vector2(0.085, 0.55),  // neck base
    new THREE.Vector2(0.01, 0.555),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.scale(1.06, 1.0, 0.68); // Broad shoulder-to-shoulder, sleek front-to-back
  geo.computeVertexNormals();
  return geo;
}

let cachedTorsoGeo = null;
function getTorsoGeo() {
  if (!cachedTorsoGeo) cachedTorsoGeo = makeTorsoGeometry();
  return cachedTorsoGeo;
}

/**
 * Create sculpted ribbed batting pad geometry (curved wrap around shin + knee roll).
 */
function makeSculptedPad(padMat, whiteMat, strapMat) {
  const pad = new THREE.Group();
  // Main curved shin shield (half-cylinder front wrap!)
  const shell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.086, 0.072, 0.43, 14, 1, false, -Math.PI * 0.48, Math.PI * 0.96),
    padMat
  );
  shell.position.set(0, -0.20, 0.012);
  shell.castShadow = true;
  pad.add(shell);

  // Vertical cane rolls (signature pro cricket pad ribs)
  for (let i = -3; i <= 3; i++) {
    const ang = i * 0.21;
    const rib = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.012, 0.36, 4, 8),
      i === 0 ? whiteMat : padMat
    );
    rib.position.set(Math.sin(ang) * 0.082, -0.20, Math.cos(ang) * 0.082 + 0.008);
    pad.add(rib);
  }

  // Sculpted 3-tier knee roll guard
  for (let k = 0; k < 2; k++) {
    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.086, 0.052, 14, 1, false, -Math.PI * 0.5, Math.PI),
      whiteMat
    );
    roll.position.set(0, 0.03 + k * 0.05, 0.016);
    roll.castShadow = true;
    pad.add(roll);
  }

  // Top curved thigh flap
  const flap = new THREE.Mesh(
    new THREE.SphereGeometry(0.082, 12, 8, 0, Math.PI, 0, Math.PI * 0.6),
    padMat
  );
  flap.rotation.y = -Math.PI / 2;
  flap.position.set(0, 0.08, 0.02);
  pad.add(flap);

  // Back velcro straps wrapping calf
  for (const sy of [-0.08, -0.28]) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.009, 6, 16), strapMat);
    strap.rotation.x = Math.PI / 2;
    strap.position.set(0, sy, 0);
    pad.add(strap);
  }

  return pad;
}

/**
 * Create a realistic sculpted 3D/4D cricketer with anatomical proportions,
 * PBR lacquered helmet + steel cage grille, sculpted face features, athletic pads,
 * gloves, tapered English willow bat, cleats, and dynamic squad decals.
 */
export function createCricketer({
  role = 'fielder', // 'batsman' | 'bowler' | 'keeper' | 'fielder' | 'umpire'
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

  // Upgraded PBR materials (realistic specular sheen on helmets/shoes/leather vs matte jersey!)
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.56, metalness: 0.03 });
  const jerseyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(primaryHex).getHex(),
    roughness: 0.78,
    metalness: 0.04,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(secondaryHex).getHex(),
    roughness: 0.55,
    metalness: 0.1,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsCol, roughness: 0.80, metalness: 0.04 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.36, metalness: 0.08 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.30, metalness: 0.14 });
  const padMat = new THREE.MeshStandardMaterial({
    color: role === 'keeper' ? 0xf1f5f9 : padCol,
    roughness: 0.44,
    metalness: 0.08,
  });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: helmetCol,
    roughness: 0.18,
    metalness: 0.25,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.9 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1a130e, roughness: 0.88 });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });

  // Grounded contact shadow ellipse under athlete
  const blobShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.48, 22),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false })
  );
  blobShadow.rotation.x = -Math.PI / 2;
  blobShadow.position.y = 0.018;
  root.add(blobShadow);

  // ===== PELVIS (sculpted athletic hips + trousers taper) =====
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.98, 0);
  root.add(pelvis);

  const hipMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.12, 8, 16), pantsMat);
  hipMesh.rotation.z = Math.PI / 2;
  hipMesh.scale.set(0.85, 1.0, 0.72);
  hipMesh.castShadow = true;
  pelvis.add(hipMesh);

  // Athletic waist belt
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.022, 8, 20), trimMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.12, 0.76, 1);
  belt.position.y = 0.065;
  pelvis.add(belt);

  // ===== TORSO (sculpted anatomical Lathe + jersey decals) =====
  const torso = new THREE.Group();
  torso.position.set(0, 0.06, 0);
  pelvis.add(torso);

  const torsoMesh = new THREE.Mesh(getTorsoGeo(), jerseyMat);
  torsoMesh.castShadow = true;
  torso.add(torsoMesh);

  // Curved front chest decal (team name & V-neck trim)
  const frontTex = makeJerseyTexture(primaryHex, secondaryHex, accentHex, '', true, isUmpire ? 'UMP' : team.code);
  const frontPanel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.195, 0.165, 0.38, 16, 1, true, -0.82, 1.64),
    new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.76, side: THREE.FrontSide })
  );
  frontPanel.position.set(0, 0.28, 0.015);
  frontPanel.scale.set(1.03, 1.0, 0.74);
  torso.add(frontPanel);

  // Curved back decal (bold authentic squad jersey number!)
  const backTex = makeJerseyTexture(primaryHex, secondaryHex, accentHex, isUmpire ? '' : String(number), false, '');
  const backPanel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.195, 0.165, 0.38, 16, 1, true, Math.PI - 0.85, 1.7),
    new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.76, side: THREE.FrontSide })
  );
  backPanel.position.set(0, 0.28, -0.015);
  backPanel.scale.set(1.03, 1.0, 0.74);
  torso.add(backPanel);

  // Sculpted shoulder collar rim
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.02, 8, 18), trimMat);
  collar.rotation.x = Math.PI / 2 + 0.12;
  collar.position.set(0, 0.525, 0.008);
  torso.add(collar);

  // Subtle side umpire radio wire / badge
  if (isUmpire) {
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.035, 0.015), trimMat);
    badge.position.set(0.09, 0.37, 0.135);
    torso.add(badge);
  }

  // ===== NECK & SCULPTED HEAD =====
  const neck = new THREE.Group();
  neck.position.set(0, 0.54, 0.01);
  torso.add(neck);

  const neckCyl = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.075, 6, 12), skinMat);
  neckCyl.position.y = 0.04;
  neck.add(neckCyl);

  const head = new THREE.Group();
  head.position.set(0, 0.16, 0.012);
  neck.add(head);

  // Cranium with athletic jawline taper
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.118, 22, 18), skinMat);
  cranium.scale.set(0.92, 1.08, 1.0);
  cranium.castShadow = true;
  head.add(cranium);

  // Sculpted jaw / chin
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 12), skinMat);
  jaw.scale.set(0.86, 0.92, 0.92);
  jaw.position.set(0, -0.048, 0.026);
  head.add(jaw);

  // Sculpted nose bridge
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.048, 8), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, -0.004, 0.112);
  head.add(nose);

  // Ears
  for (const ex of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), skinMat);
    ear.scale.set(0.55, 1.15, 0.72);
    ear.position.set(ex * 0.106, -0.002, -0.008);
    head.add(ear);
  }

  // Eyebrows & eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), eyeMat);
    eye.position.set(sx * 0.038, 0.018, 0.102);
    head.add(eye);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.008, 0.012), hairMat);
    brow.position.set(sx * 0.038, 0.036, 0.105);
    brow.rotation.z = sx * -0.1;
    head.add(brow);
  }

  // Hair cap / athletic beard trim
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hair.position.set(0, 0.016, -0.012);
  head.add(hair);

  // Headgear per role
  if (role === 'batsman' || role === 'keeper') {
    // Lacquered glossy pro cricket helmet + ear flaps + curved visor + steel cage grille!
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.136, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.63),
      helmetMat
    );
    dome.position.set(0, 0.024, -0.005);
    dome.castShadow = true;
    head.add(dome);

    // Side protective ear guards
    for (const sx of [-1, 1]) {
      const earGuard = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 0.1), helmetMat);
      earGuard.position.set(sx * 0.118, -0.038, 0.01);
      head.add(earGuard);
    }

    // Rear neck stemguard
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.075, 0.03), helmetMat);
    stem.position.set(0, -0.075, -0.11);
    head.add(stem);

    // Curved peak visor
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.142, 0.148, 0.02, 18, 1, false, -0.82, 1.64),
      helmetMat
    );
    visor.position.set(0, 0.056, 0.032);
    visor.rotation.x = 0.22;
    head.add(visor);

    // Realistic curved titanium face grille cage
    for (const gy of [0.005, -0.03, -0.064]) {
      const hBar = new THREE.Mesh(
        new THREE.TorusGeometry(0.132, 0.0055, 6, 18, Math.PI * 0.72),
        metalMat
      );
      hBar.rotation.x = Math.PI / 2;
      hBar.rotation.z = Math.PI * 0.14;
      hBar.position.set(0, gy, 0.026);
      head.add(hBar);
    }
    for (const gx of [-0.065, -0.022, 0.022, 0.065]) {
      const vBar = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.095, 6), metalMat);
      vBar.position.set(gx, -0.028, 0.145);
      head.add(vBar);
    }
  } else if (isUmpire) {
    // Classic wide-brim international umpire sun hat
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.255, 0.022, 24), whiteMat);
    brim.position.y = 0.068;
    brim.castShadow = true;
    head.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.13, 0.095, 20), whiteMat);
    crown.position.y = 0.12;
    head.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.131, 0.131, 0.022, 20), strapMat);
    band.position.y = 0.088;
    head.add(band);
    // Umpire sport sunglasses
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 0.03), new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.1, metalness: 0.8 }));
    shades.position.set(0, 0.018, 0.108);
    head.add(shades);
  } else {
    // Sculpted fitted cricket cap
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.127, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      helmetMat
    );
    capDome.position.set(0, 0.026, 0);
    capDome.castShadow = true;
    head.add(capDome);
    const capBill = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.132, 0.016, 16, 1, false, -0.78, 1.56),
      trimMat
    );
    capBill.position.set(0, 0.048, 0.045);
    capBill.rotation.x = 0.16;
    head.add(capBill);
  }

  // ===== SCULPTED ARMS (deltoid shoulder cap + muscular capsule segments) =====
  function makeArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.235, 0.445, 0);
    torso.add(shoulder);

    // Rounded athletic deltoid cap / short jersey sleeve
    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 12), jerseyMat);
    delt.scale.set(0.95, 1.0, 0.92);
    delt.castShadow = true;
    shoulder.add(delt);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.16, 14), jerseyMat);
    sleeve.position.y = -0.085;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    // Sleeve cuff accent band
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.061, 0.008, 6, 14), trimMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.16;
    shoulder.add(cuff);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.049, 0.13, 6, 12), skinMat);
    upperArm.position.y = -0.22;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.29, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), skinMat);
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.19, 6, 12), skinMat);
    forearm.position.y = -0.135;
    forearm.castShadow = true;
    elbow.add(forearm);

    // Padded batting/keeper gloves or realistic hand
    const isGloved = role === 'batsman' || role === 'keeper';
    let hand;
    if (isGloved) {
      hand = new THREE.Group();
      const palm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.046, 0.065, 6, 12),
        role === 'keeper' ? trimMat : whiteMat
      );
      palm.scale.set(1.08, 1.0, 0.85);
      hand.add(palm);
      const wristBand = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.048, 0.04, 12), trimMat);
      wristBand.position.y = 0.05;
      hand.add(wristBand);
      hand.position.y = -0.285;
    } else {
      hand = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.045, 6, 10), skinMat);
      hand.scale.set(0.95, 1.0, 0.65);
      hand.position.y = -0.275;
    }
    elbow.add(hand);

    return { shoulder, elbow, hand };
  }

  const armL = makeArm(-1);
  const armR = makeArm(1);

  // ===== SCULPTED LEGS (muscular capsule thigh + calf + curved batting pads + cleats) =====
  function makeLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.105, -0.05, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.31, 8, 14), pantsMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.44, 0);
    hip.add(knee);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), pantsMat);
    knee.add(kneeJoint);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.30, 8, 14), pantsMat);
    shin.position.y = -0.21;
    shin.castShadow = true;
    knee.add(shin);

    // Sculpted pro batting / keeping pads!
    if (role === 'batsman' || role === 'keeper') {
      const pad = makeSculptedPad(padMat, whiteMat, strapMat);
      knee.add(pad);
    }

    // Athletic curved cricket cleat shoe with colored sole trim
    const footGroup = new THREE.Group();
    footGroup.position.set(0, -0.435, 0.042);
    const shoeUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.14, 6, 12), shoeMat);
    shoeUpper.rotation.x = Math.PI / 2;
    shoeUpper.scale.set(1.05, 1.0, 0.78);
    shoeUpper.castShadow = true;
    footGroup.add(shoeUpper);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.022, 0.215), trimMat);
    sole.position.set(0, -0.032, 0.0);
    footGroup.add(sole);
    knee.add(footGroup);

    return { hip, knee, foot: footGroup };
  }

  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // ===== SCULPTED ENGLISH WILLOW BAT =====
  let bat = null;
  if (role === 'batsman') {
    bat = new THREE.Group();
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.019, 0.30, 12),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.92 })
    );
    handle.position.y = -0.08;
    bat.add(handle);

    const gripRing = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.004, 6, 12), trimMat);
    gripRing.rotation.x = Math.PI / 2;
    gripRing.position.y = -0.21;
    bat.add(gripRing);

    const bladeMat = sharedBatTexture
      ? new THREE.MeshStandardMaterial({ map: sharedBatTexture, roughness: 0.45, metalness: 0.05 })
      : new THREE.MeshStandardMaterial({ color: 0xe7cf9d, roughness: 0.48 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.56, 0.042), bladeMat);
    blade.position.y = -0.50;
    blade.castShadow = true;
    bat.add(blade);

    // Tapered willow spine ridge on back
    const spine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.034, 0.52, 8),
      new THREE.MeshStandardMaterial({ color: 0xdcc088, roughness: 0.48 })
    );
    spine.position.set(0, -0.49, -0.02);
    spine.scale.set(1.2, 1, 0.72);
    bat.add(spine);

    // Rounded bat toe guard
    const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.042, 12), strapMat);
    toe.rotation.x = Math.PI / 2;
    toe.scale.set(1.0, 1.0, 0.32);
    toe.position.set(0, -0.785, 0);
    bat.add(toe);

    const dominantHand = isLeftHand ? armL.elbow : armR.elbow;
    bat.position.set(0, -0.275, 0.032);
    dominantHand.add(bat);
  }

  // White leather cricket ball held in bowler's hand pre-release
  let heldBall = null;
  if (role === 'bowler') {
    heldBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.06 })
    );
    heldBall.position.set(0, -0.29, 0.025);
    armR.elbow.add(heldBall);
  }

  const rig = {
    root,
    pelvis,
    torso,
    neck,
    head,
    armL,
    armR,
    legL,
    legR,
    bat,
    heldBall,
    role,
    isLeftHand,
  };

  resetPose(rig);
  return rig;
}

export function resetPose(rig) {
  rig.pelvis.position.set(0, 0.98, 0);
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
 * 4D Real-time athletic skeletal animation system with realistic weight transfer,
 * hip-shoulder separation, breathing, sprint lean, bowling leap, and emotions.
 */
export function animateCricketer(rig, state, t, extra = {}) {
  const breath = Math.sin(t * 2.5) * 0.014;
  const side = rig.isLeftHand ? -1 : 1;

  if (state === 'bat_idle') {
    const sway = Math.sin(t * 1.9) * 0.02;
    rig.pelvis.position.y = 0.86 + breath * 0.9;
    rig.pelvis.rotation.set(0.08, -0.35 * side, 0);
    rig.torso.rotation.set(0.32 + breath, -0.28 * side + sway, 0);
    rig.head.rotation.set(-0.22, 0.56 * side - sway, 0);

    rig.legL.hip.rotation.set(-0.32, 0, 0.14);
    rig.legL.knee.rotation.set(0.42, 0, 0);
    rig.legR.hip.rotation.set(-0.24, 0, -0.14);
    rig.legR.knee.rotation.set(0.34, 0, 0);

    const tap = Math.sin(t * 5.0) * 0.05;
    rig.armR.shoulder.rotation.set(-0.56 + tap, -0.35 * side, -0.18 * side);
    rig.armR.elbow.rotation.set(-0.76, 0, 0);
    rig.armL.shoulder.rotation.set(-0.68 + tap, 0.35 * side, 0.16 * side);
    rig.armL.elbow.rotation.set(-0.66, 0, 0);
    if (rig.bat) rig.bat.rotation.set(0.88, 0, 0.25 * side);
  } else if (state === 'bat_backlift') {
    const p = Math.min(1, extra.progress || 0);
    rig.pelvis.position.y = 0.84;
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

    rig.pelvis.position.y = isLoft ? 0.88 + ease * 0.08 : 0.81;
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
    rig.pelvis.position.y = 0.66 + bob;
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
    const bounce = Math.abs(Math.sin(t * 2.7)) * 0.022;
    rig.pelvis.position.y = 0.90 + bounce;
    rig.torso.rotation.set(0.28, Math.sin(t * 1.4) * 0.06, 0);
    rig.head.rotation.set(-0.22, 0, 0);
    rig.legL.hip.rotation.set(-0.22, 0, 0.14);
    rig.legL.knee.rotation.set(0.32, 0, 0);
    rig.legR.hip.rotation.set(-0.22, 0, -0.14);
    rig.legR.knee.rotation.set(0.32, 0, 0);
    rig.armL.shoulder.rotation.set(-0.42, 0, 0.22);
    rig.armL.elbow.rotation.set(-0.52, 0, 0);
    rig.armR.shoulder.rotation.set(-0.42, 0, -0.22);
    rig.armR.elbow.rotation.set(-0.52, 0, 0);
  } else if (state === 'run') {
    const freq = extra.speed ? extra.speed * 1.48 : 11.8;
    const stride = Math.sin(t * freq);
    const bob = Math.abs(Math.cos(t * freq)) * 0.085;
    rig.pelvis.position.y = 0.92 + bob;
    rig.pelvis.rotation.set(0.18, stride * 0.14, 0);
    rig.torso.rotation.set(0.26, -stride * 0.22, 0);
    rig.head.rotation.set(-0.28, stride * 0.08, 0);

    rig.legL.hip.rotation.set(stride * 0.92, 0, 0.05);
    rig.legL.knee.rotation.set(Math.max(0.12, -stride * 1.05 + 0.42), 0, 0);
    rig.legR.hip.rotation.set(-stride * 0.92, 0, -0.05);
    rig.legR.knee.rotation.set(Math.max(0.12, stride * 1.05 + 0.42), 0, 0);

    rig.armL.shoulder.rotation.set(-stride * 0.95, 0, 0.14);
    rig.armL.elbow.rotation.set(-1.12, 0, 0);
    rig.armR.shoulder.rotation.set(stride * 0.95, 0, -0.14);
    rig.armR.elbow.rotation.set(-1.12, 0, 0);
    if (rig.bat) rig.bat.rotation.set(0.62, 0, 0.14);
  } else if (state === 'bowl_action') {
    const p = Math.min(1, extra.progress || 0);
    const isSpin = Boolean(extra.isSpin);
    const coil = Math.sin(p * Math.PI);
    rig.pelvis.position.y = 0.96 + (isSpin ? coil * 0.05 : coil * 0.18);
    rig.pelvis.rotation.set(0.08, (1 - p * 2.0) * 0.45, 0);
    rig.torso.rotation.set(0.2 + p * 0.36, (1 - p * 2.4) * 0.62, 0);
    rig.head.rotation.set(-0.18, -(1 - p * 2.4) * 0.42, 0);

    rig.armR.shoulder.rotation.set(isSpin ? -1.4 - p * 2.7 : 0.85 - p * Math.PI * 2.08, 0, -0.22);
    rig.armR.elbow.rotation.set(isSpin ? -0.42 : -0.06, 0, 0);
    rig.armL.shoulder.rotation.set(-2.3 + p * 2.9, 0, 0.22);
    rig.armL.elbow.rotation.set(-0.58 * p, 0, 0);

    rig.legL.hip.rotation.set(-1.05 * Math.sin(p * Math.PI * 0.85), 0, 0.1);
    rig.legL.knee.rotation.set(0.32 + 0.55 * (1 - p), 0, 0);
    rig.legR.hip.rotation.set(0.62 * p, 0, -0.08);
    rig.legR.knee.rotation.set(0.36, 0, 0);
  } else if (state === 'dive') {
    rig.pelvis.position.y = 0.42;
    rig.pelvis.rotation.set(0, 0, Math.PI * 0.42 * (extra.dir || 1));
    rig.torso.rotation.set(-0.1, 0, 0);
    rig.armL.shoulder.rotation.set(-2.55, 0, 0.2);
    rig.armR.shoulder.rotation.set(-2.75, 0, -0.2);
    rig.legL.hip.rotation.set(0.2, 0, 0.1);
    rig.legR.hip.rotation.set(0.45, 0, -0.1);
  } else if (state === 'celebrate') {
    const hop = Math.abs(Math.sin(t * 7.8)) * 0.25;
    rig.pelvis.position.y = 0.98 + hop;
    rig.torso.rotation.set(-0.14, Math.sin(t * 4.2) * 0.24, 0);
    rig.armL.shoulder.rotation.set(-2.9 + Math.sin(t * 9.5) * 0.22, 0, 0.36);
    rig.armR.shoulder.rotation.set(-2.9 - Math.sin(t * 9.5) * 0.22, 0, -0.36);
    rig.armL.elbow.rotation.set(-0.2, 0, 0);
    rig.armR.elbow.rotation.set(-0.2, 0, 0);
    rig.legL.hip.rotation.set(-hop * 0.9, 0, 0.12);
    rig.legR.hip.rotation.set(hop * 0.4, 0, -0.12);
  } else if (state === 'bat_raise') {
    rig.pelvis.position.y = 0.98 + breath;
    rig.torso.rotation.set(-0.08, Math.sin(t * 2.2) * 0.18, 0);
    rig.head.rotation.set(-0.16, Math.sin(t * 2.2) * 0.25, 0);
    rig.armR.shoulder.rotation.set(-2.68 + Math.sin(t * 4) * 0.12, 0, -0.26);
    rig.armR.elbow.rotation.set(-0.2, 0, 0);
    rig.armL.shoulder.rotation.set(-0.25, 0, 0.34);
    rig.armL.elbow.rotation.set(-0.62, 0, 0);
    if (rig.bat) rig.bat.rotation.set(-0.2, 0, 0);
  } else if (state === 'disappointed') {
    rig.pelvis.position.y = 0.92 + breath * 0.4;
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
      rig.pelvis.position.y = 0.98 + breath * 0.4;
      rig.armL.shoulder.rotation.set(-0.32, 0, 0.16);
      rig.armR.shoulder.rotation.set(-0.32, 0, -0.16);
    }
  } else {
    rig.pelvis.position.y = 0.98 + breath * 0.5;
    rig.torso.rotation.set(0.04, 0, 0);
    rig.armL.shoulder.rotation.set(0, 0, 0.1 + breath * 0.6);
    rig.armR.shoulder.rotation.set(0, 0, -0.1 - breath * 0.6);
  }
}
