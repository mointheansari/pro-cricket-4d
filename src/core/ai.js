import { DELIVERY_TYPES } from './physics.js';

export function chooseAIDelivery({ bowlerStyle, difficulty, matchState }) {
  const isSpin = bowlerStyle === 'SPIN';
  const r = Math.random();
  let deliveryType = 'fast';

  if (isSpin) {
    deliveryType = 'spin';
  } else if (bowlerStyle === 'SWING') {
    if (r < 0.45) deliveryType = 'swing';
    else if (r < 0.72) deliveryType = 'fast';
    else if (r < 0.88) deliveryType = 'yorker';
    else deliveryType = 'bouncer';
  } else {
    if (r < 0.42) deliveryType = 'fast';
    else if (r < 0.62) deliveryType = 'swing';
    else if (r < 0.8) deliveryType = 'bouncer';
    else deliveryType = 'yorker';
  }

  const def = DELIVERY_TYPES[deliveryType];
  // Aim near stumps or corridor of uncertainty
  const lineBias = (Math.random() * 2 - 1) * (difficulty === 'legend' ? 0.34 : 0.48);
  const lengthJitter = (Math.random() * 2 - 1) * (deliveryType === 'yorker' ? 0.5 : 1.8);

  const accuracy =
    difficulty === 'amateur'
      ? 0.55 + Math.random() * 0.25
      : difficulty === 'pro'
      ? 0.72 + Math.random() * 0.22
      : 0.84 + Math.random() * 0.14;

  // Occasionally bowl a wide on amateur
  const wideChance = difficulty === 'amateur' ? 0.08 : difficulty === 'pro' ? 0.04 : 0.02;
  const targetX = Math.random() < wideChance ? (Math.random() < 0.5 ? -1.08 : 1.08) : lineBias - 0.08;
  const targetZ = Math.max(-2.4, Math.min(9.2, def.lengthZ + lengthJitter));

  return {
    deliveryType,
    targetX,
    targetZ,
    accuracy,
    swingDir: Math.random() < 0.5 ? 1 : -1,
    spinDir: Math.random() < 0.5 ? 1 : -1,
  };
}

export function chooseAIShot({ delivery, batsmanSkill, difficulty, reqRate }) {
  const agg = Math.min(0.95, 0.32 + Math.max(0, reqRate - 6) * 0.07 + (difficulty === 'legend' ? 0.18 : 0));
  const r = Math.random();

  let shotType = 'ground';
  if (delivery.isWide) {
    if (r < 0.45) return { leave: true };
  }
  if (r < agg * 0.55) shotType = 'loft';
  else if (r < 0.84) shotType = 'ground';
  else shotType = 'defend';

  // Pick realistic shot angle based on pitch line
  let aimAngle = 0;
  if (delivery.targetX < -0.15) {
    // Off side -> cut or cover drive
    aimAngle = -(0.55 + Math.random() * 0.95);
  } else if (delivery.targetX > 0.15) {
    // Leg side -> pull or flick
    aimAngle = 0.55 + Math.random() * 0.95;
  } else {
    aimAngle = (Math.random() * 2 - 1) * 1.1;
  }

  // Timing error based on difficulty & batter skill
  const maxErr =
    difficulty === 'amateur'
      ? 0.24
      : difficulty === 'pro'
      ? 0.165
      : 0.115;
  const skillScale = Math.max(0.65, 1.3 - batsmanSkill / 120);
  const timingError = (Math.random() * 2 - 1) * maxErr * skillScale;

  const footwork = delivery.targetZ < 2.2 ? 'back' : 'front';

  return {
    leave: false,
    shotType,
    aimAngle,
    timingError,
    footwork,
  };
}
