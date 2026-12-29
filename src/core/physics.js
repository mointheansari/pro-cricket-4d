export const FIELD = {
  PITCH_LENGTH: 20.12,        // 22 yards between stumps
  HALF_PITCH: 10.06,          // +Z = striker stumps, -Z = bowler stumps
  CREASE_DIST: 1.22,
  STUMP_HEIGHT: 0.71,
  STUMP_HALF_WIDTH: 0.115,
  BALL_RADIUS: 0.042,
  BOUNDARY_RADIUS: 64.0,
  CIRCLE_RADIUS: 27.5,
  GRAVITY: 9.81,
};

export const DELIVERY_TYPES = {
  fast:     { id: 'fast',     label: 'FAST',     minKph: 138, maxKph: 152, swing: 0.08,  spin: 0.0,  bounce: 1.08, lengthZ: 3.8,  isSpin: false },
  swing:    { id: 'swing',    label: 'SWING',    minKph: 128, maxKph: 141, swing: 0.92,  spin: 0.0,  bounce: 0.98, lengthZ: 5.6,  isSpin: false },
  revswing: { id: 'revswing', label: 'REV SWING',minKph: 136, maxKph: 149, swing: -1.15, spin: 0.18, bounce: 0.92, lengthZ: 7.4,  isSpin: false },
  bouncer:  { id: 'bouncer',  label: 'BOUNCER',  minKph: 136, maxKph: 148, swing: 0.05,  spin: 0.0,  bounce: 1.35, lengthZ: -1.6, isSpin: false },
  yorker:   { id: 'yorker',   label: 'YORKER',   minKph: 134, maxKph: 148, swing: 0.25,  spin: 0.0,  bounce: 0.65, lengthZ: 8.65, isSpin: false },
  offspin:  { id: 'offspin',  label: 'OFF SPIN', minKph: 80,  maxKph: 94,  swing: 0.0,   spin: 1.02, bounce: 0.96, lengthZ: 5.8,  isSpin: true },
  legspin:  { id: 'legspin',  label: 'LEG SPIN', minKph: 78,  maxKph: 91,  swing: 0.0,   spin: -1.1, bounce: 1.04, lengthZ: 5.4,  isSpin: true },
  googly:   { id: 'googly',   label: 'GOOGLY',   minKph: 81,  maxKph: 93,  swing: 0.0,   spin: 1.15, bounce: 0.98, lengthZ: 5.9,  isSpin: true },
  spin:     { id: 'spin',     label: 'SPIN',     minKph: 80,  maxKph: 94,  swing: 0.0,   spin: 0.95, bounce: 0.96, lengthZ: 5.8,  isSpin: true },
};

export function computeDeliveryPhysics({
  releasePos,
  targetX,
  targetZ,
  deliveryType,
  accuracy = 0.85,
  pitchCfg,
  swingDir = 1,
  spinDir = 1,
  isWet = false,
}) {
  const def = DELIVERY_TYPES[deliveryType] || DELIVERY_TYPES.fast;
  const kph = def.minKph + (def.maxKph - def.minKph) * (0.45 + accuracy * 0.55);
  const speedMs = (kph * 1000) / 3600;
  const wetFactor = isWet ? 0.94 : 1.0;
  // Tuned for authentic readable flight (~0.88s fast, ~0.98s swing, ~1.30s spin) while displaying real KPH!
  const simSpeed = speedMs * 0.50 * pitchCfg.speed * wetFactor;

  const spread = (1 - accuracy) * 0.58;
  const tx = targetX + (Math.random() * 2 - 1) * spread;
  const tz = Math.max(-3.0, Math.min(9.55, targetZ + (Math.random() * 2 - 1) * spread * 1.4));

  const dx = tx - releasePos.x;
  const dz = tz - releasePos.z;
  const horizDist = Math.hypot(dx, dz);

  const isSpin = Boolean(def.isSpin);
  const flightTime = Math.max(0.24, horizDist / (isSpin ? simSpeed * 0.82 : simSpeed));
  const grav = FIELD.GRAVITY;

  const vy = (0 - releasePos.y + 0.5 * grav * flightTime * flightTime) / flightTime;

  const wetSwingBoost = isWet && !isSpin ? 1.25 : 1.0;
  const swingAccel = def.swing * swingDir * wetSwingBoost * (isSpin ? 0 : 1.8 + pitchCfg.seam * 1.8);
  const vx = (dx - 0.5 * swingAccel * flightTime * flightTime) / flightTime;
  const vz = dz / flightTime;

  const baseTurnDir = def.id === 'legspin' ? -1 : def.id === 'googly' ? 1 : spinDir;
  const spinTurn = isSpin
    ? baseTurnDir * (2.6 + pitchCfg.spin * 4.4) * (isWet ? 0.72 : 1.0)
    : swingDir * (pitchCfg.seam * 1.7 + Math.abs(def.spin || 0));

  const restitution = Math.min(0.92, pitchCfg.bounce * def.bounce * (isWet ? 0.88 : 1.0));

  return {
    vx,
    vy,
    vz,
    kph: Math.round(kph),
    swingAccel,
    spinTurn,
    restitution,
    targetX: tx,
    targetZ: tz,
    deliveryType: def.id,
    deliveryLabel: def.label,
    isSpin,
    isWide: Math.abs(tx) > 0.92,
    isNoBall: accuracy < 0.45 && Math.random() < 0.16,
  };
}

