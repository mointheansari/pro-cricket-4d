import * as THREE from 'three';
import { FIELD } from '../core/physics.js';
import { FIELD_PRESETS, PITCH_TYPES } from '../core/teams.js';
import { buildStadium } from './stadium.js';
import { createBallTexture, createBatTexture } from './textures.js';
import { createCricketer, animateCricketer, setSharedBatTexture } from './playerModel.js';

export class CricketEngine {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    // Authentic broadcast telephoto FOV (36°) gives rich 3D depth & fills screen with real-scale athletes!
    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.15, 420);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    setSharedBatTexture(createBatTexture());

    this.timeMode = 'night';
    this.pitchKey = 'balanced';
    this.cameraMode = 'umpire'; // 'umpire' | 'bat' | 'helmet' | 'side' | 'drone' | 'crowd'
    this.fieldPreset = 'balanced';

    // Interactive 4D Camera Orbit / Zoom offsets
    this.orbitYaw = 0;
    this.orbitPitch = 0;
    this.orbitZoom = 1.0;
    this.targetFov = 36;

    this.stadium = buildStadium(this.scene, this.timeMode, PITCH_TYPES[this.pitchKey]);
    this.playersGroup = new THREE.Group();
    this.scene.add(this.playersGroup);

    // Ball + ground contact shadow ring
    const ballTex = createBallTexture('#f8fafc');
    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(FIELD.BALL_RADIUS * 1.45, 18, 14),
      new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.28, metalness: 0.08 })
    );
    this.ballMesh.castShadow = true;
    this.scene.add(this.ballMesh);

    this.ballShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.16, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false })
    );
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.025;
    this.scene.add(this.ballShadow);

    // Ball dynamic trail ribbon (Line)
    this.maxTrail = 42;
    this.trailPositions = new Float32Array(this.maxTrail * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trailPositions, 3));
    this.trailLine = new THREE.Line(
      trailGeo,
      new THREE.LineBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.72 })
    );
    this.scene.add(this.trailLine);
    this.trailPoints = [];

    // Hawk-Eye replay ribbon (glowing tube updated on replay)
    this.hawkEyeGroup = new THREE.Group();
    this.scene.add(this.hawkEyeGroup);

    // Glowing Pitch Target Marker (used during bowling & brief telegraph during batting)
    this.markerGroup = new THREE.Group();
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.36, 32),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    outerRing.rotation.x = -Math.PI / 2;
    const innerDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.1, 20),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
    );
    innerDot.rotation.x = -Math.PI / 2;
    this.markerGroup.add(outerRing, innerDot);
    this.markerRingMat = outerRing.material;
    this.markerGroup.position.set(0, 0.035, 5.2);
    this.markerGroup.visible = false;
    this.scene.add(this.markerGroup);

    // Aim direction ground arrow (visible while batting!)
    this.aimArrowGroup = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 5.2),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.48, side: THREE.DoubleSide })
    );
    shaft.rotation.x = -Math.PI / 2;
    shaft.position.set(0, 0.035, -3.1);
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 0.9, 3),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.8 })
    );
    tip.rotation.x = -Math.PI / 2;
    tip.position.set(0, 0.05, -6.0);
    this.aimArrowGroup.add(shaft, tip);
    this.aimArrowGroup.position.set(0, 0, FIELD.HALF_PITCH - 1.15);
    this.aimArrowGroup.visible = false;
    this.scene.add(this.aimArrowGroup);

    // Particle pool (pitch dust, wicket sparks, boundary confetti)
    this.particles = [];
    this.particleGeo = new THREE.SphereGeometry(0.06, 6, 6);
    this.particleGroup = new THREE.Group();
    this.scene.add(this.particleGroup);

    // Actors
    this.striker = null;
    this.nonStriker = null;
    this.bowler = null;
    this.keeper = null;
    this.umpire = null;
    this.legUmpire = null;
    this.fielders = [];

    // Camera smooth state
    this.camTargetPos = new THREE.Vector3(0, 12, -26);
    this.camTargetLook = new THREE.Vector3(0, 1.5, 9);
    this.camCurrentLook = new THREE.Vector3(0, 1.5, 9);
    this.shakeAmount = 0;

    // Handle resize cleanly
    this._onResize = () => {
      const nw = this.container.clientWidth || window.innerWidth;
      const nh = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = nw / nh;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', this._onResize);

    this.clockTime = 0;
  }

  rebuildAtmosphere(timeMode, pitchKey) {
    this.timeMode = timeMode;
    this.pitchKey = pitchKey;
    if (this.stadium) this.stadium.dispose();
    this.stadium = buildStadium(this.scene, timeMode, PITCH_TYPES[pitchKey]);
  }

  applyGraphicsPreset(preset) {
    if (!preset) return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.dpr));
    this.renderer.shadowMap.enabled = Boolean(preset.shadows);
  }

  spawnTeams(battingTeam, bowlingTeam, strikerPlayer, nonStrikerPlayer, bowlerPlayer) {
    while (this.playersGroup.children.length > 0) {
      this.playersGroup.remove(this.playersGroup.children[0]);
    }

    const isLeft = strikerPlayer?.style === 'LHB';
    this.striker = createCricketer({
      role: 'batsman',
      team: battingTeam,
      skinColor: strikerPlayer?.skin || 0xd09461,
      number: strikerPlayer?.num || 18,
      isLeftHand: isLeft,
    });
    this.striker.root.position.set(isLeft ? 0.55 : -0.55, 0, FIELD.HALF_PITCH - 1.15);
    this.striker.root.rotation.y = Math.PI; // facing bowler (-Z)
    this.playersGroup.add(this.striker.root);

    this.nonStriker = createCricketer({
      role: 'batsman',
      team: battingTeam,
      skinColor: nonStrikerPlayer?.skin || 0xc68652,
      number: nonStrikerPlayer?.num || 45,
      isLeftHand: nonStrikerPlayer?.style === 'LHB',
    });
    this.nonStriker.root.position.set(1.35, 0, -FIELD.HALF_PITCH + 1.1);
    this.nonStriker.root.rotation.y = 0;
    this.playersGroup.add(this.nonStriker.root);

    this.bowler = createCricketer({
      role: 'bowler',
      team: bowlingTeam,
      skinColor: bowlerPlayer?.skin || 0xc98a55,
      number: bowlerPlayer?.num || 93,
    });
    this.bowler.root.position.set(0.95, 0, -18.8);
    this.bowler.root.rotation.y = 0; // facing striker (+Z)
    this.playersGroup.add(this.bowler.root);

    this.keeper = createCricketer({
      role: 'keeper',
      team: bowlingTeam,
      skinColor: bowlingTeam.players[4]?.skin || 0xd49664,
      number: bowlingTeam.players[4]?.num || 17,
    });
    this.keeper.root.position.set(0, 0, FIELD.HALF_PITCH + 2.85);
    this.keeper.root.rotation.y = Math.PI; // facing bowler
    this.playersGroup.add(this.keeper.root);

    this.umpire = createCricketer({ role: 'umpire', team: bowlingTeam, skinColor: 0xe6be9e });
    this.umpire.root.position.set(-0.25, 0, -FIELD.HALF_PITCH - 2.35);
    this.umpire.root.rotation.y = 0;
    this.playersGroup.add(this.umpire.root);

    this.legUmpire = createCricketer({ role: 'umpire', team: bowlingTeam, skinColor: 0xc89166 });
    this.legUmpire.root.position.set(22.5, 0, FIELD.HALF_PITCH - 1.2);
    this.legUmpire.root.rotation.y = -Math.PI / 2;
    this.playersGroup.add(this.legUmpire.root);

    this.fielders = [];
    const presetCoords = FIELD_PRESETS[this.fieldPreset] || FIELD_PRESETS.balanced;
    presetCoords.forEach(([fx, fz], idx) => {
      const p = bowlingTeam.players[(idx + 2) % bowlingTeam.players.length];
      const f = createCricketer({
        role: 'fielder',
        team: bowlingTeam,
        skinColor: p.skin,
        number: p.num || idx + 3,
      });
      f.root.position.set(fx, 0, fz);
      f.root.lookAt(0, 0, FIELD.HALF_PITCH - 1);
      f.homePos = new THREE.Vector3(fx, 0, fz);
      f.state = 'idle';
      this.playersGroup.add(f.root);
      this.fielders.push(f);
    });

    this.resetBallPosition();
    this.stadium.resetWicket(this.stadium.strikerWicket);
    this.stadium.resetWicket(this.stadium.bowlerWicket);
  }

  setFieldPreset(preset) {
    this.fieldPreset = preset;
    const coords = FIELD_PRESETS[preset] || FIELD_PRESETS.balanced;
    this.fielders.forEach((f, idx) => {
      const [fx, fz] = coords[idx] || [0, -30];
      f.homePos.set(fx, 0, fz);
    });
  }

  resetFieldersToHome() {
    this.fielders.forEach((f) => {
      f.root.position.copy(f.homePos);
      f.root.lookAt(0, 0, FIELD.HALF_PITCH - 1);
      f.state = 'idle';
    });
  }

  resetBallPosition() {
    this.ballMesh.visible = true;
    this.ballMesh.position.set(0.95, 1.25, -18.8);
    this.ballShadow.position.set(0.95, 0.025, -18.8);
    this.clearTrail();
  }

  clearTrail() {
    this.trailPoints = [];
    for (let i = 0; i < this.maxTrail * 3; i++) this.trailPositions[i] = 0;
    this.trailLine.geometry.attributes.position.needsUpdate = true;
    this.trailLine.visible = false;
  }

  pushTrailPoint(pos, colorHex = 0xfef08a) {
    this.trailLine.visible = true;
    this.trailLine.material.color.setHex(colorHex);
    this.trailPoints.push(pos.clone());
    if (this.trailPoints.length > this.maxTrail) this.trailPoints.shift();
    for (let i = 0; i < this.maxTrail; i++) {
      const pt = this.trailPoints[Math.min(i, this.trailPoints.length - 1)];
      this.trailPositions[i * 3] = pt.x;
      this.trailPositions[i * 3 + 1] = pt.y;
      this.trailPositions[i * 3 + 2] = pt.z;
    }
    this.trailLine.geometry.attributes.position.needsUpdate = true;
  }

  updateBallVisual(pos, vel, dt, trailColor = 0xfef08a) {
    this.ballMesh.position.copy(pos);
    // Spin ball seam realistically proportional to velocity
    const spd = Math.hypot(vel.x || 0, vel.y || 0, vel.z || 0);
    this.ballMesh.rotation.x += (spd * 0.9 + 6) * dt;
    this.ballMesh.rotation.z += ((vel.x || 0) * 1.4) * dt;

    // Ground shadow shrinks/fades slightly with height
    this.ballShadow.position.set(pos.x, 0.025, pos.z);
    const scale = Math.max(0.4, 1.15 - pos.y * 0.06);
    this.ballShadow.scale.set(scale, scale, 1);
    this.ballShadow.material.opacity = Math.max(0.12, 0.42 - pos.y * 0.025);

    this.pushTrailPoint(pos, trailColor);
  }

  spawnDust(pos, count = 10, colorHex = 0xd6c29d) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.85,
      });
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(pos.x, Math.max(0.08, pos.y), pos.z);
      const v = new THREE.Vector3(
        (Math.random() - 0.5) * 3.8,
        1.2 + Math.random() * 2.8,
        (Math.random() - 0.5) * 3.8
      );
      this.particleGroup.add(m);
      this.particles.push({ mesh: m, vel: v, life: 0.55 + Math.random() * 0.35, maxLife: 0.9 });
    }
  }

  spawnConfettiBurst(origin, count = 42) {
    const palette = [0xfacc15, 0x38bdf8, 0xef4444, 0x22c55e, 0xffffff, 0xf97316];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 1,
      });
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.12), mat);
      m.position.copy(origin);
      const v = new THREE.Vector3(
        (Math.random() - 0.5) * 18,
        8 + Math.random() * 14,
        (Math.random() - 0.5) * 18
      );
      this.particleGroup.add(m);
      this.particles.push({ mesh: m, vel: v, life: 1.8 + Math.random() * 0.8, maxLife: 2.6, confetti: true });
    }
  }

  showHawkEyePath(points, impactPoint) {
    this.clearHawkEye();
    if (!points || points.length < 4) return;
    const curve = new THREE.CatmullRomCurve3(points);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, Math.min(80, points.length * 2), 0.065, 8, false),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
    );
    this.hawkEyeGroup.add(tube);

    if (impactPoint) {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 14, 12),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
      );
      dot.position.set(impactPoint.x, 0.08, impactPoint.z);
      this.hawkEyeGroup.add(dot);
    }
  }

  clearHawkEye() {
    while (this.hawkEyeGroup.children.length > 0) {
      this.hawkEyeGroup.remove(this.hawkEyeGroup.children[0]);
    }
  }

  setPitchMarker(visible, x = 0, z = 5.2, colorHex = 0x22c55e) {
    this.markerGroup.visible = visible;
    this.markerGroup.position.set(x, 0.035, z);
    this.markerRingMat.color.setHex(colorHex);
    const pulse = 1 + Math.sin(this.clockTime * 7.5) * 0.12;
    this.markerGroup.scale.set(pulse, 1, pulse);
  }

  setAimArrow(visible, aimAngle = 0) {
    this.aimArrowGroup.visible = visible;
    if (this.striker) {
      this.aimArrowGroup.position.set(this.striker.root.position.x, 0, this.striker.root.position.z);
    }
    this.aimArrowGroup.rotation.y = -aimAngle;
  }

  cycleCamera() {
    const modes = ['umpire', 'bat', 'helmet', 'side', 'drone', 'crowd'];
    const i = modes.indexOf(this.cameraMode);
    this.cameraMode = modes[(i + 1) % modes.length];
    this.resetOrbit();
    return this.cameraMode;
  }

  resetOrbit() {
    this.orbitYaw = 0;
    this.orbitPitch = 0;
    this.orbitZoom = 1.0;
  }

  adjustOrbit(dYaw, dPitch) {
    this.orbitYaw = Math.max(-1.85, Math.min(1.85, this.orbitYaw + dYaw));
    this.orbitPitch = Math.max(-0.28, Math.min(0.65, this.orbitPitch + dPitch));
  }

  adjustZoom(delta) {
    this.orbitZoom = Math.max(0.58, Math.min(1.85, this.orbitZoom + delta));
  }

  triggerShake(amount = 0.25) {
    this.shakeAmount = Math.max(this.shakeAmount, amount);
  }

  setCameraGoal(pos, look, fov = 36) {
    this.camTargetPos.set(pos[0], pos[1], pos[2]);
    this.camTargetLook.set(look[0], look[1], look[2]);
    this.targetFov = fov;
  }

  applyGameplayCamera(phase, ballPos, replayOrbitAngle = 0) {
    if (phase === 'MENU') {
      const a = this.clockTime * 0.12;
      this.setCameraGoal([Math.sin(a) * 50, 14.5 + Math.sin(a * 0.6) * 2.5, Math.cos(a) * 50], [0, 4.5, 0], 42);
      return;
    }

    if (phase === 'INTRO') {
      const p = Math.min(1, replayOrbitAngle);
      const ang = -0.9 + p * 1.45;
      const rad = 74 - p * 44;
      const h = 30 - p * 23;
      this.setCameraGoal([Math.sin(ang) * rad, h, Math.cos(ang) * rad], [0, 2.2, 1.5], 44);
      return;
    }

    if (phase === 'REPLAY') {
      const r = 11.5;
      const center = ballPos || new THREE.Vector3(0, 1, 6);
      this.setCameraGoal(
        [Math.sin(replayOrbitAngle) * r, 3.8, Math.cos(replayOrbitAngle) * r + 3],
        [center.x * 0.55, Math.max(0.8, center.y * 0.72), center.z * 0.8],
        34
      );
      return;
    }

    if (phase === 'BALL_IN_PLAY' || phase === 'BOUNDARY_CELEB') {
      const bx = ballPos.x;
      const bz = ballPos.z;
      const dist = Math.hypot(bx, bz);
      const lift = Math.max(7.2, 7.8 + ballPos.y * 0.58 + dist * 0.12);
      const back = Math.max(15, dist * 0.42);
      const dirX = dist > 1 ? bx / dist : 0;
      const dirZ = dist > 1 ? bz / dist : -1;
      this.setCameraGoal(
        [bx - dirX * back * 0.6 + 6, lift, bz - dirZ * back * 0.6 + 14],
        [bx * 0.9, Math.max(0.7, ballPos.y * 0.62), bz * 0.9],
        38
      );
      return;
    }

    if (phase === 'WICKET_CELEB') {
      // Dramatic low-angle close-up orbiting the shattered LED stumps!
      const a = this.clockTime * 0.55;
      this.setCameraGoal([Math.sin(a) * 5.2, 1.85, FIELD.HALF_PITCH + Math.cos(a) * 5.2], [0, 0.85, FIELD.HALF_PITCH], 32);
      return;
    }

    // Main camera modes
    if (this.cameraMode === 'umpire') {
      // ICONIC REAL CRICKET TV VIEW: right behind the bowling-end umpire's shoulder!
      this.setCameraGoal([-0.92, 2.38, -14.2], [0.05, 1.05, FIELD.HALF_PITCH - 0.6], 34);
    } else if (this.cameraMode === 'bat') {
      // Close action view right behind striker (scaled so full 3D athlete fills frame!)
      this.setCameraGoal([0.22, 2.55, FIELD.HALF_PITCH + 5.8], [0, 1.15, -5.0], 38);
    } else if (this.cameraMode === 'side') {
      this.setCameraGoal([16.5, 2.9, 5.2], [0, 1.15, 5.2], 36);
    } else if (this.cameraMode === 'drone') {
      this.setCameraGoal([Math.sin(this.clockTime * 0.25) * 32, 32, Math.cos(this.clockTime * 0.25) * 32], [0, 0.5, 0], 44);
    } else if (this.cameraMode === 'crowd') {
      this.setCameraGoal([42, 11.5, 40], [0, 1.8, 2], 42);
    } else {
      // Helmet / immersive first-person striker view
      this.setCameraGoal([this.striker ? this.striker.root.position.x * 0.5 : -0.3, 1.88, FIELD.HALF_PITCH + 0.9], [0, 1.12, -8.5], 44);
    }
  }

  screenToPitch(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(groundPlane, hit)) {
      return {
        x: Math.max(-1.25, Math.min(1.25, hit.x)),
        z: Math.max(-2.8, Math.min(9.5, hit.z)),
      };
    }
    return null;
  }

  stepVisuals(dt) {
    this.clockTime += dt;

    if (this.stadium && this.stadium.stepEnvironment) {
      this.stadium.stepEnvironment(this.clockTime, dt);
    }

    this.stadium.stepWicketPhysics(this.stadium.strikerWicket, dt);
    this.stadium.stepWicketPhysics(this.stadium.bowlerWicket, dt);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particleGroup.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= (p.confetti ? 6.2 : 9.81) * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.confetti) {
        p.mesh.rotation.x += 5 * dt;
        p.mesh.rotation.y += 4 * dt;
      }
      if (p.mesh.position.y < 0.04) {
        p.mesh.position.y = 0.04;
        p.vel.y *= -0.35;
        p.vel.x *= 0.7;
        p.vel.z *= 0.7;
      }
      p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
    }

    // Apply interactive 4D orbit & zoom offsets around camera target look point!
    const rel = this.camTargetPos.clone().sub(this.camTargetLook);
    const radius = rel.length() * this.orbitZoom;
    if (this.orbitYaw !== 0 || this.orbitPitch !== 0) {
      const horiz = Math.hypot(rel.x, rel.z);
      const baseYaw = Math.atan2(rel.x, rel.z) + this.orbitYaw;
      const basePitch = Math.atan2(rel.y, Math.max(0.01, horiz)) + this.orbitPitch;
      const clampedPitch = Math.max(0.06, Math.min(1.25, basePitch));
      rel.set(
        Math.sin(baseYaw) * Math.cos(clampedPitch) * radius,
        Math.sin(clampedPitch) * radius,
        Math.cos(baseYaw) * Math.cos(clampedPitch) * radius
      );
    } else if (this.orbitZoom !== 1.0) {
      rel.multiplyScalar(this.orbitZoom);
    }

    // Subtle organic handheld broadcast operator breathing sway
    const swayX = Math.sin(this.clockTime * 0.9) * 0.06;
    const swayY = Math.cos(this.clockTime * 0.65) * 0.04;
    const finalGoalPos = this.camTargetLook.clone().add(rel);
    finalGoalPos.x += swayX;
    finalGoalPos.y = Math.max(0.85, finalGoalPos.y + swayY);

    const lerpSpeed = Math.min(1, dt * 5.2);
    this.camera.position.lerp(finalGoalPos, lerpSpeed);
    this.camCurrentLook.lerp(this.camTargetLook, Math.min(1, dt * 6.5));

    // Smooth telephoto lens FOV lerp
    if (Math.abs(this.camera.fov - this.targetFov) > 0.05) {
      this.camera.fov += (this.targetFov - this.camera.fov) * Math.min(1, dt * 5.0);
      this.camera.updateProjectionMatrix();
    }

    if (this.shakeAmount > 0.004) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmount;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmount;
      this.shakeAmount *= Math.pow(0.08, dt);
    } else {
      this.shakeAmount = 0;
    }
    this.camera.lookAt(this.camCurrentLook);
  }

  animateIdleActors(t, umpireSignal = 'idle') {
    if (this.keeper) animateCricketer(this.keeper, 'keeper_idle', t);
    if (this.umpire) animateCricketer(this.umpire, 'umpire_signal', t, { signal: umpireSignal });
    if (this.legUmpire) animateCricketer(this.legUmpire, 'umpire_signal', t, { signal: 'idle' });
    this.fielders.forEach((f, idx) => {
      if (f.state === 'idle') {
        f.root.position.lerp(f.homePos, 0.04);
        animateCricketer(f, 'field_idle', t + idx * 0.41);
      }
    });
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.renderer.dispose();
  }
}
