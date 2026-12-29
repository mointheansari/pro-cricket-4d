import * as THREE from 'three';
import { FIELD } from '../core/physics.js';
import { TIME_MODES } from '../core/teams.js';
import {
  createOutfieldTexture,
  createPitchTexture,
  createCrowdTexture,
  createBoundaryBoardTexture,
  createSkyTexture,
} from './textures.js';

export function buildStadium(scene, timeMode = 'night', pitchCfg) {
  const group = new THREE.Group();
  scene.add(group);

  const atmosphere = TIME_MODES[timeMode] || TIME_MODES.night;

  // Background & fog
  scene.fog = new THREE.FogExp2(atmosphere.fog, timeMode === 'night' ? 0.0042 : 0.003);

  // Sky Dome
  const skyMat = new THREE.MeshBasicMaterial({
    map: createSkyTexture(atmosphere.skyTop, atmosphere.skyBottom, timeMode),
    side: THREE.BackSide,
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 20), skyMat);
  group.add(skyDome);

  // Lighting setup
  const hemiLight = new THREE.HemisphereLight(
    timeMode === 'night' ? 0x6b8cff : timeMode === 'dusk' ? 0xffb38a : 0xdbeafe,
    0x1e3a1f,
    atmosphere.ambient
  );
  group.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(
    timeMode === 'dusk' ? 0xffb067 : timeMode === 'night' ? 0xcad8ff : 0xfff8e7,
    atmosphere.sunIntensity
  );
  sunLight.position.set(timeMode === 'dusk' ? -68 : 42, timeMode === 'dusk' ? 28 : 68, 44);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 200;
  const d = 42;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0006;
  group.add(sunLight);

  // Fill bounce light behind batsman so players always pop cleanly
  const fillLight = new THREE.DirectionalLight(0x93c5fd, timeMode === 'night' ? 0.85 : 0.45);
  fillLight.position.set(-28, 34, -42);
  group.add(fillLight);

  // Outfield ground plane (radius 76 -> 152x152)
  const outfieldTex = createOutfieldTexture();
  const outfield = new THREE.Mesh(
    new THREE.CircleGeometry(76, 72),
    new THREE.MeshStandardMaterial({
      map: outfieldTex,
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  outfield.rotation.x = -Math.PI / 2;
  outfield.receiveShadow = true;
  group.add(outfield);

  // Central cricket pitch strip (3.05m wide x 24.4m long)
  const pitchTex = createPitchTexture(pitchCfg ? pitchCfg.color : 0xc2a97e);
  const pitchMat = new THREE.MeshStandardMaterial({
    map: pitchTex,
    roughness: 0.95,
    metalness: 0.0,
  });
  const pitchMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 24.4), pitchMat);
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.y = 0.012;
  pitchMesh.receiveShadow = true;
  group.add(pitchMesh);

  // Neighboring practice/reserve strips on the center square for authentic TV realism
  const sidePitchMat = new THREE.MeshStandardMaterial({
    color: 0xa69b75,
    roughness: 0.95,
    transparent: true,
    opacity: 0.55,
  });
  for (const sx of [-4.6, 4.6]) {
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 22.8), sidePitchMat);
    sp.rotation.x = -Math.PI / 2;
    sp.position.set(sx, 0.008, 0);
    sp.receiveShadow = true;
    group.add(sp);
  }

  // 3D white boundary rope ring
  const rope = new THREE.Mesh(
    new THREE.TorusGeometry(FIELD.BOUNDARY_RADIUS, 0.09, 8, 96),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 })
  );
  rope.rotation.x = Math.PI / 2;
  rope.position.y = 0.08;
  group.add(rope);

  // Perimeter LED sponsor cushions (just outside boundary rope)
  const boardTex = createBoundaryBoardTexture();
  const boardWall = new THREE.Mesh(
    new THREE.CylinderGeometry(67.2, 67.2, 1.45, 72, 1, true),
    new THREE.MeshStandardMaterial({
      map: boardTex,
      side: THREE.BackSide,
      roughness: 0.4,
      emissive: new THREE.Color(0x111827),
      emissiveIntensity: timeMode === 'night' ? 0.45 : 0.08,
    })
  );
  boardWall.position.y = 0.72;
  group.add(boardWall);

  // Multi-deck grandstands
  const crowdTex = createCrowdTexture();
  const crowdMat = new THREE.MeshStandardMaterial({
    map: crowdTex,
    side: THREE.BackSide,
    roughness: 0.85,
  });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });

  // Lower tier bowl
  const lowerTier = new THREE.Mesh(new THREE.CylinderGeometry(86, 70, 9.5, 64, 1, true), crowdMat);
  lowerTier.position.y = 5.0;
  group.add(lowerTier);

  // Fascia ribbon between tiers (glowing LED band)
  const fascia = new THREE.Mesh(
    new THREE.CylinderGeometry(86.2, 86.2, 1.3, 64, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x0284c7,
      emissiveIntensity: timeMode === 'night' ? 0.72 : 0.22,
      side: THREE.BackSide,
    })
  );
  fascia.position.y = 10.2;
  group.add(fascia);

  // Upper tier bowl
  const upperCrowdTex = crowdTex.clone();
  upperCrowdTex.needsUpdate = true;
  upperCrowdTex.repeat.set(11, 1);
  const upperTier = new THREE.Mesh(
    new THREE.CylinderGeometry(96, 86, 9.5, 64, 1, true),
    new THREE.MeshStandardMaterial({ map: upperCrowdTex, side: THREE.BackSide, roughness: 0.88 })
  );
  upperTier.position.y = 15.5;
  group.add(upperTier);

  // Stadium roof canopy ring (open bowl revealing night sky & floodlights!)
  const roof = new THREE.Mesh(
    new THREE.RingGeometry(82, 100, 64),
    new THREE.MeshStandardMaterial({
      color: timeMode === 'night' ? 0x1e293b : 0xe2e8f0,
      side: THREE.DoubleSide,
      roughness: 0.55,
      metalness: 0.25,
    })
  );
  roof.rotation.x = Math.PI / 2;
  roof.position.y = 20.4;
  group.add(roof);

  // Exterior outer wall silhouette so nothing floats
  const outerShell = new THREE.Mesh(
    new THREE.CylinderGeometry(99, 92, 21, 48, 1, true),
    concreteMat
  );
  outerShell.position.y = 10.5;
  group.add(outerShell);

  // Sight screens behind both stumps (pure white for red ball / dark-bordered white for white ball contrast)
  const sightMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
  const sightFrameMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  for (const sz of [-66.5, 66.5]) {
    const screen = new THREE.Mesh(new THREE.BoxGeometry(14, 6.2, 0.6), sightMat);
    screen.position.set(0, 3.1, sz);
    group.add(screen);
    const border = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.45, 0.7), sightFrameMat);
    border.position.set(0, 6.3, sz);
    group.add(border);
  }

  // 4 Iconic towering floodlight pylons
  const floodLights = [];
  const pylonMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.6 });
  const lampColor = 0xfef9e7;
  const lampEmissive = atmosphere.floodlights;
  const lampMat = new THREE.MeshBasicMaterial({
    color: lampColor,
  });
  const pylonAngles = [Math.PI * 0.24, Math.PI * 0.76, Math.PI * 1.24, Math.PI * 1.76];
  pylonAngles.forEach((ang) => {
    const px = Math.cos(ang) * 104;
    const pz = Math.sin(ang) * 104;
    const pylon = new THREE.Group();
    pylon.position.set(px, 0, pz);
    pylon.lookAt(0, 14, 0);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 2.0, 42, 8), pylonMat);
    pole.position.y = 21;
    pylon.add(pole);

    const headPanel = new THREE.Mesh(new THREE.BoxGeometry(14.5, 6.8, 1.4), pylonMat);
    headPanel.position.set(0, 42, 0.5);
    pylon.add(headPanel);

    if (lampEmissive > 0.2) {
      const bank = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 5.6), lampMat);
      bank.position.set(0, 42, 1.25);
      pylon.add(bank);

      // Soft halo glow sprite
      const glowC = document.createElement('canvas');
      glowC.width = 128;
      glowC.height = 128;
      const gCtx = glowC.getContext('2d');
      const gg = gCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
      gg.addColorStop(0, `rgba(255,250,230,${0.72 * lampEmissive})`);
      gg.addColorStop(0.35, `rgba(255,244,200,${0.28 * lampEmissive})`);
      gg.addColorStop(1, 'rgba(255,244,200,0)');
      gCtx.fillStyle = gg;
      gCtx.fillRect(0, 0, 128, 128);
      const glowTex = new THREE.CanvasTexture(glowC);
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      sprite.position.set(0, 42, 2.2);
      sprite.scale.set(36, 26, 1);
      pylon.add(sprite);

      const spot = new THREE.PointLight(0xfff4d6, timeMode === 'night' ? 450 : 120, 180, 1.1);
      spot.position.set(0, 39, 8);
      pylon.add(spot);
      floodLights.push(spot);
    }

    group.add(pylon);
  });

  // Giant live LED Jumbotron Scoreboard in deep mid-wicket/long-on stand
  const sbCanvas = document.createElement('canvas');
  sbCanvas.width = 512;
  sbCanvas.height = 192;
  const sbCtx = sbCanvas.getContext('2d');
  const sbTex = new THREE.CanvasTexture(sbCanvas);
  sbTex.colorSpace = THREE.SRGBColorSpace;

  const sbFrame = new THREE.Mesh(
    new THREE.BoxGeometry(24, 9.8, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
  );
  sbFrame.position.set(-28, 15.2, -76);
  sbFrame.lookAt(0, 10, 0);
  group.add(sbFrame);

  const sbScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(24.4, 9.2),
    new THREE.MeshBasicMaterial({ map: sbTex })
  );
  sbScreen.position.set(0, 0, 0.65);
  sbFrame.add(sbScreen);

  function updateScoreboard(info = {}) {
    sbCtx.fillStyle = '#071120';
    sbCtx.fillRect(0, 0, 512, 192);
    sbCtx.strokeStyle = info.banner ? '#facc15' : '#0284c7';
    sbCtx.lineWidth = 6;
    sbCtx.strokeRect(4, 4, 504, 184);

    if (info.banner) {
      sbCtx.fillStyle = info.bannerColor || '#f59e0b';
      sbCtx.fillRect(10, 10, 492, 172);
      sbCtx.fillStyle = '#0f172a';
      sbCtx.font = '900 72px sans-serif';
      sbCtx.textAlign = 'center';
      sbCtx.textBaseline = 'middle';
      sbCtx.fillText(info.banner, 256, 98);
    } else {
      sbCtx.fillStyle = '#94a3b8';
      sbCtx.font = 'bold 24px sans-serif';
      sbCtx.textAlign = 'center';
      sbCtx.fillText(info.title || 'PRO CRICKET 4D STADIUM', 256, 40);

      sbCtx.fillStyle = '#f8fafc';
      sbCtx.font = '900 62px sans-serif';
      sbCtx.fillText(info.score || 'IND 0/0', 256, 108);

      sbCtx.fillStyle = '#38bdf8';
      sbCtx.font = 'bold 28px sans-serif';
      sbCtx.fillText(info.sub || 'OV 0.0  •  LIVE', 256, 158);
    }
    sbTex.needsUpdate = true;
  }
  updateScoreboard({});

  // LED Cricket Stumps & Physics Bails at both ends
  function buildWicket(zPos) {
    const wGroup = new THREE.Group();
    wGroup.position.set(0, 0, zPos);

    const stumpMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      roughness: 0.35,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const bailMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      roughness: 0.35,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });

    const stumps = [];
    const offsets = [-FIELD.STUMP_HALF_WIDTH, 0, FIELD.STUMP_HALF_WIDTH];
    offsets.forEach((ox) => {
      const s = new THREE.Mesh(
        new THREE.CylinderGeometry(0.019, 0.021, FIELD.STUMP_HEIGHT, 10),
        stumpMat.clone()
      );
      s.position.set(ox, FIELD.STUMP_HEIGHT / 2, 0);
      s.castShadow = true;
      wGroup.add(s);
      stumps.push({
        mesh: s,
        homePos: s.position.clone(),
        vel: new THREE.Vector3(),
        angVel: new THREE.Vector3(),
      });
    });

    const bails = [];
    for (const bx of [-FIELD.STUMP_HALF_WIDTH / 2, FIELD.STUMP_HALF_WIDTH / 2]) {
      const b = new THREE.Mesh(
        new THREE.CylinderGeometry(0.011, 0.011, 0.11, 8),
        bailMat.clone()
      );
      b.rotation.z = Math.PI / 2;
      b.position.set(bx, FIELD.STUMP_HEIGHT + 0.013, 0);
      b.castShadow = true;
      wGroup.add(b);
      bails.push({
        mesh: b,
        homePos: b.position.clone(),
        vel: new THREE.Vector3(),
        angVel: new THREE.Vector3(),
      });
    }

    group.add(wGroup);
    return { group: wGroup, stumps, bails, broken: false };
  }

  const strikerWicket = buildWicket(FIELD.HALF_PITCH);
  const bowlerWicket = buildWicket(-FIELD.HALF_PITCH);

  function breakWicket(wicketObj, hitVel) {
    if (wicketObj.broken) return;
    wicketObj.broken = true;
    const speed = Math.max(4, Math.hypot(hitVel.x || 0, hitVel.z || 0) * 0.35);
    wicketObj.stumps.forEach((s, i) => {
      s.mesh.material.emissive.setHex(0xef4444);
      s.mesh.material.emissiveIntensity = 1.9;
      if (i === 1 || Math.random() < 0.7) {
        s.vel.set((Math.random() - 0.5) * 3.5, 2.2 + Math.random() * 2.5, speed * 0.75 + Math.random() * 2);
        s.angVel.set(6 + Math.random() * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 10);
      }
    });
    wicketObj.bails.forEach((b) => {
      b.mesh.material.emissive.setHex(0xef4444);
      b.mesh.material.emissiveIntensity = 2.4;
      b.vel.set((Math.random() - 0.5) * 6.5, 4.8 + Math.random() * 3.5, speed * 0.9 + Math.random() * 3);
      b.angVel.set(14 + Math.random() * 12, (Math.random() - 0.5) * 16, 12 + Math.random() * 10);
    });
  }

  function resetWicket(wicketObj) {
    wicketObj.broken = false;
    wicketObj.stumps.forEach((s) => {
      s.mesh.position.copy(s.homePos);
      s.mesh.rotation.set(0, 0, 0);
      s.vel.set(0, 0, 0);
      s.angVel.set(0, 0, 0);
      s.mesh.material.emissive.setHex(0x000000);
      s.mesh.material.emissiveIntensity = 0;
    });
    wicketObj.bails.forEach((b) => {
      b.mesh.position.copy(b.homePos);
      b.mesh.rotation.set(0, 0, Math.PI / 2);
      b.vel.set(0, 0, 0);
      b.angVel.set(0, 0, 0);
      b.mesh.material.emissive.setHex(0x000000);
      b.mesh.material.emissiveIntensity = 0;
    });
  }

  function stepWicketPhysics(wicketObj, dt) {
    if (!wicketObj.broken) return;
    [...wicketObj.stumps, ...wicketObj.bails].forEach((p) => {
      if (p.vel.lengthSq() < 0.001 && p.mesh.position.y <= 0.08) return;
      p.vel.y -= 9.81 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.angVel.x * dt;
      p.mesh.rotation.y += p.angVel.y * dt;
      p.mesh.rotation.z += p.angVel.z * dt;
      if (p.mesh.position.y < 0.05) {
        p.mesh.position.y = 0.05;
        p.vel.y *= -0.35;
        p.vel.x *= 0.6;
        p.vel.z *= 0.6;
        p.angVel.multiplyScalar(0.5);
      }
    });
  }

  function setPitchColor(hex) {
    pitchMat.map = createPitchTexture(hex);
    pitchMat.needsUpdate = true;
  }

  // ===== LIVING ENVIRONMENT: Fluttering Flags around upper rim =====
  const flags = [];
  const flagPalette = [0xff9933, 0x138808, 0x0f4c9c, 0xfacc15, 0xef4444, 0xffffff, 0x38bdf8, 0x10b981];
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const fx = Math.cos(ang) * 86;
    const fz = Math.sin(ang) * 86;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.12, 5.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8 })
    );
    pole.position.set(fx, 23.0, fz);
    group.add(pole);

    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 1.8, 4, 1),
      new THREE.MeshStandardMaterial({ color: flagPalette[i % flagPalette.length], side: THREE.DoubleSide })
    );
    cloth.position.set(fx + 1.6, 24.4, fz);
    group.add(cloth);
    flags.push({ mesh: cloth, baseAng: ang, phase: i * 0.7 });
  }

  // ===== LIVING ENVIRONMENT: Soaring 3D Birds overhead =====
  const birds = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: timeMode === 'night' ? 0x64748b : 0x1e293b, side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) {
    const bGroup = new THREE.Group();
    const wingGeo = new THREE.PlaneGeometry(1.1, 0.35);
    const wingL = new THREE.Mesh(wingGeo, birdMat);
    wingL.position.x = -0.55;
    const wingR = new THREE.Mesh(wingGeo, birdMat);
    wingR.position.x = 0.55;
    bGroup.add(wingL, wingR);
    group.add(bGroup);
    birds.push({
      group: bGroup,
      wingL,
      wingR,
      radius: 28 + Math.random() * 34,
      height: 30 + Math.random() * 14,
      speed: 0.18 + Math.random() * 0.16,
      offset: Math.random() * Math.PI * 2,
    });
  }

  // ===== LIVING ENVIRONMENT: Dynamic Rain Streaks =====
  const isRain = Boolean(atmosphere.rain);
  const rainCount = 900;
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 90;
    rainPos[i * 3 + 1] = Math.random() * 38;
    rainPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainPoints = new THREE.Points(
    rainGeo,
    new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.22, transparent: true, opacity: isRain ? 0.68 : 0.0 })
  );
  rainPoints.visible = isRain;
  group.add(rainPoints);

  // Pitch blue tarpaulin cover (shown during rain interruption sequences)
  const pitchCover = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 0.12, 24.8),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.1 })
  );
  pitchCover.position.set(0, 0.07, 0);
  pitchCover.visible = false;
  group.add(pitchCover);

  // Wet outfield sheen during rain
  if (isRain) {
    outfield.material.roughness = 0.42;
    outfield.material.metalness = 0.15;
  }

  let crowdExcitement = 0;
  function setCrowdExcitement(val) {
    crowdExcitement = Math.max(crowdExcitement, val);
  }

  function stepEnvironment(t, dt) {
    // Flutter flags in wind
    flags.forEach((fl) => {
      fl.mesh.rotation.y = Math.sin(t * 3.8 + fl.phase) * 0.42 + 0.35;
    });

    // Soaring birds
    birds.forEach((b) => {
      const ang = t * b.speed + b.offset;
      b.group.position.set(Math.cos(ang) * b.radius, b.height + Math.sin(t * 1.4 + b.offset) * 1.4, Math.sin(ang) * b.radius);
      b.group.rotation.y = -ang;
      const flap = Math.sin(t * 6.5 + b.offset) * 0.55;
      b.wingL.rotation.z = flap;
      b.wingR.rotation.z = -flap;
    });

    // Dynamic crowd excitement wave bounce!
    if (crowdExcitement > 0.02) {
      crowdExcitement = Math.max(0, crowdExcitement - dt * 0.45);
      lowerTier.position.y = 5.0 + Math.abs(Math.sin(t * 9.5)) * 0.55 * crowdExcitement;
      upperTier.position.y = 15.5 + Math.abs(Math.sin(t * 9.5 + 0.8)) * 0.65 * crowdExcitement;
    } else {
      lowerTier.position.y = 5.0 + Math.sin(t * 1.6) * 0.04;
      upperTier.position.y = 15.5 + Math.sin(t * 1.6 + 0.6) * 0.04;
    }

    // Rain streak fall
    if (rainPoints.visible) {
      const arr = rainGeo.attributes.position.array;
      for (let i = 0; i < rainCount; i++) {
        arr[i * 3 + 1] -= 26 * dt;
        arr[i * 3] -= 2.5 * dt;
        if (arr[i * 3 + 1] < 0) {
          arr[i * 3 + 1] = 36 + Math.random() * 6;
          arr[i * 3] = (Math.random() - 0.5) * 90;
        }
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
  }

  return {
    group,
    strikerWicket,
    bowlerWicket,
    breakWicket,
    resetWicket,
    stepWicketPhysics,
    updateScoreboard,
    setPitchColor,
    setCrowdExcitement,
    setPitchCover: (v) => { pitchCover.visible = Boolean(v); },
    stepEnvironment,
    dispose() {
      scene.remove(group);
    },
  };
}