export function resolveBatHit({
  timingError,
  shotType,     // 'defend' | 'ground' | 'loft'
  aimAngle,
  footwork,     // 'front' | 'back'
  ballPos,
  ballVel,
  batsmanSkill = 90,
  isLeftHand = false,
}) {
  const absErr = Math.abs(timingError);
  const perfectWindow = 0.058 + (batsmanSkill - 70) * 0.0005;
  const goodWindow = 0.15;
  const edgeWindow = 0.24;

  let footBonus = 1.0;
  if (ballPos.y > 1.05 && footwork === 'back') footBonus = 1.12;
  if (ballPos.y <= 0.85 && footwork === 'front') footBonus = 1.12;
  if (ballPos.y > 1.25 && footwork === 'front') footBonus = 0.86;

  if (absErr > edgeWindow) {
    return { hit: false, quality: 0, label: 'MISSED!' };
  }

  // Edge outcomes (inside / outside / top edge)
  if (absErr > goodWindow) {
    const edgeDir = isLeftHand ? -1 : 1;
    const isInside = timingError > 0 && Math.abs(aimAngle) > 0.4;
    const edgeSide = isInside ? -edgeDir : aimAngle >= 0 ? edgeDir : -edgeDir;
    const topEdge = Math.random() < 0.35;
    return {
      hit: true,
      isEdge: true,
      quality: 0.2,
      label: topEdge ? 'TOP EDGE!' : isInside ? 'INSIDE EDGE!' : 'OUTSIDE EDGE!',
      vx: edgeSide * (topEdge ? 4.2 : 8.2 + Math.random() * 5),
      vy: topEdge ? 14.8 + Math.random() * 4 : 2.8 + Math.random() * 3.5,
      vz: 6.2 + Math.random() * 5.0,
      shotName: topEdge ? 'TOP EDGE' : isInside ? 'INSIDE EDGE' : 'EDGE',
    };
  }

  const timingScore = Math.max(0.35, 1 - absErr / (goodWindow + 0.03));
  const powerFactor = (0.74 + (batsmanSkill / 100) * 0.36) * timingScore * footBonus;

  let baseSpeed = 16;
  let elevDeg = 6;
  const shotName = describeShotName(aimAngle, shotType, footwork);

  if (shotType === 'defend') {
    baseSpeed = 5.2 + timingScore * 4.4;
    elevDeg = 3 + Math.random() * 5;
  } else if (shotType === 'ground') {
    baseSpeed = 18.0 + 14.8 * powerFactor;
    elevDeg = 4 + Math.random() * 8.5;
  } else {
    baseSpeed = 21.5 + 17.0 * powerFactor;
    elevDeg = timingScore > 0.7 ? 29 + Math.random() * 11 : 41 + Math.random() * 13;
  }

  const timingDrift = timingError * (isLeftHand ? -1.4 : 1.4);
  const finalAngle = aimAngle - timingDrift;
  const elevRad = (elevDeg * Math.PI) / 180;

  const horizSpeed = baseSpeed * Math.cos(elevRad);
  const vx = Math.sin(finalAngle) * horizSpeed;
  const vz = -Math.cos(finalAngle) * horizSpeed;
  const vy = baseSpeed * Math.sin(elevRad) + Math.max(0, (ballVel.y || 0) * 0.12);

  let label = 'GOOD!';
  if (absErr <= perfectWindow) label = 'PERFECT!';
  else if (timingError < -perfectWindow) label = 'EARLY';
  else if (timingError > perfectWindow) label = 'LATE';

  return {
    hit: true,
    isEdge: false,
    quality: timingScore,
    label,
    shotName,
    vx,
    vy,
    vz,
  };
}

