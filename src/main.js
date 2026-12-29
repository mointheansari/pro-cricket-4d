import './ui/style.css';
import * as THREE from 'three';
import { TEAMS, PITCH_TYPES, TIME_MODES, GRAPHICS_PRESETS } from './core/teams.js';
import { audio } from './core/audio.js';
import { pickCommentary } from './core/commentary.js';
import {
  FIELD,
  DELIVERY_TYPES,
  computeDeliveryPhysics,
  resolveBatHit,
  describeShotName,
  evaluateLBW,
} from './core/physics.js';
import { chooseAIDelivery, chooseAIShot } from './core/ai.js';
import { CricketEngine } from './scene/engine.js';
import { animateCricketer } from './scene/playerModel.js';

// Safe native Android WebView bridge wrapper
const Android = {
  vibrate(ms = 35) {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.vibrate === 'function') {
        window.AndroidBridge.vibrate(ms);
      } else if (navigator.vibrate) {
        navigator.vibrate(ms);
      }
    } catch {
      // Ignore on unsupported devices
    }
  },
};

const $ = (id) => document.getElementById(id);

class ProCricketGame {
  constructor() {
    this.engine = new CricketEngine($('canvas-wrap'));

    // Match configuration
    this.userTeam = TEAMS[0];
    this.oppTeam = TEAMS[1];
    this.totalOvers = 2;
    this.timeMode = 'night';
    this.pitchKey = 'balanced';
    this.difficulty = 'pro';

    // Core state machine
    this.phase = 'MENU'; // MENU | TOSS | READY_BALL | BOWL_METER | RUNUP | BALL_FLIGHT | BALL_IN_PLAY | WICKET_CELEB | BOUNDARY_CELEB | REPLAY | INNINGS_BREAK | MATCH_OVER
    this.paused = false;
    this.inningsNum = 1;
    this.targetScore = null;
    this.battingTeam = this.userTeam;
    this.bowlingTeam = this.oppTeam;
    this.userIsBatting = true;

    // Live innings stats
    this.inningsData = [null, null];
    this.cur = null;

    // Active ball physics & animation
    this.ballPos = new THREE.Vector3(0.95, 1.25, -18.8);
    this.ballVel = new THREE.Vector3();
    this.delivery = null;
    this.ballHasBounced = false;
    this.ballBouncedBeforeRope = false;
    this.ballHitByBat = false;
    this.ballImpactPoint = null;
    this.ballFlightTime = 0;
    this.idealHitTime = 0.55;
    this.runupTimer = 0;
    this.releaseZ = -9.9;
    this.swingAttempted = false;
    this.swingAnimTimer = 0;
    this.swingAnimState = { active: false, progress: 0, shotType: 'ground', aimAngle: 0, footwork: 'front' };
    this.umpireSignal = 'idle';
    this.postBallTimer = 0;
    this.inPlayTimer = 0;
    this.pendingOutcome = null;
    this.ballThrownBack = false;
    this.chasingFielder = null;
    this.hitShotDistance = 0;
    this.runsThisBall = 0;
    this.runningBetweenWickets = false;
    this.runTargetSwap = false;
    this.runProgress = 0;

    // Bowling player controls
    this.selectedDelivery = 'fast';
    this.bowlTarget = { x: -0.08, z: 4.5 };
    this.bowlMeterActive = false;
    this.bowlMeterVal = 0;
    this.bowlMeterDir = 1;
    this.isDraggingPitch = false;

    // Batting player controls
    this.aimAngle = -0.58; // Default stylish cover drive
    this.footwork = 'front';
    this.wheelDragging = false;

    // Replay recording buffer
    this.recordedFrames = [];
    this.replayIdx = 0;
    this.replayOrbit = 0;
    this.phaseBeforeReplay = 'READY_BALL';

    // v2.0 broadcast state
    this.introProgress = 0;
    this.lastShotName = '';
    this.strikerEmotion = 'idle';
    this.pendingStartUserBats = true;
    this.thunderTimer = 9;

    // Field preset cycling
    this.fieldPresets = ['balanced', 'attacking', 'defensive'];
    this.fieldIdx = 0;

    this._initUI();
    this._bindInputs();
    this.engine.spawnTeams(
      this.userTeam,
      this.oppTeam,
      this.userTeam.players[0],
      this.userTeam.players[1],
      this.oppTeam.players[7]
    );

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame((now) => this.loop(now));

    // Hardware Android Back Button hook
    window.onAndroidBack = () => {
      if (this.phase === 'REPLAY') {
        this.endReplay();
        return;
      }
      if (this.phase !== 'MENU' && this.phase !== 'TOSS' && this.phase !== 'INNINGS_BREAK' && this.phase !== 'MATCH_OVER') {
        this.togglePause();
      }
    };
  }

  _initUI() {
    const selUser = $('sel-user-team');
    const selOpp = $('sel-opp-team');
    TEAMS.forEach((t, i) => {
      const o1 = new Option(`${t.name} (${t.rating})`, t.id, false, i === 0);
      const o2 = new Option(`${t.name} (${t.rating})`, t.id, false, i === 1);
      selUser.add(o1);
      selOpp.add(o2);
    });

    selUser.addEventListener('change', () => {
      this.userTeam = TEAMS.find((t) => t.id === selUser.value) || TEAMS[0];
      if (this.oppTeam.id === this.userTeam.id) {
        this.oppTeam = TEAMS.find((t) => t.id !== this.userTeam.id);
        selOpp.value = this.oppTeam.id;
      }
      this._previewTeamsOnMenu();
    });
    selOpp.addEventListener('change', () => {
      this.oppTeam = TEAMS.find((t) => t.id === selOpp.value) || TEAMS[1];
      if (this.oppTeam.id === this.userTeam.id) {
        this.userTeam = TEAMS.find((t) => t.id !== this.oppTeam.id);
        selUser.value = this.userTeam.id;
      }
      this._previewTeamsOnMenu();
    });
    $('sel-time').addEventListener('change', (e) => {
      this.timeMode = e.target.value;
      this.engine.rebuildAtmosphere(this.timeMode, this.pitchKey);
    });
    $('sel-pitch').addEventListener('change', (e) => {
      this.pitchKey = e.target.value;
      this.engine.stadium.setPitchColor(PITCH_TYPES[this.pitchKey].color);
    });
    $('sel-gfx').addEventListener('change', (e) => {
      const preset = GRAPHICS_PRESETS[e.target.value];
      this.engine.applyGraphicsPreset(preset);
    });
    $('sel-overs').addEventListener('change', (e) => {
      this.totalOvers = parseInt(e.target.value, 10) || 2;
    });
    $('sel-diff').addEventListener('change', (e) => {
      this.difficulty = e.target.value;
    });

    this._updateWheelVisual();
  }

  _previewTeamsOnMenu() {
    this.engine.spawnTeams(
      this.userTeam,
      this.oppTeam,
      this.userTeam.players[0],
      this.userTeam.players[1],
      this.oppTeam.players[7]
    );
  }

