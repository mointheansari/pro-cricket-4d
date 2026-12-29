import * as THREE from 'three';

/**
 * Shared willow bat texture injected from stadium/engine setup.
 */
let sharedBatTexture = null;
export function setSharedBatTexture(tex) {
  sharedBatTexture = tex;
}

function makeJerseyBackNumberTexture(numStr, primaryHex, accentHex) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numStr, 64, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Create a richly articulated 3D/4D cricketer with hierarchical skeletal joints,
 * helmet + visor + grille (or cap/hat), ribbed pads, gloves, bat, shoes, and jersey detail.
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
  const primaryCol = isUmpire ? 0xe5e7eb : new THREE.Color(team.primary).getHex();
  const secondaryCol = isUmpire ? 0x1e293b : new THREE.Color(team.secondary).getHex();
  const pantsCol = isUmpire ? 0x111827 : new THREE.Color(team.pants).getHex();
  const helmetCol = new THREE.Color(team.helmet || team.primary).getHex();
  const padCol = new THREE.Color(team.pad || '#f1f5f9').getHex();

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.58, metalness: 0.04 });
  const jerseyMat = new THREE.MeshStandardMaterial({ color: primaryCol, roughness: 0.72, metalness: 0.05 });
  const trimMat = new THREE.MeshStandardMaterial({ color: secondaryCol, roughness: 0.58, metalness: 0.08 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsCol, roughness: 0.78, metalness: 0.04 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42, metalness: 0.08 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38, metalness: 0.1 });
  const padMat = new THREE.MeshStandardMaterial({ color: role === 'keeper' ? 0xf8fafc : padCol, roughness: 0.48, metalness: 0.1 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: helmetCol, roughness: 0.25, metalness: 0.22 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.75 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c140e, roughness: 0.88 });

  // Ground contact shadow disc for extra grounded 3D readability
  const shadowGeo = new THREE.CircleGeometry(0.42, 16);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false });
  const blobShadow = new THREE.Mesh(shadowGeo, shadowMat);
  blobShadow.rotation.x = -Math.PI / 2;
  blobShadow.position.y = 0.015;
  root.add(blobShadow);

  // Pelvis (root of articulated skeleton)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.96, 0);
  root.add(pelvis);

  const hipMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.21), pantsMat);
  hipMesh.castShadow = true;
  pelvis.add(hipMesh);

  // Belt trim
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.045, 0.22), trimMat);
  belt.position.y = 0.06;
  pelvis.add(belt);

  // Torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.08, 0);
  pelvis.add(torso);

  const chestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.22), jerseyMat);
  chestMesh.position.y = 0.26;
  chestMesh.castShadow = true;
  torso.add(chestMesh);

  // Side jersey stripes (athletic fit silhouette)
  for (const sx of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.44, 0.226), trimMat);
    stripe.position.set(sx * 0.175, 0.25, 0);
    torso.add(stripe);
  }
  // Collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.135, 0.075, 12), trimMat);
  collar.position.set(0, 0.515, 0.01);
  torso.add(collar);

  // Jersey back number decal
  if (!isUmpire) {
    const numTex = makeJerseyBackNumberTexture(String(number), team.primary, team.accent || '#ffffff');
    const numPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.24),
      new THREE.MeshStandardMaterial({ map: numTex, roughness: 0.7 })
    );
    numPlane.position.set(0, 0.28, -0.113);
    numPlane.rotation.y = Math.PI;
    torso.add(numPlane);
  }

  // Neck + Head
  const neck = new THREE.Group();
  neck.position.set(0, 0.53, 0.01);
  torso.add(neck);

  const neckCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.11, 10), skinMat);
  neckCyl.position.y = 0.04;
  neck.add(neckCyl);

  const head = new THREE.Group();
  head.position.set(0, 0.15, 0.01);
  neck.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 14), skinMat);
  cranium.scale.set(0.95, 1.08, 1.0);
  cranium.castShadow = true;
  head.add(cranium);

  // Hair / Beard hint
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat
  );
  hair.position.set(0, 0.015, -0.01);
  head.add(hair);

  // Eyes (subtle front readability)
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), eyeMat);
    eye.position.set(sx * 0.04, 0.015, 0.105);
    head.add(eye);
  }

  if (role === 'batsman' || role === 'keeper') {
    // Full cricket helmet with peak visor & metallic face grille!
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.132, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
      helmetMat
    );
    dome.position.set(0, 0.02, -0.005);
    dome.castShadow = true;
    head.add(dome);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.022, 0.12), helmetMat);
    visor.position.set(0, 0.06, 0.105);
    visor.rotation.x = 0.18;
    head.add(visor);

    // Protective steel face grille bars
    const gTop = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.014, 0.014), metalMat);
    gTop.position.set(0, 0.0, 0.145);
    head.add(gTop);
    const gBot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 0.014), metalMat);
    gBot.position.set(0, -0.06, 0.138);
    head.add(gBot);
    for (const gx of [-0.075, -0.025, 0.025, 0.075]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.09, 0.012), metalMat);
      bar.position.set(gx, -0.025, 0.142);
      head.add(bar);
    }
    // Chin guard
    const chin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.04), helmetMat);
    chin.position.set(0, -0.095, 0.095);
    head.add(chin);
  } else if (isUmpire) {
    // Classic wide-brim umpire sun hat
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.24, 0.02, 18), whiteMat);
    brim.position.y = 0.07;
    brim.castShadow = true;
    head.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.09, 16), whiteMat);
    crown.position.y = 0.12;
    head.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.126, 0.022, 16), metalMat);
    band.position.y = 0.092;
    head.add(band);
  } else {
    // Athletic baseball-style cricket cap
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.126, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      helmetMat
    );
    capDome.position.set(0, 0.025, 0);
    head.add(capDome);
    const capBill = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.018, 0.11), trimMat);
    capBill.position.set(0, 0.055, 0.11);
    capBill.rotation.x = 0.14;
    head.add(capBill);
  }

  // Arms factory
  function makeArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.245, 0.44, 0);
    torso.add(shoulder);

    // Short sleeve upper arm
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.22, 10), jerseyMat);
    sleeve.position.y = -0.1;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.13, 10), skinMat);
    upperArm.position.y = -0.23;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.28, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.04, 0.26, 10), skinMat);
    forearm.position.y = -0.13;
    forearm.castShadow = true;
    elbow.add(forearm);

    // Glove / hand
    const isGloved = role === 'batsman' || role === 'keeper';
    const handGeo = isGloved ? new THREE.BoxGeometry(0.095, 0.12, 0.085) : new THREE.SphereGeometry(0.05, 8, 8);
    const handMat = role === 'keeper' ? trimMat : isGloved ? whiteMat : skinMat;
    const hand = new THREE.Mesh(handGeo, handMat);
    hand.position.y = -0.28;
    elbow.add(hand);

    return { shoulder, elbow, hand };
  }

  const armL = makeArm(-1);
  const armR = makeArm(1);

  // Legs factory
  function makeLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.105, -0.05, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.068, 0.44, 10), pantsMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.44, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.052, 0.42, 10), pantsMat);
    shin.position.y = -0.21;
    shin.castShadow = true;
    knee.add(shin);

    // Ribbed cricket batting / keeper pads
    if (role === 'batsman' || role === 'keeper') {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.44, 0.085), padMat);
      pad.position.set(0, -0.17, 0.055);
      pad.castShadow = true;
      knee.add(pad);

      // Knee roll accent
      const kRoll = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.09, 0.095), whiteMat);
      kRoll.position.set(0, 0.01, 0.062);
      knee.add(kRoll);
    }

    // Cricket spike shoe
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.075, 0.22), shoeMat);
    foot.position.set(0, -0.43, 0.055);
    foot.castShadow = true;
    knee.add(foot);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.02, 0.224), trimMat);
    sole.position.set(0, -0.46, 0.055);
    knee.add(sole);

    return { hip, knee, foot };
  }

  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // Cricket Bat attached to batsman's dominant hand
  let bat = null;
  if (role === 'batsman') {
    bat = new THREE.Group();
    // Handle with dark grip
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.02, 0.30, 10),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 })
    );
    handle.position.y = -0.08;
    bat.add(handle);

    // Willow blade
    const bladeMat = sharedBatTexture
      ? new THREE.MeshStandardMaterial({ map: sharedBatTexture, roughness: 0.52, metalness: 0.05 })
      : new THREE.MeshStandardMaterial({ color: 0xe7cf9d, roughness: 0.55 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.58, 0.044), bladeMat);
    blade.position.y = -0.51;
    blade.castShadow = true;
    bat.add(blade);

    // Spine ridge on back of bat
    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.54, 0.025),
      new THREE.MeshStandardMaterial({ color: 0xdcc088, roughness: 0.55 })
    );
    spine.position.set(0, -0.50, -0.025);
    bat.add(spine);

    const dominantHand = isLeftHand ? armL.elbow : armR.elbow;
    bat.position.set(0, -0.27, 0.03);
    dominantHand.add(bat);
  }

  // Ball held in bowler hand before release
  let heldBall = null;
  if (role === 'bowler') {
    heldBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.05 })
    );
    heldBall.position.set(0, -0.29, 0.02);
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
  rig.pelvis.position.set(0, 0.96, 0);
  rig.pelvis.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.armL.shoulder.rotation.set(0, 0, 0.08);
  rig.armL.elbow.rotation.set(-0.2, 0, 0);
  rig.armR.shoulder.rotation.set(0, 0, -0.08);
  rig.armR.elbow.rotation.set(-0.2, 0, 0);
  rig.legL.hip.rotation.set(0, 0, 0);
  rig.legL.knee.rotation.set(0, 0, 0);
  rig.legR.hip.rotation.set(0, 0, 0);
  rig.legR.knee.rotation.set(0, 0, 0);
  if (rig.bat) {
    rig.bat.rotation.set(-0.2, 0, 0);
  }
}