/**
 * Check LBW (Leg Before Wicket) using authentic ball-tracking line, height & pitch impact.
 */
export function evaluateLBW(ballPos, ballVel, impactPoint) {
  // Pads sit slightly in front of stumps
  if (Math.abs(ballPos.z - (FIELD.HALF_PITCH - 0.85)) > 0.45) return null;
  if (ballPos.y > 0.88 || Math.abs(ballPos.x) > 0.24) return null;

  // Project trajectory straight to stumps Z
  const dz = FIELD.HALF_PITCH - ballPos.z;
  const tToStump = dz / Math.max(4, ballVel.z);
  const projX = ballPos.x + ballVel.x * tToStump;
  const projY = ballPos.y + ballVel.y * tToStump - 0.5 * FIELD.GRAVITY * tToStump * tToStump;

  const pitchingOutsideLeg = impactPoint ? impactPoint.x > 0.26 : false;
  const impactInLine = Math.abs(ballPos.x) <= 0.16;
  const hittingStumps = Math.abs(projX) <= FIELD.STUMP_HALF_WIDTH + 0.03 && projY >= 0.02 && projY <= FIELD.STUMP_HEIGHT + 0.04;

  return {
    isOut: !pitchingOutsideLeg && impactInLine && hittingStumps,
    pitching: pitchingOutsideLeg ? 'OUTSIDE LEG' : Math.abs(impactPoint?.x || 0) <= 0.15 ? 'IN LINE' : 'OUTSIDE OFF',
    impact: impactInLine ? 'IN LINE' : 'OUTSIDE',
    wickets: hittingStumps ? 'HITTING' : 'MISSING',
    projX,
    projY,
  };
}

export function describeShotName(aimAngle, shotType, footwork = 'front') {
  const d = (aimAngle * 180) / Math.PI;
  const a = Math.abs(d);
  if (shotType === 'defend') {
    return footwork === 'back' ? 'BACK-FOOT DEF' : 'FRONT-FOOT DEF';
  }
  if (shotType === 'loft') {
    if (a < 20) return 'HELICOPTER SHOT';
    if (d < 0 && d > -72) return 'LOFTED COVER';
    if (d <= -72 && d > -120) return 'UPPERCUT';
    if (d <= -120) return 'RAMP SCOOP';
    if (d > 0 && d < 72) return 'SWEEP SIX';
    if (d >= 72 && d < 120) return 'HOOK SHOT';
    return 'PADDLE SCOOP';
  }
  if (a < 18) return 'STRAIGHT DRIVE';
  if (d < 0 && d > -65) return 'COVER DRIVE';
  if (d <= -65 && d > -108) return 'SQUARE DRIVE';
  if (d <= -108 && d > -142) return 'REVERSE SWEEP';
  if (d <= -142) return 'LATE CUT';
  if (d > 0 && d < 62) return 'FLICK SHOT';
  if (d >= 62 && d < 110) return 'PULL SHOT';
  if (d >= 110 && d < 145) return 'SWEEP SHOT';
  return 'LEG GLANCE';
}