  _bindInputs() {
    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });

    // Menu & Modals
    $('btn-play').addEventListener('click', () => {
      audio.uiClick();
      this.openToss();
    });
    $('btn-skip-intro').addEventListener('click', () => {
      audio.uiClick();
      this.finishIntroAndStart();
    });
    $('btn-heads').addEventListener('click', () => this.resolveToss('heads'));
    $('btn-tails').addEventListener('click', () => this.resolveToss('tails'));
    $('btn-choose-bat').addEventListener('click', () => this.startIntro(true));
    $('btn-choose-bowl').addEventListener('click', () => this.startIntro(false));

    $('btn-sum-next').addEventListener('click', () => {
      audio.uiClick();
      if (this.phase === 'INNINGS_BREAK') {
        this.startSecondInnings();
      } else {
        this.openToss();
      }
    });
    $('btn-sum-menu').addEventListener('click', () => this.returnToMenu());

    $('btn-pause').addEventListener('click', () => this.togglePause());
    $('btn-resume').addEventListener('click', () => this.togglePause(false));
    $('btn-restart').addEventListener('click', () => {
      this.togglePause(false);
      this.openToss();
    });
    $('btn-quit').addEventListener('click', () => {
      this.togglePause(false);
      this.returnToMenu();
    });

    $('btn-cam').addEventListener('click', () => {
      audio.uiClick();
      const mode = this.engine.cycleCamera();
      $('btn-cam').textContent = `CAM: ${mode.slice(0, 3).toUpperCase()}`;
      this._showToast(`${mode.toUpperCase()} 4D CAM`);
    });

    $('btn-cam-reset').addEventListener('click', () => {
      audio.uiClick();
      this.engine.resetOrbit();
      this._showToast('4D CAMERA RESET');
    });

    $('btn-sound').addEventListener('click', () => {
      audio.setEnabled(!audio.enabled);
      $('btn-sound').textContent = audio.enabled ? 'SFX' : 'MUTE';
    });

    $('btn-field').addEventListener('click', () => {
      audio.uiClick();
      this.fieldIdx = (this.fieldIdx + 1) % this.fieldPresets.length;
      const preset = this.fieldPresets[this.fieldIdx];
      this.engine.setFieldPreset(preset);
      $('btn-field').textContent = 'FLD: ' + preset.slice(0, 3).toUpperCase();
      this._showToast(preset.toUpperCase() + ' FIELD');
    });

    $('btn-replay').addEventListener('click', () => this.startReplay());
    $('btn-skip-replay').addEventListener('click', () => this.endReplay());

    // Batting footwork
    $('btn-front').addEventListener('click', () => this.setFootwork('front'));
    $('btn-back').addEventListener('click', () => this.setFootwork('back'));

    // Batting action buttons
    const triggerShot = (type) => {
      if (this.phase === 'READY_BALL' || this.phase === 'RUNUP' || this.phase === 'BALL_FLIGHT') {
        this.attemptBatShot(type);
      }
    };
    $('btn-loft').addEventListener('pointerdown', (e) => { e.preventDefault(); triggerShot('loft'); });
    $('btn-ground').addEventListener('pointerdown', (e) => { e.preventDefault(); triggerShot('ground'); });
    $('btn-defend').addEventListener('pointerdown', (e) => { e.preventDefault(); triggerShot('defend'); });

    $('btn-run').addEventListener('click', () => this.callExtraRun());
    $('btn-cancel-run').addEventListener('click', () => {
      this.runningBetweenWickets = false;
      $('run-controls').classList.add('hidden');
      this._showToast('SAFE IN CREASE');
    });

    // 360° Shot direction wheel
    const wheel = $('shot-wheel');
    const updateWheelFromPoint = (clientX, clientY) => {
      const rect = wheel.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      if (Math.hypot(dx, dy) > 4) {
        this.aimAngle = Math.atan2(dx, -dy);
        this._updateWheelVisual();
      }
    };
    wheel.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.wheelDragging = true;
      wheel.setPointerCapture(e.pointerId);
      updateWheelFromPoint(e.clientX, e.clientY);
    });
    wheel.addEventListener('pointermove', (e) => {
      if (!this.wheelDragging) return;
      updateWheelFromPoint(e.clientX, e.clientY);
    });
    wheel.addEventListener('pointerup', () => { this.wheelDragging = false; });
    wheel.addEventListener('pointercancel', () => { this.wheelDragging = false; });

    // Bowling delivery pills
    document.querySelectorAll('.del-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.uiClick();
        document.querySelectorAll('.del-pill').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.selectedDelivery = btn.dataset.del;
        this.bowlTarget.z = DELIVERY_TYPES[this.selectedDelivery].lengthZ;
        this._updateLengthReadout();
      });
    });

    // Bowl release / power meter button
    $('btn-bowl').addEventListener('click', () => {
      if (this.userIsBatting) return;
      if (this.phase === 'READY_BALL') {
        this.startBowlMeter();
      } else if (this.phase === 'BOWL_METER') {
        this.lockBowlMeterAndRunup();
      }
    });

    // Interactive 4D Camera Orbit + Pinch-Zoom + Pitch Drag Target on 3D Canvas!
    const canvas = this.engine.renderer.domElement;
    let orbitDragging = false;
    let lastPX = 0;
    let lastPY = 0;
    let activeTouches = [];
    let lastPinchDist = 0;

    const movePitchTarget = (e) => {
      const pt = this.engine.screenToPitch(e.clientX, e.clientY);
      if (pt) {
        this.bowlTarget.x = pt.x;
        this.bowlTarget.z = pt.z;
        this._updateLengthReadout();
      }
    };
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.userIsBatting && this.phase === 'READY_BALL' && e.button === 0) {
        const pt = this.engine.screenToPitch(e.clientX, e.clientY);
        if (pt && Math.abs(pt.x) <= 1.25 && pt.z >= -3 && pt.z <= 9.6) {
          this.isDraggingPitch = true;
          movePitchTarget(e);
          return;
        }
      }
      // Otherwise drag smoothly orbits the 4D camera!
      orbitDragging = true;
      lastPX = e.clientX;
      lastPY = e.clientY;
    });
    canvas.addEventListener('pointermove', (e) => {
      if (this.isDraggingPitch && !this.userIsBatting && this.phase === 'READY_BALL') {
        movePitchTarget(e);
      } else if (orbitDragging) {
        const dx = e.clientX - lastPX;
        const dy = e.clientY - lastPY;
        lastPX = e.clientX;
        lastPY = e.clientY;
        this.engine.adjustOrbit(-dx * 0.006, dy * 0.0045);
      }
    });
    window.addEventListener('pointerup', () => {
      this.isDraggingPitch = false;
      orbitDragging = false;
    });
    canvas.addEventListener('dblclick', () => this.engine.resetOrbit());
    canvas.addEventListener('wheel', (e) => {
      this.engine.adjustZoom(e.deltaY * 0.0008);
    }, { passive: true });
    // Two-finger pinch-to-zoom on Android touchscreens
    canvas.addEventListener('touchstart', (e) => {
      activeTouches = Array.from(e.touches);
      if (activeTouches.length === 2) {
        lastPinchDist = Math.hypot(
          activeTouches[0].clientX - activeTouches[1].clientX,
          activeTouches[0].clientY - activeTouches[1].clientY
        );
      }
    }, { passive: true });
    canvas.addEventListener('touchmove', (e) => {
      if (e.touches.length === 2) {
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        if (lastPinchDist > 0) {
          this.engine.adjustZoom((lastPinchDist - d) * 0.004);
        }
        lastPinchDist = d;
      }
    }, { passive: true });
    canvas.addEventListener('touchend', () => { lastPinchDist = 0; }, { passive: true });

    // Desktop keyboard support (super convenient for testing & PC play too!)
    window.addEventListener('keydown', (e) => {
      if (this.phase === 'MENU' || this.phase === 'TOSS') return;
      const k = e.key.toLowerCase();
      if (k === 'c') $('btn-cam').click();
      if (k === 'p' || k === 'escape') this.togglePause();
      if (k === 'q') this.setFootwork('front');
      if (k === 'e') this.setFootwork('back');

      if (this.userIsBatting) {
        if (k === 'arrowleft' || k === 'a') { this.aimAngle = Math.max(-2.6, this.aimAngle - 0.25); this._updateWheelVisual(); }
        if (k === 'arrowright' || k === 'd') { this.aimAngle = Math.min(2.6, this.aimAngle + 0.25); this._updateWheelVisual(); }
        if (k === 'arrowup' || k === 'w') { this.aimAngle = 0; this._updateWheelVisual(); }
        if (k === 'arrowdown' || k === 's') { this.aimAngle = this.aimAngle >= 0 ? 2.1 : -2.1; this._updateWheelVisual(); }
        if (k === ' ') { e.preventDefault(); triggerShot('loft'); }
        if (k === 'j' || k === 'enter') { triggerShot('ground'); }
        if (k === 'k') { triggerShot('defend'); }
        if (k === 'r') { this.callExtraRun(); }
      } else {
        if (k === 'arrowleft' || k === 'a') { this.bowlTarget.x = Math.max(-1.15, this.bowlTarget.x - 0.14); this._updateLengthReadout(); }
        if (k === 'arrowright' || k === 'd') { this.bowlTarget.x = Math.min(1.15, this.bowlTarget.x + 0.14); this._updateLengthReadout(); }
        if (k === 'arrowup' || k === 'w') { this.bowlTarget.z = Math.max(-2.5, this.bowlTarget.z - 0.6); this._updateLengthReadout(); }
        if (k === 'arrowdown' || k === 's') { this.bowlTarget.z = Math.min(9.3, this.bowlTarget.z + 0.6); this._updateLengthReadout(); }
        if (k === ' ' || k === 'enter') {
          e.preventDefault();
          $('btn-bowl').click();
        }
      }
    });
  }

  setFootwork(mode) {
    this.footwork = mode;
    $('btn-front').classList.toggle('active', mode === 'front');
    $('btn-back').classList.toggle('active', mode === 'back');
    audio.uiClick();
  }

  _updateWheelVisual() {
    const knob = $('wheel-knob');
    if (knob) {
      const radius = 32;
      const kx = Math.sin(this.aimAngle) * radius;
      const ky = -Math.cos(this.aimAngle) * radius;
      knob.style.transform = `translate(${kx}px, ${ky}px)`;
    }
    const readout = $('aim-readout');
    if (readout) {
      readout.textContent = describeShotName(this.aimAngle, 'ground');
    }
  }

  _updateLengthReadout() {
    const z = this.bowlTarget.z;
    let txt = 'GOOD LENGTH';
    if (z >= 7.8) txt = 'YORKER';
    else if (z >= 5.2) txt = 'FULL LENGTH';
    else if (z >= 2.2) txt = 'GOOD LENGTH';
    else if (z >= -0.5) txt = 'SHORT';
    else txt = 'BOUNCER';
    if (Math.abs(this.bowlTarget.x) > 0.92) txt += ' • WIDE';
    $('length-readout').textContent = txt;
  }

  openToss() {
    this.phase = 'TOSS';
    $('menu-screen').classList.add('hidden');
    $('summary-screen').classList.add('hidden');
    $('intro-overlay').classList.add('hidden');
    $('top-bar').classList.add('hidden');
    $('scorebug').classList.add('hidden');
    $('commentary-bar').classList.add('hidden');
    $('controls-layer').classList.add('hidden');
    $('toss-screen').classList.remove('hidden');
    $('toss-title').textContent = 'CALL THE COIN';
    $('toss-call-btns').classList.remove('hidden');
    $('toss-choice-btns').classList.add('hidden');
    $('toss-result-text').textContent = `${this.userTeam.name} vs ${this.oppTeam.name} • ${this.totalOvers} Over Match`;
    const pRep = PITCH_TYPES[this.pitchKey]?.report || '';
    const wRep = TIME_MODES[this.timeMode]?.report || '';
    $('toss-pitch-box').textContent = `PITCH: ${pRep}  •  WEATHER: ${wRep}`;
    $('coin-visual').classList.remove('spinning');
  }

  resolveToss(call) {
    audio.uiClick();
    $('toss-call-btns').classList.add('hidden');
    const coin = $('coin-visual');
    coin.classList.add('spinning');

    const result = Math.random() < 0.5 ? 'heads' : 'tails';
    const userWon = call === result;

    setTimeout(() => {
      coin.classList.remove('spinning');
      coin.textContent = result === 'heads' ? 'H' : 'T';
      if (userWon) {
        $('toss-title').textContent = 'YOU WON THE TOSS!';
        $('toss-result-text').textContent = `It's ${result.toUpperCase()}. Choose to Bat or Bowl first.`;
        $('toss-choice-btns').classList.remove('hidden');
      } else {
        const oppBatsFirst = Math.random() < 0.5;
        $('toss-title').textContent = `${this.oppTeam.code} WON THE TOSS`;
        $('toss-result-text').textContent = `${this.oppTeam.name} elected to ${oppBatsFirst ? 'BAT' : 'BOWL'} first.`;
        setTimeout(() => this.startIntro(!oppBatsFirst), 1500);
      }
    }, 860);
  }

  startIntro(userBatsFirst) {
    this.pendingStartUserBats = userBatsFirst;
    this.phase = 'INTRO';
    this.introProgress = 0;
    $('menu-screen').classList.add('hidden');
    $('toss-screen').classList.add('hidden');
    $('intro-overlay').classList.remove('hidden');
    $('intro-matchup').textContent = `${this.userTeam.code} vs ${this.oppTeam.code}`;
    $('intro-report').textContent = `${PITCH_TYPES[this.pitchKey].name} Pitch • ${TIME_MODES[this.timeMode].name} • ${this.totalOvers} Overs`;
    const xi = this.userTeam.players.slice(0, 11).map((p) => p.name.split(' ').pop()).join(' • ');
    $('intro-xi').textContent = `${this.userTeam.code} XI: ${xi}`;
    this.engine.rebuildAtmosphere(this.timeMode, this.pitchKey);
    this._previewTeamsOnMenu();
    audio.crowdRoar(0.8, 3.0);
  }

  finishIntroAndStart() {
    $('intro-overlay').classList.add('hidden');
    this.startMatch(this.pendingStartUserBats);
  }

  _createInningsState(batTeam, bowlTeam) {
    return {
      batTeam,
      bowlTeam,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      extras: 0,
      partRuns: 0,
      partBalls: 0,
      fow: [],
      overBalls: [],
      strikerIdx: 0,
      nonStrikerIdx: 1,
      nextBatIdx: 2,
      bowlerIdx: 7,
      batStats: batTeam.players.map((p) => ({ name: p.name, r: 0, b: 0, f4: 0, s6: 0, out: false, howOut: 'not out' })),
      bowlStats: bowlTeam.players.map((p) => ({ name: p.name, balls: 0, r: 0, w: 0 })),
    };
  }

  startMatch(userBatsFirst) {
    audio.uiClick();
    $('menu-screen').classList.add('hidden');
    $('summary-screen').classList.add('hidden');
    $('pause-screen').classList.add('hidden');
    $('toss-screen').classList.add('hidden');
    $('intro-overlay').classList.add('hidden');
    $('top-bar').classList.remove('hidden');
    $('scorebug').classList.remove('hidden');
    $('commentary-bar').classList.remove('hidden');
    $('controls-layer').classList.remove('hidden');

    this.inningsNum = 1;
    this.targetScore = null;
    this.userIsBatting = userBatsFirst;
    this.battingTeam = userBatsFirst ? this.userTeam : this.oppTeam;
    this.bowlingTeam = userBatsFirst ? this.oppTeam : this.userTeam;

    this.inningsData = [this._createInningsState(this.battingTeam, this.bowlingTeam), null];
    this.cur = this.inningsData[0];

    this.engine.rebuildAtmosphere(this.timeMode, this.pitchKey);
    const chosenCam = $('sel-cam-mode')?.value || 'umpire';
    this.engine.cameraMode = chosenCam;
    this.engine.resetOrbit();
    $('btn-cam').textContent = `CAM: ${this.engine.cameraMode.slice(0, 3).toUpperCase()}`;
    $('pitch-pill').textContent = PITCH_TYPES[this.pitchKey].name;
    this._setCommentary(
      this.timeMode === 'rain'
        ? pickCommentary('RAIN')
        : `${this.battingTeam.name} vs ${this.bowlingTeam.name} is underway! Live action from the stadium.`
    );
    this._setupDeliveryEntities();
    this._updateHUD();
    this._prepareNextBall();
  }

  startSecondInnings() {
    $('summary-screen').classList.add('hidden');
    $('top-bar').classList.remove('hidden');
    $('scorebug').classList.remove('hidden');
    $('controls-layer').classList.remove('hidden');

    this.inningsNum = 2;
    this.targetScore = this.inningsData[0].runs + 1;
    this.userIsBatting = !this.userIsBatting;
    this.battingTeam = this.userIsBatting ? this.userTeam : this.oppTeam;
    this.bowlingTeam = this.userIsBatting ? this.oppTeam : this.userTeam;
    const chosenCam = $('sel-cam-mode')?.value || 'umpire';
    this.engine.cameraMode = chosenCam;
    this.engine.resetOrbit();
    $('btn-cam').textContent = `CAM: ${this.engine.cameraMode.slice(0, 3).toUpperCase()}`;

    this.inningsData[1] = this._createInningsState(this.battingTeam, this.bowlingTeam);
    this.cur = this.inningsData[1];

    this._setupDeliveryEntities();
    this._updateHUD();
    this._showBanner(`TARGET ${this.targetScore}`, `${this.battingTeam.code} NEED ${this.targetScore} IN ${this.totalOvers * 6} BALLS`, '#38bdf8', 2.4);
    this._prepareNextBall();
  }

  _setupDeliveryEntities() {
    const p1 = this.battingTeam.players[this.cur.strikerIdx];
    const p2 = this.battingTeam.players[this.cur.nonStrikerIdx];
    const bw = this.bowlingTeam.players[this.cur.bowlerIdx];
    this.engine.spawnTeams(this.battingTeam, this.bowlingTeam, p1, p2, bw);
  }

  _prepareNextBall() {
    this.phase = 'READY_BALL';
    this.umpireSignal = 'idle';
    this.ballHasBounced = false;
    this.ballBouncedBeforeRope = false;
    this.ballHitByBat = false;
    this.ballImpactPoint = null;
    this.swingAttempted = false;
    this.swingAnimState.active = false;
    this.ballThrownBack = false;
    this.chasingFielder = null;
    this.runningBetweenWickets = false;
    this.runsThisBall = 0;
    this.pendingOutcome = null;
    this.bowlMeterActive = false;

    this.engine.stadium.resetWicket(this.engine.stadium.strikerWicket);
    this.engine.stadium.resetWicket(this.engine.stadium.bowlerWicket);
    this.engine.resetFieldersToHome();
    this.engine.clearHawkEye();
    this.engine.resetBallPosition();

    const nextBowlerStyle = this.bowlingTeam.players[this.cur.bowlerIdx]?.style;
    const isNextSpin = nextBowlerStyle === 'SPIN';
    this.bowlerStartZ = isNextSpin ? -15.2 : -24.0;
    if (this.engine.bowler) {
      this.engine.bowler.root.position.set(0.96, 0, this.bowlerStartZ);
      if (this.engine.bowler.heldBall) this.engine.bowler.heldBall.visible = true;
    }
    const isLeft = this.battingTeam.players[this.cur.strikerIdx]?.style === 'LHB';
    if (this.engine.striker) {
      this.engine.striker.root.position.set(isLeft ? 0.55 : -0.55, 0, FIELD.HALF_PITCH - 1.15);
      this.engine.striker.root.rotation.y = Math.PI;
    }
    if (this.engine.nonStriker) {
      this.engine.nonStriker.root.position.set(1.35, 0, -FIELD.HALF_PITCH + 1.1);
      this.engine.nonStriker.root.rotation.y = 0;
    }

    $('run-controls').classList.add('hidden');
    $('timing-meter-wrap').classList.add('hidden');
    $('bowl-meter-wrap').classList.add('hidden');
    $('speed-gun').classList.add('hidden');
    $('batting-controls').classList.toggle('hidden', !this.userIsBatting);
    $('bowling-controls').classList.toggle('hidden', this.userIsBatting);

    if (this.userIsBatting) {
      this.aiPlan = chooseAIDelivery({
        bowlerStyle: nextBowlerStyle,
        difficulty: this.difficulty,
      });
      this.bowlTarget.x = this.aiPlan.targetX;
      this.bowlTarget.z = this.aiPlan.targetZ;
      setTimeout(() => {
        if (this.phase === 'READY_BALL' && !this.paused && this.userIsBatting) {
          this.startRunup(this.aiPlan);
        }
      }, 1350);
    } else {
      $('btn-bowl-text').textContent = 'BOWL';
      $('btn-bowl-sub').textContent = 'SET POWER';
      this._updateLengthReadout();
    }

    this._updateHUD();
  }

  startBowlMeter() {
    this.phase = 'BOWL_METER';
    this.bowlMeterActive = true;
    this.bowlMeterVal = 0;
    this.bowlMeterDir = 1;
    $('bowl-meter-wrap').classList.remove('hidden');
    $('btn-bowl-text').textContent = 'RELEASE!';
    $('btn-bowl-sub').textContent = 'HIT GREEN ZONE';
    audio.uiClick();
  }

  lockBowlMeterAndRunup() {
    this.bowlMeterActive = false;
    $('bowl-meter-wrap').classList.add('hidden');
    // Peak accuracy around 0.80
    const accuracy = Math.max(0.42, 1 - Math.abs(this.bowlMeterVal - 0.8) * 1.65);
    const plan = {
      deliveryType: this.selectedDelivery,
      targetX: this.bowlTarget.x,
      targetZ: this.bowlTarget.z,
      accuracy,
      swingDir: Math.random() < 0.5 ? 1 : -1,
      spinDir: Math.random() < 0.5 ? 1 : -1,
    };
    this._showToast(accuracy > 0.84 ? 'PERFECT RELEASE!' : accuracy > 0.65 ? 'GOOD LINE' : 'LOOSE BALL');
    this.startRunup(plan);
  }

  startRunup(plan) {
    this.phase = 'RUNUP';
    this.runupTimer = 0;
    this.recordedFrames = [];
    this.delivery = computeDeliveryPhysics({
      releasePos: { x: 0.72, y: 2.02, z: this.releaseZ },
      targetX: plan.targetX,
      targetZ: plan.targetZ,
      deliveryType: plan.deliveryType,
      accuracy: plan.accuracy,
      pitchCfg: PITCH_TYPES[this.pitchKey],
      swingDir: plan.swingDir,
      spinDir: plan.spinDir,
    });
    // Pre-plan AI batting if user is bowling
    if (!this.userIsBatting) {
      const ballsLeft = Math.max(1, this.totalOvers * 6 - this.cur.legalBalls);
      const reqRate = this.targetScore ? ((this.targetScore - this.cur.runs) / ballsLeft) * 6 : 7.5;
      this.aiBatPlan = chooseAIShot({
        delivery: this.delivery,
        batsmanSkill: this.battingTeam.players[this.cur.strikerIdx].bat,
        difficulty: this.difficulty,
        reqRate,
      });
    }
    this.engine.clearTrail();
  }

  releaseBall() {
    this.phase = 'BALL_FLIGHT';
    this.ballFlightTime = 0;
    this.ballHasBounced = false;
    this.ballPos.set(0.72, 2.02, this.releaseZ);
    this.ballVel.set(this.delivery.vx, this.delivery.vy, this.delivery.vz);
    if (this.engine.bowler && this.engine.bowler.heldBall) {
      this.engine.bowler.heldBall.visible = false;
    }

    // Approximate time to reach batter crease (z = 8.91)
    const distZ = (FIELD.HALF_PITCH - 1.15) - this.releaseZ;
    this.idealHitTime = distZ / Math.max(10, this.delivery.vz);

    $('speed-val').textContent = String(this.delivery.kph);
    $('speed-gun').classList.remove('hidden');
    if (this.userIsBatting) {
      $('timing-meter-wrap').classList.remove('hidden');
    }
  }

  attemptBatShot(shotType) {
    if (this.swingAttempted || !this.userIsBatting) return;
    if (this.phase !== 'BALL_FLIGHT' && this.phase !== 'RUNUP') return;

    this.swingAttempted = true;
    this.swingAnimState = {
      active: true,
      progress: 0,
      shotType,
      aimAngle: this.aimAngle,
      footwork: this.footwork,
    };

    if (this.phase !== 'BALL_FLIGHT') {
      // Way too early (swung during run-up)
      this._showToast('TOO EARLY!');
      return;
    }

    const timingError = this.ballFlightTime - this.idealHitTime;
    const batsman = this.battingTeam.players[this.cur.strikerIdx];
    const outcome = resolveBatHit({
      timingError,
      shotType,
      aimAngle: this.aimAngle,
      footwork: this.footwork,
      ballPos: this.ballPos,
      ballVel: this.ballVel,
      batsmanSkill: batsman.bat,
      isLeftHand: batsman.style === 'LHB',
    });

    this._applyShotOutcome(outcome);
  }

  _applyShotOutcome(outcome) {
    $('timing-meter-wrap').classList.add('hidden');
    if (!outcome.hit) {
      this._showToast(outcome.label || 'MISSED!');
      return;
    }

    this.ballHitByBat = true;
    this.lastShotName = outcome.shotName || '';
    this.ballBouncedBeforeRope = false;
    this.ballVel.set(outcome.vx, outcome.vy, outcome.vz);
    this.ballPos.z = Math.min(this.ballPos.z, FIELD.HALF_PITCH - 1.0);
    this.phase = 'BALL_IN_PLAY';
    this.inPlayTimer = 0;

    audio.batHit(outcome.quality);
    Android.vibrate(outcome.quality > 0.7 ? 55 : 28);
    this.engine.triggerShake(outcome.quality > 0.75 ? 0.24 : 0.1);
    this.engine.spawnDust(this.ballPos, 8, 0xfef08a);

    this._showToast(`${outcome.label} • ${outcome.shotName}`);

    // Start realistic running between wickets if grounded or inside field
    if (!outcome.isEdge && outcome.vy < 14) {
      this.runningBetweenWickets = true;
      this.runProgress = 0;
    }
    if (this.userIsBatting) {
      $('run-controls').classList.remove('hidden');
    }
  }

  callExtraRun() {
    if (this.phase !== 'BALL_IN_PLAY' || !this.userIsBatting) return;
    if (!this.runningBetweenWickets) {
      this.runningBetweenWickets = true;
      this.runProgress = 0;
      this._showToast('PUSHING FOR RUN!');
    }
  }

  _checkStumpCollision() {
    const zDiff = Math.abs(this.ballPos.z - FIELD.HALF_PITCH);
    if (zDiff < 0.22 && this.ballPos.y < FIELD.STUMP_HEIGHT + 0.04 && Math.abs(this.ballPos.x) < FIELD.STUMP_HALF_WIDTH + 0.07) {
      return true;
    }
    return false;
  }

  _setCommentary(text) {
    const el = $('comm-text');
    if (el) el.textContent = text;
  }

  _endBall(result) {
    const batStat = this.cur.batStats[this.cur.strikerIdx];
    const bwlStat = this.cur.bowlStats[this.cur.bowlerIdx];

    if (result.type === 'WIDE') {
      this.cur.runs += 1;
      this.cur.extras += 1;
      this.cur.partRuns += 1;
      bwlStat.r += 1;
      this.cur.overBalls.push('Wd');
      this.umpireSignal = 'WIDE';
      this._showBanner('WIDE BALL', '+1 EXTRA', '#38bdf8', 1.6);
      this._setCommentary(pickCommentary('WIDE'));
      this.engine.stadium.updateScoreboard({ banner: 'WIDE!', bannerColor: '#38bdf8' });
    } else if (result.type === 'WICKET') {
      this.cur.wickets += 1;
      this.cur.legalBalls += 1;
      batStat.b += 1;
      batStat.out = true;
      batStat.howOut = result.howOut || 'bowled';
      this.cur.fow.push(`${this.cur.runs}/${this.cur.wickets} (${batStat.name})`);
      this.cur.partRuns = 0;
      this.cur.partBalls = 0;
      bwlStat.balls += 1;
      bwlStat.w += 1;
      this.cur.overBalls.push('W');
      this.umpireSignal = 'OUT';
      this.strikerEmotion = 'disappointed';
      this.engine.stadium.setCrowdExcitement(1.0);
      audio.stumpRattle();
      Android.vibrate(110);
      this._showBanner('OUT!', result.label || 'CLEAN BOWLED', '#ef4444', 2.4);
      const commKey = result.howOut === 'lbw' ? 'WICKET_LBW' : result.howOut?.startsWith('c ') ? 'WICKET_CAUGHT' : 'WICKET_BOWLED';
      this._setCommentary(pickCommentary(commKey));
      this.engine.stadium.updateScoreboard({ banner: 'WICKET!', bannerColor: '#ef4444' });
      this.phase = 'WICKET_CELEB';
    } else if (result.type === 'SIX') {
      this.cur.runs += 6;
      this.cur.legalBalls += 1;
      this.cur.partRuns += 6;
      this.cur.partBalls += 1;
      batStat.r += 6;
      batStat.b += 1;
      batStat.s6 += 1;
      bwlStat.balls += 1;
      bwlStat.r += 6;
      this.cur.overBalls.push('6');
      this.umpireSignal = 'SIX';
      this.strikerEmotion = 'bat_raise';
      this.engine.stadium.setCrowdExcitement(1.0);
      audio.boundarySting(true);
      Android.vibrate(95);
      const distM = Math.max(72, Math.round(this.hitShotDistance + 18));
      this._showBanner('SIX!', `${this.lastShotName || 'MASSIVE HIT'} • ${distM}m`, '#facc15', 2.5);
      this._setCommentary(pickCommentary('SIX', { shotName: this.lastShotName }));
      this.engine.spawnConfettiBurst(this.ballPos, 54);
      this.engine.stadium.updateScoreboard({ banner: 'SIX!!', bannerColor: '#facc15' });
      this.phase = 'BOUNDARY_CELEB';
    } else if (result.type === 'FOUR') {
      this.cur.runs += 4;
      this.cur.legalBalls += 1;
      this.cur.partRuns += 4;
      this.cur.partBalls += 1;
      batStat.r += 4;
      batStat.b += 1;
      batStat.f4 += 1;
      bwlStat.balls += 1;
      bwlStat.r += 4;
      this.cur.overBalls.push('4');
      this.umpireSignal = 'FOUR';
      this.strikerEmotion = 'bat_raise';
      this.engine.stadium.setCrowdExcitement(0.75);
      audio.boundarySting(false);
      Android.vibrate(65);
      this._showBanner('FOUR!', this.lastShotName || 'CRACKING BOUNDARY', '#38bdf8', 2.1);
      this._setCommentary(pickCommentary('FOUR', { shotName: this.lastShotName }));
      this.engine.stadium.updateScoreboard({ banner: 'FOUR!', bannerColor: '#38bdf8' });
      this.phase = 'BOUNDARY_CELEB';
    } else {
      const r = result.runs || 0;
      this.cur.runs += r;
      this.cur.legalBalls += 1;
      this.cur.partRuns += r;
      this.cur.partBalls += 1;
      batStat.r += r;
      batStat.b += 1;
      bwlStat.balls += 1;
      bwlStat.r += r;
      this.cur.overBalls.push(r === 0 ? '•' : String(r));
      this.strikerEmotion = r === 0 && !this.ballHitByBat ? 'disappointed' : 'idle';
      this._setCommentary(pickCommentary(r === 0 ? 'DOT' : 'RUNS'));
      if (r % 2 === 1) {
        const tmp = this.cur.strikerIdx;
        this.cur.strikerIdx = this.cur.nonStrikerIdx;
        this.cur.nonStrikerIdx = tmp;
      }
      if (r > 0) this._showToast(`${r} RUN${r > 1 ? 'S' : ''}`);
      this.phase = 'BOUNDARY_CELEB';
    }

    $('run-controls').classList.add('hidden');
    $('timing-meter-wrap').classList.add('hidden');
    this.postBallTimer = result.type === 'SIX' || result.type === 'WICKET' ? 2.8 : 2.1;
    this.pendingOutcome = result;
    this._updateHUD();

    if (result.type === 'WICKET' && this.cur.wickets < 10 && this.cur.nextBatIdx < 11) {
      this.cur.strikerIdx = this.cur.nextBatIdx++;
    }
  }

  _advanceAfterPostBall() {
    const allOut = this.cur.wickets >= 10;
    const oversDone = this.cur.legalBalls >= this.totalOvers * 6;
    const chased = this.targetScore !== null && this.cur.runs >= this.targetScore;

    if (chased || allOut || oversDone) {
      if (this.inningsNum === 1) {
        this._showSummary(true);
      } else {
        this._showSummary(false);
      }
      return;
    }

    if (this.cur.legalBalls > 0 && this.cur.legalBalls % 6 === 0 && this.cur.overBalls.length > 0 && this.pendingOutcome?.type !== 'WIDE') {
      const tmp = this.cur.strikerIdx;
      this.cur.strikerIdx = this.cur.nonStrikerIdx;
      this.cur.nonStrikerIdx = tmp;
      this.cur.overBalls = [];
      this.cur.bowlerIdx = 6 + ((this.cur.bowlerIdx - 6 + 1) % 5);
      this._showBanner('END OF OVER', `${this.bowlingTeam.players[this.cur.bowlerIdx].name} TO BOWL`, '#e2e8f0', 1.6);
      this._setupDeliveryEntities();
    } else if (this.pendingOutcome?.type === 'WICKET') {
      this._setupDeliveryEntities();
    }

    this._prepareNextBall();
  }

  _calcPOTM() {
    let best = { name: 'R. Sharma', score: -1, line: '' };
    this.inningsData.forEach((inn) => {
      if (!inn) return;
      inn.batStats.forEach((b) => {
        const sc = b.r + b.s6 * 3 + b.f4;
        if (sc > best.score) best = { name: b.name, score: sc, line: `${b.r}(${b.b})` };
      });
      inn.bowlStats.forEach((w) => {
        const sc = w.w * 28 - w.r * 0.5;
        if (sc > best.score) best = { name: w.name, score: sc, line: `${w.w}-${w.r}` };
      });
    });
    return best;
  }

  _showSummary(isBreak) {
    this.phase = isBreak ? 'INNINGS_BREAK' : 'MATCH_OVER';
    $('top-bar').classList.add('hidden');
    $('controls-layer').classList.add('hidden');
    $('commentary-bar').classList.add('hidden');
    $('summary-screen').classList.remove('hidden');

    if (isBreak) {
      const target = this.cur.runs + 1;
      $('sum-kicker').textContent = 'INNINGS BREAK';
      $('sum-title').textContent = `${this.battingTeam.code} ${this.cur.runs}/${this.cur.wickets} (${this._fmtOvers(this.cur.legalBalls)})`;
      $('sum-sub').textContent = `${this.bowlingTeam.name} need ${target} runs in ${this.totalOvers * 6} balls`;
      $('btn-sum-next').textContent = 'START 2ND INNINGS';
      $('potm-badge').classList.add('hidden');
    } else {
      const i1 = this.inningsData[0];
      const i2 = this.inningsData[1];
      let title = 'MATCH TIED!';
      let sub = `${i1.batTeam.code} ${i1.runs}/${i1.wickets} vs ${i2.batTeam.code} ${i2.runs}/${i2.wickets}`;
      if (i2.runs > i1.runs) {
        title = `${i2.batTeam.name.toUpperCase()} WON!`;
        sub = `Won by ${10 - i2.wickets} wickets (${this.totalOvers * 6 - i2.legalBalls} balls left)`;
      } else if (i1.runs > i2.runs) {
        title = `${i1.batTeam.name.toUpperCase()} WON!`;
        sub = `Won by ${i1.runs - i2.runs} runs`;
      }
      const potm = this._calcPOTM();
      $('sum-kicker').textContent = 'POST-MATCH PRESENTATION CEREMONY';
      $('sum-title').textContent = title;
      $('sum-sub').textContent = sub;
      $('potm-badge').textContent = `PLAYER OF THE MATCH: ${potm.name.toUpperCase()} (${potm.line})`;
      $('potm-badge').classList.remove('hidden');
      $('btn-sum-next').textContent = 'PLAY AGAIN';
      this.engine.spawnConfettiBurst(new THREE.Vector3(0, 6, 0), 75);
      audio.crowdRoar(1.5, 3.6);
    }

    const renderInningsCard = (inn) => {
      if (!inn) return '';
      const batRows = inn.batStats
        .filter((b) => b.b > 0 || b.out)
        .map((b) => {
          const sr = b.b > 0 ? Math.round((b.r / b.b) * 100) : 0;
          return `<tr><td>${b.name} <small style="color:#94a3b8">${b.out ? b.howOut : '*'}</small></td><td><b>${b.r}</b></td><td>${b.b}</td><td>${b.f4}</td><td>${b.s6}</td><td>${sr}</td></tr>`;
        })
        .join('');
      const bwlRows = inn.bowlStats
        .filter((w) => w.balls > 0)
        .map((w) => {
          const econ = ((w.r / w.balls) * 6).toFixed(1);
          return `<tr><td>${w.name}</td><td>${this._fmtOvers(w.balls)}</td><td>${w.r}</td><td><b>${w.w}</b></td><td>${econ}</td></tr>`;
        })
        .join('');
      const fowStr = inn.fow.length ? `<div style="font-size:10px;color:#94a3b8;margin-bottom:6px">FOW: ${inn.fow.join(' • ')}</div>` : '';
      return `
        <div style="font-weight:900;color:#facc15;font-size:12px;margin:4px 0">${inn.batTeam.name.toUpperCase()} — ${inn.runs}/${inn.wickets} (${this._fmtOvers(inn.legalBalls)}) • Extras: ${inn.extras}</div>
        <table class="sc-table"><thead><tr><th>BATTER</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead><tbody>${batRows || '<tr><td colspan="6">No balls faced</td></tr>'}</tbody></table>
        ${fowStr}
        <table class="sc-table"><thead><tr><th>BOWLER</th><th>O</th><th>R</th><th>W</th><th>ECON</th></tr></thead><tbody>${bwlRows}</tbody></table>
      `;
    };
    $('scorecard-wrap').innerHTML = renderInningsCard(this.inningsData[0]) + renderInningsCard(this.inningsData[1]);
  }

  startReplay() {
    if (this.recordedFrames.length < 10) {
      this._showToast('NO REPLAY YET');
      return;
    }
    this.phaseBeforeReplay = this.phase;
    this.phase = 'REPLAY';
    this.replayIdx = 0;
    this.replayOrbit = 0.4;
    $('replay-bar').classList.remove('hidden');
    $('controls-layer').classList.add('hidden');
    const pts = this.recordedFrames.map((f) => new THREE.Vector3(f.x, f.y, f.z));
    this.engine.showHawkEyePath(pts, this.ballImpactPoint);
  }

  endReplay() {
    if (this.phase !== 'REPLAY') return;
    $('replay-bar').classList.add('hidden');
    this.engine.clearHawkEye();
    this.phase = this.phaseBeforeReplay === 'BALL_FLIGHT' ? 'READY_BALL' : this.phaseBeforeReplay;
    $('controls-layer').classList.remove('hidden');
  }

  togglePause(forceVal) {
    this.paused = typeof forceVal === 'boolean' ? forceVal : !this.paused;
    $('pause-screen').classList.toggle('hidden', !this.paused);
  }

  returnToMenu() {
    this.phase = 'MENU';
    this.paused = false;
    $('top-bar').classList.add('hidden');
    $('scorebug').classList.add('hidden');
    $('controls-layer').classList.add('hidden');
    $('summary-screen').classList.add('hidden');
    $('pause-screen').classList.add('hidden');
    $('replay-bar').classList.add('hidden');
    $('intro-overlay').classList.add('hidden');
    $('commentary-bar').classList.add('hidden');
    $('menu-screen').classList.remove('hidden');
    this.engine.clearHawkEye();
    this._previewTeamsOnMenu();
  }

  _fmtOvers(balls) {
    return `${Math.floor(balls / 6)}.${balls % 6}`;
  }

  _updateHUD() {
    if (!this.cur) return;
    const bt = this.battingTeam;
    const bw = this.bowlingTeam;
    $('phase-badge').textContent = this.inningsNum === 1 ? '1ST INN' : '2ND INN';
    const pp = $('partnership-pill');
    if (pp) pp.textContent = `P'SHIP ${this.cur.partRuns}(${this.cur.partBalls})`;
    $('sb-bat-code').textContent = bt.code;
    $('sb-vs').textContent = `vs ${bw.code}`;
    $('sb-score').textContent = `${this.cur.runs}/${this.cur.wickets}`;
    $('sb-overs').textContent = `(${this._fmtOvers(this.cur.legalBalls)})`;

    const fc = bt.flagColors || ['#0f4c9c', '#ffffff', '#f97316'];
    $('sb-flag').style.background = `linear-gradient(180deg, ${fc[0]} 33%, ${fc[1]} 33%, ${fc[1]} 66%, ${fc[2]} 66%)`;

    const b1 = this.cur.batStats[this.cur.strikerIdx];
    const b2 = this.cur.batStats[this.cur.nonStrikerIdx];
    $('sb-b1-name').textContent = `${b1.name}*`;
    $('sb-b1-stat').textContent = `${b1.r}(${b1.b})`;
    $('sb-b2-name').textContent = b2.name;
    $('sb-b2-stat').textContent = `${b2.r}(${b2.b})`;

    const bl = this.cur.bowlStats[this.cur.bowlerIdx];
    $('sb-bwl-name').textContent = bl.name;
    $('sb-bwl-stat').textContent = `${bl.w}-${bl.r}`;

    const overEl = $('sb-over-balls');
    overEl.innerHTML = this.cur.overBalls
      .slice(-6)
      .map((val) => {
        const cls = val === '6' ? 'six' : val === '4' ? 'four' : val === 'W' ? 'wkt' : val === 'Wd' ? 'extra' : '';
        return `<span class="ball-dot ${cls}">${val}</span>`;
      })
      .join('');

    const crr = this.cur.legalBalls > 0 ? ((this.cur.runs / this.cur.legalBalls) * 6).toFixed(2) : '0.00';
    $('sb-rate').textContent = `CRR ${crr}`;
    if (this.targetScore !== null) {
      const remRuns = Math.max(0, this.targetScore - this.cur.runs);
      const remBalls = Math.max(0, this.totalOvers * 6 - this.cur.legalBalls);
      $('sb-target').textContent = `NEED ${remRuns} OFF ${remBalls}`;
    } else {
      $('sb-target').textContent = `${this.totalOvers} OV MATCH`;
    }

    if (this.phase !== 'BOUNDARY_CELEB' && this.phase !== 'WICKET_CELEB') {
      this.engine.stadium.updateScoreboard({
        title: `${bt.code} vs ${bw.code} • ${this.inningsNum === 1 ? '1ST' : '2ND'} INN`,
        score: `${bt.code} ${this.cur.runs}/${this.cur.wickets}`,
        sub: `OV ${this._fmtOvers(this.cur.legalBalls)}  •  CRR ${crr}`,
      });
    }
  }

  _showToast(text) {
    const el = $('timing-toast');
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.add('hidden'), 1250);
  }

  _showBanner(title, sub, colorHex = '#facc15', secs = 2.0) {
    const el = $('event-banner');
    $('banner-title').textContent = title;
    $('banner-title').style.color = colorHex;
    $('banner-sub').textContent = sub;
    el.querySelector('.banner-inner').style.borderColor = colorHex;
    el.classList.remove('hidden');
    clearTimeout(this._bannerTimer);
    this._bannerTimer = setTimeout(() => el.classList.add('hidden'), secs * 1000);
  }

  loop(now) {
    this.rafId = requestAnimationFrame((n) => this.loop(n));
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.paused) {
      this.engine.render();
      return;
    }

    const t = now * 0.001;

    // Ambient thunder rumble during rain weather
    if (this.timeMode === 'rain' && this.phase !== 'MENU') {
      this.thunderTimer -= dt;
      if (this.thunderTimer <= 0) {
        this.thunderTimer = 10 + Math.random() * 14;
        audio.playThunder();
      }
    }

    // 1. Update Phase Logic
    if (this.phase === 'INTRO') {
      this.introProgress += dt * 0.24;
      if (this.introProgress >= 1.0) {
        this.finishIntroAndStart();
      }
    }

    if (this.phase === 'BOWL_METER' && this.bowlMeterActive) {
      this.bowlMeterVal += this.bowlMeterDir * dt * 1.45;
      if (this.bowlMeterVal >= 1) { this.bowlMeterVal = 1; this.bowlMeterDir = -1; }
      if (this.bowlMeterVal <= 0) { this.bowlMeterVal = 0; this.bowlMeterDir = 1; }
      $('bowl-cursor').style.left = `${(this.bowlMeterVal * 100).toFixed(1)}%`;
    }

    if (this.phase === 'RUNUP') {
      this.runupTimer += dt;
      const isSpin = Boolean(this.delivery.isSpin);
      const runDur = isSpin ? 1.95 : 3.40;
      const startZ = isSpin ? -15.2 : -24.0;
      const p = Math.min(1, this.runupTimer / runDur);
      // Smooth athletic acceleration curve (walk -> jog -> sprint!)
      const moveP = p < 0.25 ? p * 0.45 : 0.1125 + Math.pow((p - 0.25) / 0.75, 1.38) * 0.8875;
      if (this.engine.bowler) {
        const bz = startZ + (this.releaseZ - startZ) * moveP;
        this.engine.bowler.root.position.set(0.96 - moveP * 0.24, 0, bz);
        if (isSpin) {
          if (p < 0.56) {
            animateCricketer(this.engine.bowler, 'bowl_walk', t);
          } else if (p < 0.78) {
            animateCricketer(this.engine.bowler, 'bowl_gather', t, { progress: (p - 0.56) / 0.22 });
          } else {
            animateCricketer(this.engine.bowler, 'bowl_action', t, { progress: (p - 0.78) / 0.22, isSpin: true });
          }
        } else {
          if (p < 0.25) {
            animateCricketer(this.engine.bowler, 'bowl_walk', t);
          } else if (p < 0.72) {
            const spd = 6.2 + ((p - 0.25) / 0.47) * 4.4;
            animateCricketer(this.engine.bowler, 'run', t, { speed: spd });
          } else if (p < 0.86) {
            animateCricketer(this.engine.bowler, 'bowl_gather', t, { progress: (p - 0.72) / 0.14 });
          } else {
            animateCricketer(this.engine.bowler, 'bowl_action', t, { progress: (p - 0.86) / 0.14, isSpin: false });
          }
        }
      }
      if (this.engine.striker) {
        if (p < 0.65) {
          animateCricketer(this.engine.striker, 'bat_idle', t);
        } else {
          animateCricketer(this.engine.striker, 'bat_backlift', t, { progress: (p - 0.65) / 0.35 });
        }
      }
      if (p >= 1) {
        this.releaseBall();
      }
    }

    if (this.phase === 'BALL_FLIGHT') {
      this.ballFlightTime += dt;
      // Air drag & swing Magnus acceleration
      if (!this.ballHasBounced) {
        this.ballVel.x += this.delivery.swingAccel * dt;
      }
      this.ballVel.y -= FIELD.GRAVITY * dt;
      this.ballPos.addScaledVector(this.ballVel, dt);

      // Pitch bounce!
      if (this.ballPos.y <= FIELD.BALL_RADIUS && this.ballVel.y < 0) {
        this.ballPos.y = FIELD.BALL_RADIUS;
        this.ballVel.y = Math.abs(this.ballVel.y) * this.delivery.restitution;
        if (!this.ballHasBounced) {
          this.ballHasBounced = true;
          this.ballImpactPoint = this.ballPos.clone();
          // Seam / Spin sharp turn off pitch!
          this.ballVel.x += this.delivery.spinTurn;
          audio.pitchBounce();
          this.engine.spawnDust(this.ballPos, 10, 0xd6c29d);
        }
      }

      // Record frame for Hawk-Eye replay
      this.recordedFrames.push({ x: this.ballPos.x, y: this.ballPos.y, z: this.ballPos.z });
      this.engine.updateBallVisual(this.ballPos, this.ballVel, dt, this.delivery.isSpin ? 0x38bdf8 : 0xfef08a);

      // Update live batting timing bar
      if (this.userIsBatting) {
        const pct = Math.max(0, Math.min(100, (this.ballFlightTime / (this.idealHitTime * 1.38)) * 100));
        $('timing-cursor').style.left = `${pct}%`;
      }

      // AI Batting decision trigger right near ideal hit window
      if (!this.userIsBatting && !this.swingAttempted && this.aiBatPlan && !this.aiBatPlan.leave) {
        if (this.ballFlightTime >= this.idealHitTime + (this.aiBatPlan.timingError || 0)) {
          this.swingAttempted = true;
          this.swingAnimState = {
            active: true,
            progress: 0,
            shotType: this.aiBatPlan.shotType,
            aimAngle: this.aiBatPlan.aimAngle,
            footwork: this.aiBatPlan.footwork,
          };
          const out = resolveBatHit({
            timingError: this.aiBatPlan.timingError,
            shotType: this.aiBatPlan.shotType,
            aimAngle: this.aiBatPlan.aimAngle,
            footwork: this.aiBatPlan.footwork,
            ballPos: this.ballPos,
            ballVel: this.ballVel,
            batsmanSkill: this.battingTeam.players[this.cur.strikerIdx].bat,
            isLeftHand: this.battingTeam.players[this.cur.strikerIdx].style === 'LHB',
          });
          this._applyShotOutcome(out);
        }
      }

      // Check LBW (if batter missed & ball hits pads in line with stumps!)
      if (this.phase === 'BALL_FLIGHT' && !this.ballHitByBat && !this.delivery.isWide) {
        const lbw = evaluateLBW(this.ballPos, this.ballVel, this.ballImpactPoint);
        if (lbw && lbw.isOut) {
          const pts = this.recordedFrames.map((f) => new THREE.Vector3(f.x, f.y, f.z));
          pts.push(new THREE.Vector3(lbw.projX, Math.max(0.06, lbw.projY), FIELD.HALF_PITCH));
          this.engine.showHawkEyePath(pts, this.ballImpactPoint);
          this.engine.triggerShake(0.28);
          this._endBall({ type: 'WICKET', howOut: 'lbw', label: 'LBW! THREE REDS' });
        }
      }

      // Check Bowled!
      if (this.phase === 'BALL_FLIGHT' && this._checkStumpCollision()) {
        this.engine.stadium.breakWicket(this.engine.stadium.strikerWicket, this.ballVel);
        this.engine.spawnDust(this.ballPos, 18, 0xef4444);
        this.engine.triggerShake(0.32);
        this._endBall({ type: 'WICKET', howOut: 'bowled', label: 'CLEAN BOWLED!' });
      } else if (this.phase === 'BALL_FLIGHT' && this.ballPos.z > FIELD.HALF_PITCH + 2.8) {
        // Ball passed batter into wicketkeeper's gloves
        audio.catchPop();
        if (this.delivery.isWide) {
          this._endBall({ type: 'WIDE' });
        } else {
          this._endBall({ type: 'DOT', runs: 0 });
        }
      }
    }

    if (this.phase === 'BALL_IN_PLAY') {
      this.inPlayTimer += dt;
      // Aerodynamic drag & gravity
      this.ballVel.y -= FIELD.GRAVITY * dt;
      this.ballVel.x *= Math.pow(0.92, dt);
      this.ballVel.z *= Math.pow(0.92, dt);
      this.ballPos.addScaledVector(this.ballVel, dt);

      // Outfield grass bounce & rolling friction
      if (this.ballPos.y <= FIELD.BALL_RADIUS) {
        this.ballPos.y = FIELD.BALL_RADIUS;
        if (Math.abs(this.ballVel.y) > 1.2) {
          this.ballVel.y = Math.abs(this.ballVel.y) * 0.52;
          this.ballBouncedBeforeRope = true;
          this.engine.spawnDust(this.ballPos, 5, 0x3f8f45);
        } else {
          this.ballVel.y = 0;
          this.ballVel.x *= Math.pow(0.38, dt);
          this.ballVel.z *= Math.pow(0.38, dt);
        }
      }

      this.recordedFrames.push({ x: this.ballPos.x, y: this.ballPos.y, z: this.ballPos.z });
      this.engine.updateBallVisual(this.ballPos, this.ballVel, dt, 0xfacc15);

      const radialDist = Math.hypot(this.ballPos.x, this.ballPos.z);
      this.hitShotDistance = radialDist;

      // Boundary detection (SIX vs FOUR)
      if (!this.ballThrownBack && radialDist >= FIELD.BOUNDARY_RADIUS) {
        if (!this.ballBouncedBeforeRope && this.ballPos.y > 0.25) {
          this._endBall({ type: 'SIX' });
        } else {
          this._endBall({ type: 'FOUR' });
        }
      }

      // Batters sprinting between the wickets!
      if (this.runningBetweenWickets && this.engine.striker && this.engine.nonStriker) {
        this.runProgress += dt * 0.55;
        const p = Math.min(1, this.runProgress);
        const startZ1 = this.runTargetSwap ? -FIELD.HALF_PITCH + 1.15 : FIELD.HALF_PITCH - 1.15;
        const endZ1 = this.runTargetSwap ? FIELD.HALF_PITCH - 1.15 : -FIELD.HALF_PITCH + 1.15;
        this.engine.striker.root.position.z = startZ1 + (endZ1 - startZ1) * p;
        this.engine.striker.root.rotation.y = endZ1 > startZ1 ? 0 : Math.PI;
        this.engine.nonStriker.root.position.z = endZ1 + (startZ1 - endZ1) * p;
        this.engine.nonStriker.root.rotation.y = startZ1 > endZ1 ? 0 : Math.PI;
        animateCricketer(this.engine.striker, 'run', t, { speed: 9.2 });
        animateCricketer(this.engine.nonStriker, 'run', t, { speed: 9.2 });
        if (p >= 1) {
          this.runsThisBall += 1;
          this.runTargetSwap = !this.runTargetSwap;
          this.runningBetweenWickets = false;
          this.runProgress = 0;
          this._showToast(`${this.runsThisBall} RUN${this.runsThisBall > 1 ? 'S' : ''}!`);
        }
      }

      // Fielder chase & catch/intercept AI!
      if (!this.ballThrownBack && this.engine.fielders.length > 0 && this.inPlayTimer > 0.22) {
        if (!this.chasingFielder) {
          let best = this.engine.fielders[0];
          let bestD = Infinity;
          this.engine.fielders.forEach((f) => {
            const d = Math.hypot(f.root.position.x - this.ballPos.x, f.root.position.z - this.ballPos.z);
            if (d < bestD) { bestD = d; best = f; }
          });
          this.chasingFielder = best;
        }
        const f = this.chasingFielder;
        f.state = 'chase';
        const dx = this.ballPos.x - f.root.position.x;
        const dz = this.ballPos.z - f.root.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.9) {
          const runSpd = 8.4;
          f.root.position.x += (dx / dist) * runSpd * dt;
          f.root.position.z += (dz / dist) * runSpd * dt;
          f.root.lookAt(this.ballPos.x, 0, this.ballPos.z);
          animateCricketer(f, 'run', t, { speed: 8.6 });
        } else if (this.ballPos.y < 2.25) {
          if (!this.ballBouncedBeforeRope && this.inPlayTimer > 0.35 && this.ballPos.y > 0.38) {
            // SPECTACULAR CATCH!
            audio.catchPop();
            animateCricketer(f, 'dive', t, { dir: 1 });
            this._endBall({ type: 'WICKET', howOut: `c ${f.root.userData.role}`, label: 'CAUGHT OUT!' });
          } else {
            // Clean ground stop & return throw!
            this.ballThrownBack = true;
            this.ballVel.multiplyScalar(0);
            audio.catchPop();
            this._endBall({ type: 'RUNS', runs: Math.min(3, this.runsThisBall) });
          }
        }
      }

      // Safety end if ball rolls to complete stop
      if (this.phase === 'BALL_IN_PLAY' && (this.inPlayTimer > 4.6 || (this.ballVel.length() < 0.7 && this.inPlayTimer > 1.3))) {
        this._endBall({ type: 'RUNS', runs: Math.min(3, this.runsThisBall) });
      }
    }

    if (this.phase === 'WICKET_CELEB' || this.phase === 'BOUNDARY_CELEB') {
      this.postBallTimer -= dt;
      if (this.phase === 'WICKET_CELEB') {
        if (this.engine.bowler) animateCricketer(this.engine.bowler, 'celebrate', t);
        this.engine.fielders.slice(0, 3).forEach((f, idx) => animateCricketer(f, 'celebrate', t + idx * 0.25));
      }
      if (this.postBallTimer <= 0) {
        this._advanceAfterPostBall();
      }
    }

    if (this.phase === 'REPLAY') {
      this.replayOrbit += dt * 0.65;
      this.replayIdx = (this.replayIdx + dt * 24) % Math.max(1, this.recordedFrames.length);
      const fr = this.recordedFrames[Math.floor(this.replayIdx)];
      if (fr) {
        this.ballPos.set(fr.x, fr.y, fr.z);
        this.engine.updateBallVisual(this.ballPos, { x: 0, y: 0, z: 1 }, dt, 0x38bdf8);
      }
    }

    // 2. Animate continuous 4D cricketer poses
    if (this.engine.striker && !this.runningBetweenWickets) {
      if (this.swingAnimState.active) {
        this.swingAnimState.progress += dt * 3.4;
        animateCricketer(this.engine.striker, 'bat_swing', t, this.swingAnimState);
        if (this.swingAnimState.progress >= 1.35) {
          this.swingAnimState.active = false;
        }
      } else if ((this.phase === 'BOUNDARY_CELEB' || this.phase === 'WICKET_CELEB') && this.strikerEmotion !== 'idle') {
        animateCricketer(this.engine.striker, this.strikerEmotion, t);
      } else if (this.phase !== 'RUNUP') {
        animateCricketer(this.engine.striker, 'bat_idle', t);
      }
    }
    if (this.engine.nonStriker && !this.runningBetweenWickets) {
      animateCricketer(this.engine.nonStriker, 'bat_idle', t + 0.8);
    }
    if (this.engine.bowler && this.phase !== 'RUNUP' && this.phase !== 'WICKET_CELEB') {
      if (this.phase === 'BALL_FLIGHT' && this.engine.bowler.root.position.z < -6.2) {
        const ftSpeed = this.delivery?.isSpin ? 1.8 : 4.2 * Math.max(0.25, 1 - this.ballFlightTime);
        this.engine.bowler.root.position.z += ftSpeed * dt;
        this.engine.bowler.root.position.x = Math.max(0.35, this.engine.bowler.root.position.x - 0.35 * dt);
        animateCricketer(this.engine.bowler, 'run', t, { speed: this.delivery?.isSpin ? 3.5 : 6.2 });
      } else {
        animateCricketer(this.engine.bowler, 'field_idle', t + 1.2);
      }
    }

    this.engine.animateIdleActors(t, this.umpireSignal);

    // 3. Visual Helpers (Pitch Target & Batting Aim Arrow)
    const showBowlMarker = !this.userIsBatting && (this.phase === 'READY_BALL' || this.phase === 'BOWL_METER');
    const showBatTelegraph = this.userIsBatting && this.phase === 'RUNUP' && this.runupTimer > 0.3;
    if (showBowlMarker || showBatTelegraph) {
      const col = this.bowlTarget.z >= 7.8 ? 0xef4444 : this.bowlTarget.z <= 0.5 ? 0xf59e0b : 0x22c55e;
      this.engine.setPitchMarker(true, this.bowlTarget.x, this.bowlTarget.z, col);
    } else {
      this.engine.setPitchMarker(false);
    }

    const showArrow = this.userIsBatting && (this.phase === 'READY_BALL' || this.phase === 'RUNUP');
    this.engine.setAimArrow(showArrow, this.aimAngle);

    // 4. Camera & Render
    const camParam = this.phase === 'INTRO' ? this.introProgress : this.replayOrbit;
    this.engine.applyGameplayCamera(this.phase, this.ballPos, camParam);
    this.engine.stepVisuals(dt);
    this.engine.render();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__CRICKET_GAME__ = new ProCricketGame();
});