/**
 * 4D Real-time skeletal animation system — fluid motion curves for every cricket action!
 */
export function animateCricketer(rig, state, t, extra = {}) {
  const breath = Math.sin(t * 2.4) * 0.014;
  const side = rig.isLeftHand ? -1 : 1;

  if (state === 'bat_idle') {
    // Authentic crouched side-on batting stance looking at bowler
    rig.pelvis.position.y = 0.87 + breath * 0.8;
    rig.torso.rotation.set(0.32 + breath, -0.45 * side, 0);
    rig.head.rotation.set(-0.18, 0.42 * side, 0);

    rig.legL.hip.rotation.set(-0.28, 0, 0.14);
    rig.legL.knee.rotation.set(0.38, 0, 0);
    rig.legR.hip.rotation.set(-0.22, 0, -0.14);
    rig.legR.knee.rotation.set(0.32, 0, 0);

    // Hands together tapping bat ready
    const tap = Math.sin(t * 5.2) * 0.05;
    rig.armR.shoulder.rotation.set(-0.55 + tap, -0.35 * side, -0.18 * side);
    rig.armR.elbow.rotation.set(-0.75, 0, 0);
    rig.armL.shoulder.rotation.set(-0.68 + tap, 0.35 * side, 0.15 * side);
    rig.armL.elbow.rotation.set(-0.65, 0, 0);
    if (rig.bat) {
      rig.bat.rotation.set(0.85, 0, 0.25 * side);
    }
  } else if (state === 'bat_backlift') {
    const p = Math.min(1, extra.progress || 0);
    rig.pelvis.position.y = 0.84;
    rig.torso.rotation.set(0.34, -0.65 * side * p, 0);
    rig.head.rotation.set(-0.2, 0.58 * side * p, 0);
    rig.legL.hip.rotation.set(-0.42 * p, 0, 0.15);
    rig.legL.knee.rotation.set(0.45, 0, 0);
    rig.legR.hip.rotation.set(-0.18, 0, -0.15);
    rig.legR.knee.rotation.set(0.28, 0, 0);
    rig.armR.shoulder.rotation.set(-1.35 * p - 0.3, -0.4 * side, -0.25 * side);
    rig.armR.elbow.rotation.set(-0.55, 0, 0);
    rig.armL.shoulder.rotation.set(-1.1 * p - 0.3, 0.35 * side, 0.15 * side);
    rig.armL.elbow.rotation.set(-0.5, 0, 0);
    if (rig.bat) rig.bat.rotation.set(1.25, 0, 0.18 * side);
  } else if (state === 'bat_swing') {
    const p = Math.min(1, extra.progress || 0);
    const shotType = extra.shotType || 'ground';
    const aim = extra.aimAngle || 0;
    const ease = 1 - Math.pow(1 - p, 3);
    const isLoft = shotType === 'loft';
    const isDefend = shotType === 'defend';

    rig.pelvis.position.y = isLoft ? 0.88 + ease * 0.06 : 0.82;
    const torsoTwist = (-0.55 + ease * 1.45) * side + aim * 0.25;
    rig.torso.rotation.set(0.32 - (isLoft ? ease * 0.48 : 0.08), torsoTwist * 0.55, 0);
    rig.head.rotation.set(-0.12, -torsoTwist * 0.35, 0);

    // Dynamic front-foot lunge
    rig.legL.hip.rotation.set(-0.58 * (extra.footwork === 'back' ? 0.3 : 1), 0, 0.14);
    rig.legL.knee.rotation.set(0.55, 0, 0);
    rig.legR.hip.rotation.set(0.26, 0, -0.14);
    rig.legR.knee.rotation.set(0.22, 0, 0);

    if (isDefend) {
      rig.armR.shoulder.rotation.set(-0.75, 0.05, -0.15 * side);
      rig.armR.elbow.rotation.set(-0.55, 0, 0);
      rig.armL.shoulder.rotation.set(-0.82, 0.12, 0.15 * side);
      rig.armL.elbow.rotation.set(-0.52, 0, 0);
      if (rig.bat) rig.bat.rotation.set(0.35, 0, 0.05);
    } else if (isLoft) {
      // Heroic high follow-through arc!
      const swingX = 0.65 - ease * 3.1;
      rig.armR.shoulder.rotation.set(swingX, aim * 0.35, -0.25 * side);
      rig.armR.elbow.rotation.set(-0.25, 0, 0);
      rig.armL.shoulder.rotation.set(swingX + 0.1, aim * 0.3, 0.22 * side);
      rig.armL.elbow.rotation.set(-0.22, 0, 0);
      if (rig.bat) rig.bat.rotation.set(-0.45 + ease * 0.35, 0, 0);
    } else {
      // Fluid cover / straight / pull drive arc
      const swingX = 0.45 - ease * 2.15;
      rig.armR.shoulder.rotation.set(swingX, aim * 0.42, -0.2 * side);
      rig.armR.elbow.rotation.set(-0.32, 0, 0);
      rig.armL.shoulder.rotation.set(swingX + 0.08, aim * 0.35, 0.18 * side);
      rig.armL.elbow.rotation.set(-0.28, 0, 0);
      if (rig.bat) rig.bat.rotation.set(-0.15, 0, aim * 0.22);
    }
  } else if (state === 'keeper_idle') {
    // Deep athletic wicketkeeper crouch
    const bob = Math.sin(t * 3.8) * 0.02;
    rig.pelvis.position.y = 0.68 + bob;
    rig.torso.rotation.set(0.55, 0, 0);
    rig.head.rotation.set(-0.48, 0, 0);
    rig.legL.hip.rotation.set(-0.92, 0, 0.26);
    rig.legL.knee.rotation.set(1.25, 0, 0);
    rig.legR.hip.rotation.set(-0.92, 0, -0.26);
    rig.legR.knee.rotation.set(1.25, 0, 0);
    rig.armL.shoulder.rotation.set(-0.85, 0.18, 0.22);
    rig.armL.elbow.rotation.set(-0.55, 0, 0);
    rig.armR.shoulder.rotation.set(-0.85, -0.18, -0.22);
    rig.armR.elbow.rotation.set(-0.55, 0, 0);
  } else if (state === 'field_idle') {
    const bounce = Math.abs(Math.sin(t * 2.6)) * 0.02;
    rig.pelvis.position.y = 0.90 + bounce;
    rig.torso.rotation.set(0.24, 0, 0);
    rig.head.rotation.set(-0.18, 0, 0);
    rig.legL.hip.rotation.set(-0.18, 0, 0.12);
    rig.legL.knee.rotation.set(0.28, 0, 0);
    rig.legR.hip.rotation.set(-0.18, 0, -0.12);
    rig.legR.knee.rotation.set(0.28, 0, 0);
    rig.armL.shoulder.rotation.set(-0.35, 0, 0.2);
    rig.armL.elbow.rotation.set(-0.45, 0, 0);
    rig.armR.shoulder.rotation.set(-0.35, 0, -0.2);
    rig.armR.elbow.rotation.set(-0.45, 0, 0);
  } else if (state === 'run') {
    const freq = extra.speed ? extra.speed * 1.45 : 11.5;
    const stride = Math.sin(t * freq);
    const bob = Math.abs(Math.cos(t * freq)) * 0.06;
    rig.pelvis.position.y = 0.92 + bob;
    rig.torso.rotation.set(0.24, stride * 0.16, 0);
    rig.head.rotation.set(-0.14, -stride * 0.08, 0);

    rig.legL.hip.rotation.set(stride * 0.78, 0, 0.04);
    rig.legL.knee.rotation.set(Math.max(0.08, -stride * 0.85 + 0.35), 0, 0);
    rig.legR.hip.rotation.set(-stride * 0.78, 0, -0.04);
    rig.legR.knee.rotation.set(Math.max(0.08, stride * 0.85 + 0.35), 0, 0);

    rig.armL.shoulder.rotation.set(-stride * 0.85, 0, 0.12);
    rig.armL.elbow.rotation.set(-0.95, 0, 0);
    rig.armR.shoulder.rotation.set(stride * 0.85, 0, -0.12);
    rig.armR.elbow.rotation.set(-0.95, 0, 0);
    if (rig.bat) rig.bat.rotation.set(0.55, 0, 0.12);
  } else if (state === 'bowl_action') {
    // Full cinematic bowling windmill delivery stride!
    const p = Math.min(1, extra.progress || 0);
    const isSpin = Boolean(extra.isSpin);
    const coil = Math.sin(p * Math.PI);
    rig.pelvis.position.y = 0.94 + (isSpin ? coil * 0.04 : coil * 0.14);
    rig.torso.rotation.set(0.18 + p * 0.32, (1 - p * 2.2) * 0.55, 0);
    rig.head.rotation.set(-0.16, -(1 - p * 2.2) * 0.38, 0);

    // Classic fast-bowler front-arm pull + 360° bowling-arm windmill
    rig.armR.shoulder.rotation.set(isSpin ? -1.4 - p * 2.6 : 0.8 - p * Math.PI * 2.05, 0, -0.2);
    rig.armR.elbow.rotation.set(isSpin ? -0.45 : -0.08, 0, 0);
    rig.armL.shoulder.rotation.set(-2.2 + p * 2.7, 0, 0.2);
    rig.armL.elbow.rotation.set(-0.55 * p, 0, 0);

    // Gather & stride legs
    rig.legL.hip.rotation.set(-0.95 * Math.sin(p * Math.PI * 0.85), 0, 0.08);
    rig.legL.knee.rotation.set(0.28 + 0.5 * (1 - p), 0, 0);
    rig.legR.hip.rotation.set(0.55 * p, 0, -0.08);
    rig.legR.knee.rotation.set(0.32, 0, 0);
  } else if (state === 'dive') {
    rig.pelvis.position.y = 0.42;
    rig.pelvis.rotation.set(0, 0, Math.PI * 0.42 * (extra.dir || 1));
    rig.torso.rotation.set(-0.1, 0, 0);
    rig.armL.shoulder.rotation.set(-2.5, 0, 0.2);
    rig.armR.shoulder.rotation.set(-2.7, 0, -0.2);
    rig.legL.hip.rotation.set(0.2, 0, 0.1);
    rig.legR.hip.rotation.set(0.4, 0, -0.1);
  } else if (state === 'celebrate') {
    const hop = Math.abs(Math.sin(t * 7.5)) * 0.22;
    rig.pelvis.position.y = 0.96 + hop;
    rig.torso.rotation.set(-0.12, Math.sin(t * 4) * 0.22, 0);
    rig.armL.shoulder.rotation.set(-2.85 + Math.sin(t * 9) * 0.2, 0, 0.35);
    rig.armR.shoulder.rotation.set(-2.85 - Math.sin(t * 9) * 0.2, 0, -0.35);
    rig.armL.elbow.rotation.set(-0.2, 0, 0);
    rig.armR.elbow.rotation.set(-0.2, 0, 0);
    rig.legL.hip.rotation.set(-hop * 0.9, 0, 0.1);
    rig.legR.hip.rotation.set(hop * 0.4, 0, -0.1);
  } else if (state === 'bat_raise') {
    // Proud salute to the crowd raising the willow bat!
    rig.pelvis.position.y = 0.96 + breath;
    rig.torso.rotation.set(-0.08, Math.sin(t * 2.2) * 0.18, 0);
    rig.head.rotation.set(-0.15, Math.sin(t * 2.2) * 0.25, 0);
    rig.armR.shoulder.rotation.set(-2.65 + Math.sin(t * 4) * 0.12, 0, -0.25);
    rig.armR.elbow.rotation.set(-0.2, 0, 0);
    rig.armL.shoulder.rotation.set(-0.25, 0, 0.32);
    rig.armL.elbow.rotation.set(-0.6, 0, 0);
    if (rig.bat) rig.bat.rotation.set(-0.2, 0, 0);
  } else if (state === 'disappointed') {
    // Head-drop & slumped shoulders after missing or getting out
    rig.pelvis.position.y = 0.90 + breath * 0.4;
    rig.torso.rotation.set(0.34, Math.sin(t * 1.5) * 0.08, 0);
    rig.head.rotation.set(0.45, Math.sin(t * 3.0) * 0.16, 0);
    rig.armL.shoulder.rotation.set(-0.2, 0, 0.45);
    rig.armL.elbow.rotation.set(-1.1, 0, 0);
    rig.armR.shoulder.rotation.set(-0.2, 0, -0.45);
    rig.armR.elbow.rotation.set(-1.1, 0, 0);
    if (rig.bat) rig.bat.rotation.set(0.4, 0, 0.2);
  } else if (state === 'umpire_signal') {
    const sig = extra.signal || 'idle';
    resetPose(rig);
    if (sig === 'OUT') {
      // Iconic raised right index finger!
      rig.armR.shoulder.rotation.set(-2.95, 0, -0.12);
      rig.armR.elbow.rotation.set(-0.1, 0, 0);
    } else if (sig === 'SIX') {
      // Both arms straight up!
      rig.armL.shoulder.rotation.set(-3.0, 0, 0.14);
      rig.armR.shoulder.rotation.set(-3.0, 0, -0.14);
    } else if (sig === 'FOUR') {
      // Horizontal arm sweep!
      const wave = Math.sin(t * 8.5) * 0.35;
      rig.armR.shoulder.rotation.set(-1.35 + wave, 0.4 + wave * 0.5, -1.25);
    } else if (sig === 'WIDE') {
      // Both arms stretched straight sideways!
      rig.armL.shoulder.rotation.set(0, 0, 1.52);
      rig.armR.shoulder.rotation.set(0, 0, -1.52);
    } else if (sig === 'NOBALL') {
      rig.armR.shoulder.rotation.set(0, 0, -1.52);
    } else {
      rig.pelvis.position.y = 0.96 + breath * 0.4;
      rig.armL.shoulder.rotation.set(-0.35, 0, 0.16);
      rig.armR.shoulder.rotation.set(-0.35, 0, -0.16);
    }
  } else {
    // Generic idle breathing
    rig.pelvis.position.y = 0.96 + breath * 0.5;
    rig.torso.rotation.set(0.04, 0, 0);
    rig.armL.shoulder.rotation.set(0, 0, 0.1 + breath * 0.6);
    rig.armR.shoulder.rotation.set(0, 0, -0.1 - breath * 0.6);
  }
}
