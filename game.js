const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const LOGICAL_WIDTH = 960;
const LOGICAL_HEIGHT = 540;
const ASPECT_RATIO = LOGICAL_WIDTH / LOGICAL_HEIGHT;

const LAYOUT = {
  hudHeight: 64,
  controlsHeight: 112,
  waterTop: 310,
};

function resizeCanvas() {
  const padding = 32;
  const availWidth = Math.max(320, window.innerWidth - padding);
  const availHeight = Math.max(180, window.innerHeight - padding);

  let displayWidth = availWidth;
  let displayHeight = displayWidth / ASPECT_RATIO;

  if (displayHeight > availHeight) {
    displayHeight = availHeight;
    displayWidth = displayHeight * ASPECT_RATIO;
  }

  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(LOGICAL_WIDTH * dpr);
  canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
  canvas.style.width = `${Math.floor(displayWidth)}px`;
  canvas.style.height = `${Math.floor(displayHeight)}px`;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const GLACIER_FLOES = [
  { x: 245, y: 365, baseY: 365, w: 42, h: 12, vx: 14, vy: 0, minX: 215, maxX: 290, phase: 0.2 },
  { x: 472, y: 382, baseY: 382, w: 48, h: 14, vx: -16, vy: 0, minX: 455, maxX: 520, phase: 1.7 },
  { x: 718, y: 368, baseY: 368, w: 40, h: 11, vx: 12, vy: 0, minX: 695, maxX: 760, phase: 3.1 },
];

const ICEBERGS = [
  { x: 252, y: 318, baseY: 318, vx: 9, minX: 220, maxX: 285, scale: 0.85, phase: 0.5, hazard: true },
  { x: 726, y: 314, baseY: 314, vx: -11, minX: 695, maxX: 758, scale: 1.0, phase: 2.2, hazard: true },
];

const CALVED_CHUNKS = [];
let calveTimer = 4.0;
const FROST_PARTICLES = Array.from({ length: 28 }, () => ({
  x: Math.random() * LOGICAL_WIDTH,
  y: Math.random() * LAYOUT.waterTop,
  r: 1 + Math.random() * 1.8,
  speed: 12 + Math.random() * 20,
}));

const ACOUSTIC_GATES = [
  { x: 252, y: 274, width: 54, height: 64, freqLabel: "C4", active: false, locked: true, openProgress: 0 },
  { x: 488, y: 278, width: 54, height: 64, freqLabel: "E4", active: false, locked: true, openProgress: 0 },
  { x: 726, y: 272, width: 54, height: 64, freqLabel: "G4", active: false, locked: true, openProgress: 0 },
];

const GRAVITY = 420;
const WATER_DRAG = 4.5;
const RIG_ACCEL = 680;
const ALIGNMENT_TOLERANCE = 24;

const CARILLON_RIGS = [
  {
    x: 105,
    y: 318,
    movable: false,
    bells: [
      { note: "C4", offsetX: -36, radius: 13, sway: 0 },
      { note: "D4", offsetX: -12, radius: 12, sway: 0 },
      { note: "E4", offsetX: 12, radius: 11, sway: 0 },
      { note: "G4", offsetX: 36, radius: 10, sway: 0 },
    ],
  },
  {
    x: 488,
    y: 366,
    baseY: 366,
    vx: 0,
    vy: 0,
    width: 76,
    height: 22,
    minX: 250,
    maxX: 730,
    movable: true,
    phase: 0.9,
    bells: [
      { note: "F4", offsetX: -18, radius: 11, sway: 0 },
      { note: "B4", offsetX: 18, radius: 10, sway: 0 },
    ],
  },
  {
    x: 862,
    y: 316,
    movable: false,
    bells: [
      { note: "A4", offsetX: -24, radius: 11, sway: 0 },
      { note: "C5", offsetX: 0, radius: 10, sway: 0 },
      { note: "D5", offsetX: 24, radius: 9, sway: 0 },
    ],
  },
];

const HARMONIC_CHORDS = [
  { name: "C5 Interval", notes: ["C4", "G4"] },
  { name: "C Major", notes: ["C4", "E4", "G4"] },
  { name: "D Minor", notes: ["D4", "F4", "A4"] },
  { name: "G Major", notes: ["G4", "B4", "D5"] },
  { name: "C5 Major7", notes: ["C4", "E4", "G4", "C5"] },
];

let currentLevel = 1; // 1 = Controlled Tutorial Room, 2 = Glacial Channels
let tutorialStep = 0; // 0 = teach bell striking, 1 = teach chord & gate unlocking

let lastTime = null;
let elapsedTime = 0;
let ambientTemp = -6.0; // Celsius (-12°C to +4°C)
let thermalPhase = "Contraction";
let thermalScale = 1.0;
let score = 0;
let hullIntegrity = 3;
let gameState = "menu"; // "menu" | "playing" | "paused" | "victory" | "gameover"
let successfulChords = 0;
let incorrectChords = 0;
let currentChordIndex = 0;
let recentStrikes = [];
let chordTimer = 0;
const CHORD_TIME_LIMIT = 6.0;
let hoveredBell = null;
let selectedBellIndex = 0;
let draggedRig = null;
let dragOffsetX = 0;
const activeRipples = [];
const floatingFeedbacks = [];
const keysDown = new Set();

const ALL_BELLS = [];
CARILLON_RIGS.forEach((rig) => {
  rig.bells.forEach((bell) => {
    bell.rig = rig;
    bell.x = rig.x + bell.offsetX;
    bell.y = rig.y - 68 + 14 + bell.radius * 0.8;
    bell.ringTimer = 0;
    ALL_BELLS.push(bell);
  });
});

const NOTE_FREQUENCIES = {
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
};

let audioCtx = null;

function playBellTone(note) {
  const freq = NOTE_FREQUENCIES[note];
  if (!freq) return;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }

  const now = audioCtx.currentTime;
  const masterGain = audioCtx.createGain();
  masterGain.gain.setValueAtTime(0.2, now);
  masterGain.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
  masterGain.connect(audioCtx.destination);

  // Fundamental tone
  const osc1 = audioCtx.createOscillator();
  osc1.type = "sine";
  osc1.frequency.setValueAtTime(freq, now);
  osc1.connect(masterGain);

  // Harmonic overtone (octave)
  const osc2 = audioCtx.createOscillator();
  const overtoneGain = audioCtx.createGain();
  osc2.type = "triangle";
  osc2.frequency.setValueAtTime(freq * 2, now);
  overtoneGain.gain.setValueAtTime(0.25, now);
  overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
  osc2.connect(overtoneGain);
  overtoneGain.connect(masterGain);

  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + 1.3);
  osc2.stop(now + 0.6);
}

function playChordAudio(notes) {
  notes.forEach((note, idx) => {
    setTimeout(() => playBellTone(note), idx * 70);
  });
}

function checkChordCompletion(note, x, y) {
  const target = HARMONIC_CHORDS[currentChordIndex];
  if (recentStrikes.length === 0 && currentLevel > 1) {
    chordTimer = CHORD_TIME_LIMIT;
  }
  recentStrikes.push(note);

  if (recentStrikes.length < target.notes.length) {
    return;
  }

  chordTimer = 0;
  const targetSet = new Set(target.notes);
  const strikeSet = new Set(recentStrikes);
  const isMatch =
    strikeSet.size === targetSet.size &&
    [...targetSet].every((n) => strikeSet.has(n));

  if (isMatch) {
    successfulChords += 1;
    const thermalBonus = ambientTemp < -4 ? 25 : 0;
    score += 50 + thermalBonus;
    playChordAudio(target.notes);
    floatingFeedbacks.push({
      x: LOGICAL_WIDTH / 2,
      y: LAYOUT.hudHeight + 28,
      text: thermalBonus > 0 ? `${target.name} +50 (Thermal +25)` : `${target.name} +50`,
      alpha: 1.3,
    });

    const nextLockedGate = ACOUSTIC_GATES.find((g) => g.locked);
    if (nextLockedGate) {
      nextLockedGate.locked = false;
      nextLockedGate.active = true;
      floatingFeedbacks.push({
        x: nextLockedGate.x,
        y: nextLockedGate.y - 16,
        text: "Gate Unlocked!",
        alpha: 1.3,
      });
    }

    currentChordIndex = (currentChordIndex + 1) % HARMONIC_CHORDS.length;
  } else {
    incorrectChords += 1;
    floatingFeedbacks.push({
      x,
      y: y - 28,
      text: "Dissonant",
      alpha: 1.0,
    });
  }

  recentStrikes = [];
}

function ringBell(bell) {
  if (!bell) return;
  bell.ringTimer = 0.85;
  activeRipples.push({ x: bell.x, y: bell.y, radius: bell.radius, alpha: 0.95 });
  floatingFeedbacks.push({
    x: bell.x,
    y: bell.y - bell.radius - 8,
    text: bell.note,
    alpha: 1.0,
  });
  playBellTone(bell.note);
  if (currentLevel === 1 && tutorialStep === 0) {
    tutorialStep = 1;
  }
  checkChordCompletion(bell.note, bell.x, bell.y);

  for (const gate of ACOUSTIC_GATES) {
    if (gate.freqLabel === bell.note) {
      gate.active = !gate.active;
      score += 10;
    }
  }
}

function getCanvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * LOGICAL_WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * LOGICAL_HEIGHT,
  };
}

function findBellAt(x, y) {
  for (const bell of ALL_BELLS) {
    const dx = x - bell.x;
    const dy = y - bell.y;
    if (Math.hypot(dx, dy) <= bell.radius + 10) {
      return bell;
    }
  }
  return null;
}

function findMovableRigAt(x, y) {
  for (const rig of CARILLON_RIGS) {
    if (!rig.movable) continue;
    if (Math.abs(x - rig.x) <= 46 && y >= rig.y - 12 && y <= rig.y + 18) {
      return rig;
    }
  }
  return null;
}

function checkRectCollision(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function getRigBounds(rig) {
  const halfW = (rig.width || 76) / 2;
  return {
    x: rig.x - halfW,
    y: rig.y - 8,
    w: halfW * 2,
    h: rig.height || 22,
  };
}

function resolveRigCollisions(rig, prevX) {
  const rigBox = getRigBounds(rig);

  // Collide with glacier platforms
  for (const platform of GLACIER_PLATFORMS) {
    if (checkRectCollision(rigBox, platform)) {
      rig.x = prevX;
      rig.vx *= -0.25;
      return;
    }
  }

  // Collide with icebergs (dangerous route-blocking obstacles)
  for (const berg of ICEBERGS) {
    const bergBox = {
      x: berg.x - 20 * berg.scale,
      y: berg.y - 16 * berg.scale,
      w: 40 * berg.scale,
      h: 36 * berg.scale,
    };
    if (checkRectCollision(rigBox, bergBox)) {
      rig.x = prevX;
      rig.vx = (rig.x < berg.x ? -1 : 1) * 95;
      rig.vy = -65;
      if (berg.hazard) {
        score = Math.max(0, score - 5);
        hullIntegrity = Math.max(0, hullIntegrity - 1);
        floatingFeedbacks.push({
          x: rig.x,
          y: rig.y - 24,
          text: "Ice Hazard! -1 Hull",
          alpha: 1.0,
        });
        if (hullIntegrity <= 0) {
          gameState = "gameover";
        }
      }
      return;
    }
  }

  // Collide with active calved ice chunks (dynamic route-blocking hazards)
  for (let i = CALVED_CHUNKS.length - 1; i >= 0; i--) {
    const chunk = CALVED_CHUNKS[i];
    const chunkBox = {
      x: chunk.x - chunk.radius,
      y: chunk.y - chunk.radius,
      w: chunk.radius * 2,
      h: chunk.radius * 2,
    };
    if (checkRectCollision(rigBox, chunkBox)) {
      rig.x = prevX;
      rig.vx = (rig.x < chunk.x ? -1 : 1) * 80;
      rig.vy = -50;
      CALVED_CHUNKS.splice(i, 1);
      hullIntegrity = Math.max(0, hullIntegrity - 1);
      score = Math.max(0, score - 5);
      floatingFeedbacks.push({
        x: rig.x,
        y: rig.y - 24,
        text: "Calved Ice! -1 Hull",
        alpha: 1.0,
      });
      if (hullIntegrity <= 0) {
        gameState = "gameover";
      }
      return;
    }
  }
}

function resolveFloeCollisions(floe, prevX) {
  const scaledW = floe.w * thermalScale;
  const scaledH = floe.h * thermalScale;
  const floeBox = {
    x: floe.x - scaledW * 0.5,
    y: floe.y - scaledH * 0.5,
    w: scaledW,
    h: scaledH,
  };

  for (const platform of GLACIER_PLATFORMS) {
    if (checkRectCollision(floeBox, platform)) {
      floe.x = prevX;
      floe.vx *= -1;
      return;
    }
  }

  for (const berg of ICEBERGS) {
    const bergBox = {
      x: berg.x - 20 * berg.scale,
      y: berg.y - 16 * berg.scale,
      w: 40 * berg.scale,
      h: 36 * berg.scale,
    };
    if (checkRectCollision(floeBox, bergBox)) {
      floe.x = prevX;
      floe.vx *= -1;
      return;
    }
  }

  for (const rig of CARILLON_RIGS) {
    if (!rig.movable) continue;
    if (checkRectCollision(floeBox, getRigBounds(rig))) {
      floe.x = prevX;
      floe.vx *= -1;
      return;
    }
  }

  // Collide with active calved ice chunks (dynamic route-blocking hazards)
  for (let i = CALVED_CHUNKS.length - 1; i >= 0; i--) {
    const chunk = CALVED_CHUNKS[i];
    const chunkBox = {
      x: chunk.x - chunk.radius,
      y: chunk.y - chunk.radius,
      w: chunk.radius * 2,
      h: chunk.radius * 2,
    };
    if (checkRectCollision(rigBox, chunkBox)) {
      rig.x = prevX;
      rig.vx = (rig.x < chunk.x ? -1 : 1) * 80;
      rig.vy = -50;
      CALVED_CHUNKS.splice(i, 1);
      hullIntegrity = Math.max(0, hullIntegrity - 1);
      score = Math.max(0, score - 5);
      floatingFeedbacks.push({
        x: rig.x,
        y: rig.y - 24,
        text: "Calved Ice! -1 Hull",
        alpha: 1.0,
      });
      if (hullIntegrity <= 0) {
        gameState = "gameover";
      }
      return;
    }
  }
}

function updateAlignment() {
  const tolerance = currentLevel > 1 ? 18 : ALIGNMENT_TOLERANCE;
  for (const gate of ACOUSTIC_GATES) {
    gate.aligned = ALL_BELLS.some(
      (bell) => Math.abs(bell.x - gate.x) <= tolerance
    );
  }
}

function updateGates(dt) {
  for (const gate of ACOUSTIC_GATES) {
    const targetOpen = gate.locked ? 0 : 1;
    if (gate.openProgress < targetOpen) {
      gate.openProgress = Math.min(1, gate.openProgress + dt * 1.4);
    } else if (gate.openProgress > targetOpen) {
      gate.openProgress = Math.max(0, gate.openProgress - dt * 1.4);
    }
  }

  if (ACOUSTIC_GATES.every((g) => !g.locked)) {
    gameState = "victory";
  }
}

function updateTemperature(dt) {
  // Smooth ambient temperature cycle (-12°C to +4°C); faster in high-pressure Level 2
  const cycleSpeed = currentLevel > 1 ? 0.45 : 0.25;
  ambientTemp = -4 + Math.sin(elapsedTime * cycleSpeed) * 8;
  thermalPhase = ambientTemp < -4 ? "Contraction" : "Expansion";
  // Ice expands slightly when warmer, contracts when colder
  thermalScale = 1 + (ambientTemp + 4) * 0.008;
}

function update(dt) {
  if (gameState !== "playing") return;
  elapsedTime += dt;
  updateTemperature(dt);

  const frostSpeed = ambientTemp < -4 ? 1.4 : 0.7;
  for (const p of FROST_PARTICLES) {
    p.x -= p.speed * frostSpeed * dt;
    p.y += 8 * dt;
    if (p.x < 0) p.x = LOGICAL_WIDTH;
    if (p.y > LAYOUT.waterTop) p.y = 0;
  }

  const effectiveDrag = WATER_DRAG * (ambientTemp < -4 ? 0.75 : 1.35);
  const driftMultiplier = ambientTemp < -4 ? 1.25 : 0.75;

  // Introductory iceberg cycling in Level 1 (non-hazardous); high-pressure calving in Level 2+
  for (const berg of ICEBERGS) {
    const speedFactor = currentLevel === 1 ? 0.5 : driftMultiplier * 1.4;
    berg.x += berg.vx * speedFactor * dt;
    if (berg.x <= berg.minX || berg.x >= berg.maxX) {
      berg.x = Math.max(berg.minX, Math.min(berg.maxX, berg.x));
      berg.vx *= -1;
    }
    berg.y = berg.baseY + Math.sin(elapsedTime * 1.1 + berg.phase) * 2.5;
  }

  // Calving ice chunks (Level 2+)
  if (currentLevel > 1) {
    calveTimer -= dt;
    if (calveTimer <= 0 && CALVED_CHUNKS.length < 5) {
      const sourceBerg = ICEBERGS[Math.floor(Math.random() * ICEBERGS.length)];
      CALVED_CHUNKS.push({
        x: sourceBerg.x,
        y: sourceBerg.y + 12,
        vx: (Math.random() < 0.5 ? -1 : 1) * (22 + Math.random() * 16),
        vy: 30,
        radius: 7 + Math.random() * 4,
        life: 7.0,
      });
      calveTimer = ambientTemp > -4 ? 2.4 : 4.2;
    }
  }

  for (let i = CALVED_CHUNKS.length - 1; i >= 0; i--) {
    const chunk = CALVED_CHUNKS[i];
    chunk.x += chunk.vx * dt;
    chunk.vy += GRAVITY * 0.25 * dt;
    if (chunk.y > LAYOUT.waterTop + 24) {
      chunk.y = LAYOUT.waterTop + 24;
      chunk.vy *= -0.3;
    }
    chunk.y += chunk.vy * dt;
    chunk.life -= dt;
    if (chunk.life <= 0 || chunk.x < 180 || chunk.x > 780) {
      CALVED_CHUNKS.splice(i, 1);
    }
  }

  // Floating & drifting physics for channel glacier floes
  for (const floe of GLACIER_FLOES) {
    const prevX = floe.x;
    const surge = currentLevel > 1 ? 1 + 0.35 * Math.sin(elapsedTime * 1.3 + floe.phase) : 1;
    floe.x += floe.vx * driftMultiplier * surge * dt;
    if (floe.x <= floe.minX || floe.x >= floe.maxX) {
      floe.x = Math.max(floe.minX, Math.min(floe.maxX, floe.x));
      floe.vx *= -1;
    }
    const targetY = floe.baseY + Math.sin(elapsedTime * 1.5 + floe.phase) * 2;
    floe.vy += (targetY - floe.y) * 18 * dt;
    floe.vy *= Math.max(0, 1 - effectiveDrag * dt);
    floe.y += floe.vy * dt;
    resolveFloeCollisions(floe, prevX);
  }

  for (const rig of CARILLON_RIGS) {
    if (rig.movable) {
      const prevX = rig.x;

      // Horizontal acceleration, fjord current push (Level 2), & water friction
      if (currentLevel > 1 && !draggedRig) {
        rig.vx += Math.sin(elapsedTime * 0.9) * 55 * dt;
      }
      if (keysDown.has("KeyA")) rig.vx -= RIG_ACCEL * dt;
      if (keysDown.has("KeyD")) rig.vx += RIG_ACCEL * dt;
      rig.vx *= Math.max(0, 1 - effectiveDrag * dt);
      if (Math.abs(rig.vx) < 0.5) rig.vx = 0;

      rig.x += rig.vx * dt;
      rig.x = Math.max(rig.minX, Math.min(rig.maxX, rig.x));

      // Gravity & buoyancy vertical physics
      const targetY = rig.baseY + Math.sin(elapsedTime * 1.4 + rig.phase) * 2.5;
      rig.vy += GRAVITY * dt;
      if (rig.y > targetY) {
        const depth = rig.y - targetY;
        rig.vy -= (GRAVITY + depth * 28) * dt;
      }
      rig.vy *= Math.max(0, 1 - effectiveDrag * dt);
      rig.y += rig.vy * dt;

      resolveRigCollisions(rig, prevX);
    }

    const topY = rig.y - 68;
    const maxOffset = (rig.bells.length * 26) / 2;
    for (let i = 0; i < rig.bells.length; i++) {
      const bell = rig.bells[i];
      if (ALL_BELLS[selectedBellIndex] === bell) {
        if (keysDown.has("KeyQ")) bell.offsetX -= 60 * dt;
        if (keysDown.has("KeyE")) bell.offsetX += 60 * dt;
        bell.offsetX = Math.max(-maxOffset, Math.min(maxOffset, bell.offsetX));
      }
      bell.x = rig.x + bell.offsetX;
      bell.y = topY + 14 + bell.radius * 0.8;
      if (bell.ringTimer > 0) {
        bell.ringTimer = Math.max(0, bell.ringTimer - dt);
      }
      const strikeSway = bell.ringTimer > 0 ? Math.sin(elapsedTime * 24) * 0.22 * bell.ringTimer : 0;
      bell.sway = Math.sin(elapsedTime * 1.8 + i * 0.9) * 0.05 + strikeSway;
    }
  }

  updateAlignment();
  updateGates(dt);

  if (currentLevel > 1 && recentStrikes.length > 0 && chordTimer > 0) {
    chordTimer -= dt;
    if (chordTimer <= 0) {
      recentStrikes = [];
      chordTimer = 0;
      floatingFeedbacks.push({
        x: LOGICAL_WIDTH / 2,
        y: LAYOUT.hudHeight + 28,
        text: "Chord Timed Out!",
        alpha: 1.0,
      });
    }
  }

  for (let i = activeRipples.length - 1; i >= 0; i--) {
    const r = activeRipples[i];
    r.radius += 55 * dt;
    r.alpha -= 1.2 * dt;
    if (r.alpha <= 0) {
      activeRipples.splice(i, 1);
    }
  }

  for (let i = floatingFeedbacks.length - 1; i >= 0; i--) {
    const fb = floatingFeedbacks[i];
    fb.y -= 28 * dt;
    fb.alpha -= 1.15 * dt;
    if (fb.alpha <= 0) {
      floatingFeedbacks.splice(i, 1);
    }
  }
}

const GLACIER_PLATFORMS = [
  { x: 0, y: 318, w: 210, h: 44 },
  { x: 295, y: 334, w: 155, h: 36 },
  { x: 525, y: 324, w: 165, h: 40 },
  { x: 765, y: 316, w: 195, h: 46 },
];

function renderSnowyMountains() {
  // Distant mountain range
  ctx.fillStyle = "#162b40";
  ctx.beginPath();
  ctx.moveTo(0, LAYOUT.waterTop);
  ctx.lineTo(95, 190);
  ctx.lineTo(185, 240);
  ctx.lineTo(310, 150);
  ctx.lineTo(430, 235);
  ctx.lineTo(560, 165);
  ctx.lineTo(690, 230);
  ctx.lineTo(820, 155);
  ctx.lineTo(LOGICAL_WIDTH, 220);
  ctx.lineTo(LOGICAL_WIDTH, LAYOUT.waterTop);
  ctx.closePath();
  ctx.fill();

  // Foreground jagged mountains
  const peaks = [
    { x1: 0, px: 135, py: 170, x2: 280 },
    { x1: 230, px: 390, py: 135, x2: 555 },
    { x1: 495, px: 645, py: 160, x2: 790 },
    { x1: 720, px: 875, py: 145, x2: LOGICAL_WIDTH },
  ];

  for (const peak of peaks) {
    // Shadowed left slope
    ctx.fillStyle = "#1e3750";
    ctx.beginPath();
    ctx.moveTo(peak.x1, LAYOUT.waterTop);
    ctx.lineTo(peak.px, peak.py);
    ctx.lineTo(peak.px + 18, LAYOUT.waterTop);
    ctx.closePath();
    ctx.fill();

    // Lit right slope
    ctx.fillStyle = "#294966";
    ctx.beginPath();
    ctx.moveTo(peak.px, peak.py);
    ctx.lineTo(peak.x2, LAYOUT.waterTop);
    ctx.lineTo(peak.px + 18, LAYOUT.waterTop);
    ctx.closePath();
    ctx.fill();

    // Snow cap
    ctx.fillStyle = "#dcebf7";
    ctx.beginPath();
    ctx.moveTo(peak.px, peak.py);
    ctx.lineTo(peak.px - 36, peak.py + 44);
    ctx.lineTo(peak.px - 10, peak.py + 36);
    ctx.lineTo(peak.px + 10, peak.py + 48);
    ctx.lineTo(peak.px + 42, peak.py + 42);
    ctx.closePath();
    ctx.fill();
  }
}

function renderGlacierPlatforms() {
  for (const g of GLACIER_PLATFORMS) {
    const scaledW = g.w * thermalScale;
    // Submerged / cliff face
    const cliffGrad = ctx.createLinearGradient(0, g.y, 0, g.y + g.h);
    cliffGrad.addColorStop(0, "#6fa3c7");
    cliffGrad.addColorStop(1, "#2a5270");
    ctx.fillStyle = cliffGrad;
    ctx.fillRect(g.x, g.y + 8, scaledW, g.h - 8);

    // Icy top surface
    ctx.fillStyle = "#e3f2fd";
    ctx.beginPath();
    ctx.moveTo(g.x, g.y + 8);
    ctx.lineTo(g.x + 10, g.y);
    ctx.lineTo(g.x + scaledW - 10, g.y);
    ctx.lineTo(g.x + scaledW, g.y + 8);
    ctx.closePath();
    ctx.fill();

    // Crisp rim highlight
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(g.x + 10, g.y + 0.5);
    ctx.lineTo(g.x + scaledW - 10, g.y + 0.5);
    ctx.stroke();
  }
}

function renderBackground() {
  // Frozen twilight sky
  const sky = ctx.createLinearGradient(0, 0, 0, LAYOUT.waterTop);
  sky.addColorStop(0, "#081421");
  sky.addColorStop(0.65, "#152c42");
  sky.addColorStop(1, "#23445e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LAYOUT.waterTop);

  renderSnowyMountains();

  // Icy fjord water
  const water = ctx.createLinearGradient(0, LAYOUT.waterTop, 0, LOGICAL_HEIGHT);
  water.addColorStop(0, "#102a42");
  water.addColorStop(1, "#071624");
  ctx.fillStyle = water;
  ctx.fillRect(0, LAYOUT.waterTop, LOGICAL_WIDTH, LOGICAL_HEIGHT - LAYOUT.waterTop);

  // Subtle animated icy water ripples
  ctx.strokeStyle = "rgba(186, 224, 245, 0.16)";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) {
    const y = LAYOUT.waterTop + 26 + i * 24;
    const offset = Math.sin(elapsedTime * 1.1 + i * 1.4) * 16;
    ctx.beginPath();
    ctx.moveTo(110 + offset + i * 25, y);
    ctx.lineTo(260 + offset + i * 25, y);
    ctx.moveTo(540 - offset + i * 20, y + 8);
    ctx.lineTo(710 - offset + i * 20, y + 8);
    ctx.stroke();
  }

  // Glacier platforms separated by narrow channels
  renderGlacierPlatforms();

  // Drifting frost particles
  ctx.fillStyle = "rgba(227, 242, 253, 0.55)";
  for (const p of FROST_PARTICLES) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderGlacierFloes() {
  for (const floe of GLACIER_FLOES) {
    const bobY = floe.y + Math.sin(elapsedTime * 1.5 + floe.phase) * 2;
    const scaledW = floe.w * thermalScale;
    const scaledH = floe.h * thermalScale;
    // Submerged shadow
    ctx.fillStyle = "rgba(42, 82, 112, 0.75)";
    ctx.beginPath();
    ctx.ellipse(floe.x, bobY + 4, scaledW * 0.52, scaledH * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    // Icy top
    ctx.fillStyle = "#d9eefc";
    ctx.beginPath();
    ctx.ellipse(floe.x, bobY, scaledW * 0.5, scaledH * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderIcebergs() {
  for (const berg of ICEBERGS) {
    const bobY = berg.y + Math.sin(elapsedTime * 1.1 + berg.phase) * 2.5;
    ctx.save();
    ctx.translate(berg.x, bobY);
    ctx.scale(berg.scale, berg.scale);

    // Submerged base
    ctx.fillStyle = "rgba(45, 96, 128, 0.7)";
    ctx.beginPath();
    ctx.moveTo(-22, 10);
    ctx.lineTo(24, 10);
    ctx.lineTo(14, 24);
    ctx.lineTo(-16, 22);
    ctx.closePath();
    ctx.fill();

    // Left lit facet
    ctx.fillStyle = "#e6f4fd";
    ctx.beginPath();
    ctx.moveTo(-20, 10);
    ctx.lineTo(-4, -22);
    ctx.lineTo(2, 10);
    ctx.closePath();
    ctx.fill();

    // Right shaded facet
    ctx.fillStyle = "#9bc4de";
    ctx.beginPath();
    ctx.moveTo(-4, -22);
    ctx.lineTo(22, 10);
    ctx.lineTo(2, 10);
    ctx.closePath();
    ctx.fill();

    if (berg.hazard) {
      ctx.strokeStyle = "rgba(239, 71, 111, 0.75)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-20, 10);
      ctx.lineTo(-4, -22);
      ctx.lineTo(22, 10);
      ctx.stroke();
    }

    ctx.restore();

    // Water wake behind moving iceberg
    if (currentLevel > 1 || Math.abs(berg.vx) > 0) {
      const wakeDir = berg.vx >= 0 ? -1 : 1;
      ctx.strokeStyle = "rgba(186, 224, 245, 0.28)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(berg.x + wakeDir * 14, bobY + 12);
      ctx.lineTo(berg.x + wakeDir * 32, bobY + 14);
      ctx.stroke();
    }
  }

  // Calved ice chunks
  for (const chunk of CALVED_CHUNKS) {
    ctx.fillStyle = "rgba(217, 238, 252, 0.85)";
    ctx.beginPath();
    ctx.arc(chunk.x, chunk.y, chunk.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderAcousticGates() {
  for (const gate of ACOUSTIC_GATES) {
    const slideOffset = gate.openProgress * 12;
    const leftX = gate.x - gate.width / 2 - slideOffset;
    const rightX = gate.x + gate.width / 2 + slideOffset;
    const topY = gate.y;
    const bottomY = gate.y + gate.height;

    // Pillars
    ctx.fillStyle = gate.locked ? "#2b3d52" : "#3a5a78";
    ctx.fillRect(leftX - 5, topY, 10, gate.height);
    ctx.fillRect(rightX - 5, topY, 10, gate.height);

    // Locked barrier bars that part as openProgress increases
    if (gate.openProgress < 1) {
      const barrierAlpha = 0.65 * (1 - gate.openProgress);
      ctx.strokeStyle = `rgba(255, 183, 77, ${barrierAlpha})`;
      ctx.lineWidth = 2;
      const midX = gate.x;
      const gap = gate.openProgress * (gate.width / 2);
      ctx.beginPath();
      ctx.moveTo(leftX + 5, topY + gate.height * 0.45);
      ctx.lineTo(midX - gap, topY + gate.height * 0.45);
      ctx.moveTo(midX + gap, topY + gate.height * 0.45);
      ctx.lineTo(rightX - 5, topY + gate.height * 0.45);
      ctx.stroke();
    }

    // Glowing rune caps
    const glowColor = gate.locked
      ? "#ffb74d"
      : gate.aligned
      ? "#52b788"
      : "#7ce8ff";
    ctx.fillStyle = glowColor;
    ctx.beginPath();
    ctx.arc(leftX, topY, 4, 0, Math.PI * 2);
    ctx.arc(rightX, topY, 4, 0, Math.PI * 2);
    ctx.fill();

    // Harmonic resonance arc
    ctx.strokeStyle = gate.locked
      ? "rgba(255, 183, 77, 0.35)"
      : gate.aligned
      ? "rgba(82, 183, 136, 0.85)"
      : "rgba(124, 232, 255, 0.75)";
    ctx.lineWidth = gate.locked ? 1.5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(leftX, topY + 12);
    ctx.quadraticCurveTo(gate.x, topY - 12 - slideOffset * 0.5, rightX, topY + 12);
    ctx.stroke();

    // Tuning / status label
    ctx.fillStyle = gate.locked ? "#ffb74d" : "#cfe7f5";
    ctx.font = "600 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(gate.locked ? `${gate.freqLabel} (Locked)` : gate.freqLabel, gate.x, bottomY - 8);
  }
}

function renderCarillonRigs() {
  for (const rig of CARILLON_RIGS) {
    const frameWidth = rig.bells.length * 26 + 24;
    const frameHeight = 68;
    const topY = rig.y - frameHeight;

    // Glacier-floe base for movable rigs
    if (rig.movable) {
      ctx.fillStyle = "rgba(42, 82, 112, 0.8)";
      ctx.beginPath();
      ctx.ellipse(rig.x, rig.y + 6, frameWidth * 0.65, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#d9eefc";
      ctx.beginPath();
      ctx.ellipse(rig.x, rig.y + 2, frameWidth * 0.62, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Timber/iron A-frame posts & crossbar
    ctx.strokeStyle = "#4a3b32";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(rig.x - frameWidth / 2, rig.y);
    ctx.lineTo(rig.x - frameWidth / 2 + 8, topY);
    ctx.lineTo(rig.x + frameWidth / 2 - 8, topY);
    ctx.lineTo(rig.x + frameWidth / 2, rig.y);
    ctx.stroke();

    // Tuned bells
    for (const bell of rig.bells) {
      const bx = rig.x + bell.offsetX;
      const by = topY + 14;

      ctx.save();
      ctx.translate(bx, topY);
      ctx.rotate(bell.sway);
      const strikeScale = 1 + 0.14 * bell.ringTimer;
      ctx.scale(strikeScale, strikeScale);

      // Hanging rod
      ctx.strokeStyle = "#8d99ae";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 12);
      ctx.stroke();

      // Bell body
      const r = bell.radius;
      const isHovered = hoveredBell === bell;
      const isSelected = ALL_BELLS[selectedBellIndex] === bell;
      ctx.fillStyle = bell.ringTimer > 0 ? "#f6bd60" : isHovered ? "#e9c46a" : "#d4a373";
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, 12);
      ctx.quadraticCurveTo(-r * 0.65, 12 + r * 0.9, -r, 12 + r * 1.4);
      ctx.lineTo(r, 12 + r * 1.4);
      ctx.quadraticCurveTo(r * 0.65, 12 + r * 0.9, r * 0.55, 12);
      ctx.closePath();
      ctx.fill();

      if (isHovered || isSelected) {
        ctx.strokeStyle = isHovered ? "#7ce8ff" : "rgba(250, 237, 205, 0.7)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Bell rim highlight
      ctx.strokeStyle = "#faedcd";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-r, 12 + r * 1.4);
      ctx.lineTo(r, 12 + r * 1.4);
      ctx.stroke();

      ctx.restore();

      // Note label beneath bell
      ctx.fillStyle = "#cfe7f5";
      ctx.font = "600 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(bell.note, bx, by + bell.radius * 1.4 + 14);
    }
  }
}

function renderHUD() {
  ctx.fillStyle = "rgba(13, 27, 42, 0.55)";
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LAYOUT.hudHeight);

  ctx.fillStyle = "#e0e1dd";
  ctx.font = "600 20px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(
    currentLevel === 1 ? "Fjord Carillon — Tutorial" : "Fjord Carillon",
    24,
    LAYOUT.hudHeight / 2 - 8
  );

  ctx.fillStyle = ambientTemp < -4 ? "#7ce8ff" : "#ffb74d";
  ctx.font = "12px system-ui, sans-serif";
  ctx.fillText(
    `${ambientTemp.toFixed(1)}°C (${thermalPhase})`,
    24,
    LAYOUT.hudHeight / 2 + 12
  );

  const target = HARMONIC_CHORDS[currentChordIndex];
  const timerSuffix =
    currentLevel > 1 && recentStrikes.length > 0
      ? `  [${chordTimer.toFixed(1)}s]`
      : "";
  ctx.fillStyle = "#ffd166";
  ctx.font = "600 14px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    `Target Chord: ${target.name} (${target.notes.join(" - ")})${timerSuffix}`,
    LOGICAL_WIDTH / 2,
    LAYOUT.hudHeight / 2
  );

  const alignedCount = ACOUSTIC_GATES.filter((g) => g.aligned).length;
  ctx.fillStyle = "#778da9";
  ctx.font = "13px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(
    `Hull: ${hullIntegrity}/3  |  Chords: +${successfulChords} / -${incorrectChords}  |  Aligned: ${alignedCount}/${ACOUSTIC_GATES.length}  |  Score: ${score}`,
    LOGICAL_WIDTH - 24,
    LAYOUT.hudHeight / 2
  );
}

function renderRipples() {
  for (const r of activeRipples) {
    ctx.strokeStyle = `rgba(124, 232, 255, ${r.alpha})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const fb of floatingFeedbacks) {
    ctx.fillStyle = `rgba(255, 209, 102, ${fb.alpha})`;
    ctx.font = "700 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(fb.text, fb.x, fb.y);
  }
}

function renderControlBar() {
  const y = LOGICAL_HEIGHT - LAYOUT.controlsHeight;
  ctx.fillStyle = "rgba(13, 27, 42, 0.72)";
  ctx.fillRect(0, y, LOGICAL_WIDTH, LAYOUT.controlsHeight);

  ctx.strokeStyle = "#415a77";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(LOGICAL_WIDTH, y);
  ctx.stroke();

  const unlockedCount = ACOUSTIC_GATES.filter((g) => !g.locked).length;
  const target = HARMONIC_CHORDS[currentChordIndex];
  const progressText = `Chord Progress: ${recentStrikes.length}/${target.notes.length}  |  Objective: Unlock Gates (${unlockedCount}/${ACOUSTIC_GATES.length})  |  Status: ${gameState.toUpperCase()}`;

  ctx.fillStyle = "#e0e1dd";
  ctx.font = "600 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(progressText, LOGICAL_WIDTH / 2, y + 34);

  ctx.fillStyle = "#778da9";
  ctx.font = "13px system-ui, sans-serif";
  ctx.fillText(
    "1-9/Click: Strike | Left/Right: Select | Q/E: Adjust Bell | A/D or Drag: Move Floe Rig",
    LOGICAL_WIDTH / 2,
    y + 74
  );
}

function renderTutorialGuide() {
  if (currentLevel !== 1 || gameState !== "playing") return;

  const boxW = 540;
  const boxH = 44;
  const boxX = (LOGICAL_WIDTH - boxW) / 2;
  const boxY = LAYOUT.hudHeight + 12;

  ctx.fillStyle = "rgba(13, 27, 42, 0.78)";
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = "#415a77";
  ctx.lineWidth = 1;
  ctx.strokeRect(boxX, boxY, boxW, boxH);

  ctx.fillStyle = "#e0e1dd";
  ctx.font = "13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const message =
    tutorialStep === 0
      ? "Step 1: Click any bell (or press 1-9 / Space) to strike it and hear its tone."
      : "Step 2: Strike C4 and G4 together to play the C5 Interval and unlock the Acoustic Gate!";
  ctx.fillText(message, LOGICAL_WIDTH / 2, boxY + boxH / 2);
}

const MENU_BUTTONS = [
  { label: "Level 1: Tutorial Fjord", level: 1, x: LOGICAL_WIDTH / 2 - 140, y: 245, w: 280, h: 44 },
  { label: "Level 2: Glacial Channels", level: 2, x: LOGICAL_WIDTH / 2 - 140, y: 305, w: 280, h: 44 },
];

function renderMenuOverlay() {
  if (gameState !== "menu") return;

  ctx.fillStyle = "rgba(8, 20, 33, 0.84)";
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  ctx.fillStyle = "#e0e1dd";
  ctx.font = "700 38px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Fjord Carillon", LOGICAL_WIDTH / 2, 145);

  ctx.fillStyle = "#7ce8ff";
  ctx.font = "15px system-ui, sans-serif";
  ctx.fillText("Select a level to begin (or press 1 / 2)", LOGICAL_WIDTH / 2, 190);

  for (const btn of MENU_BUTTONS) {
    ctx.fillStyle = "#1b334b";
    ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
    ctx.strokeStyle = "#7ce8ff";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(btn.x, btn.y, btn.w, btn.h);

    ctx.fillStyle = "#e0e1dd";
    ctx.font = "600 15px system-ui, sans-serif";
    ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2);
  }
}

function renderPauseOverlay() {
  if (gameState !== "paused") return;

  ctx.fillStyle = "rgba(8, 20, 33, 0.78)";
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  ctx.fillStyle = "#ffd166";
  ctx.font = "700 34px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Paused", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 36);

  ctx.fillStyle = "#e0e1dd";
  ctx.font = "15px system-ui, sans-serif";
  ctx.fillText("Press P or Esc to Resume", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 + 8);
  ctx.fillText("Press R to Restart  |  Press M for Main Menu", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 + 38);
}

function renderEndOverlay() {
  if (gameState !== "victory" && gameState !== "gameover") return;

  ctx.fillStyle = "rgba(8, 20, 33, 0.78)";
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  const isVictory = gameState === "victory";
  ctx.fillStyle = isVictory ? "#52b788" : "#ef476f";
  ctx.font = "700 34px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    isVictory ? "Fjord Harmonized — Victory!" : "Carillon Shattered — Game Over",
    LOGICAL_WIDTH / 2,
    LOGICAL_HEIGHT / 2 - 28
  );

  ctx.fillStyle = "#e0e1dd";
  ctx.font = "16px system-ui, sans-serif";
  ctx.fillText(
    `Final Score: ${score}  |  Chords: +${successfulChords} / -${incorrectChords}`,
    LOGICAL_WIDTH / 2,
    LOGICAL_HEIGHT / 2 + 12
  );

  ctx.fillStyle = "#7ce8ff";
  ctx.font = "600 15px system-ui, sans-serif";
  ctx.fillText(
    isVictory && currentLevel === 1
      ? "Press N for Level 2 (Glacial Channels) or R to Replay"
      : "Press R to Restart",
    LOGICAL_WIDTH / 2,
    LOGICAL_HEIGHT / 2 + 48
  );
}

function draw() {
  ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  renderBackground();
  renderIcebergs();
  renderGlacierFloes();
  renderAcousticGates();
  renderCarillonRigs();
  renderRipples();
  renderHUD();
  renderTutorialGuide();
  renderControlBar();
  renderMenuOverlay();
  renderPauseOverlay();
  renderEndOverlay();
}

function gameLoop(timestamp) {
  if (lastTime === null) {
    lastTime = timestamp;
  }
  const dt = Math.min((timestamp - lastTime) / 1000, 0.1);
  lastTime = timestamp;

  update(dt);
  draw();

  requestAnimationFrame(gameLoop);
}

resizeCanvas();
window.addEventListener("resize", resizeCanvas);

canvas.addEventListener("mousemove", (event) => {
  const pt = getCanvasPoint(event);
  if (draggedRig) {
    const prevX = draggedRig.x;
    draggedRig.x = Math.max(draggedRig.minX, Math.min(draggedRig.maxX, pt.x - dragOffsetX));
    draggedRig.vx = 0;
    resolveRigCollisions(draggedRig, prevX);
    canvas.style.cursor = "grabbing";
    return;
  }
  hoveredBell = findBellAt(pt.x, pt.y);
  const hoveredRig = findMovableRigAt(pt.x, pt.y);
  canvas.style.cursor = hoveredBell ? "pointer" : hoveredRig ? "grab" : "default";
});

canvas.addEventListener("mousedown", (event) => {
  const pt = getCanvasPoint(event);
  if (gameState === "menu") {
    for (const btn of MENU_BUTTONS) {
      if (
        pt.x >= btn.x &&
        pt.x <= btn.x + btn.w &&
        pt.y >= btn.y &&
        pt.y <= btn.y + btn.h
      ) {
        setupLevel(btn.level);
        return;
      }
    }
    return;
  }
  if (gameState !== "playing") return;
  const bell = findBellAt(pt.x, pt.y);
  if (bell) {
    selectedBellIndex = ALL_BELLS.indexOf(bell);
    ringBell(bell);
    return;
  }
  const rig = findMovableRigAt(pt.x, pt.y);
  if (rig) {
    draggedRig = rig;
    dragOffsetX = pt.x - rig.x;
    canvas.style.cursor = "grabbing";
  }
});

window.addEventListener("mouseup", () => {
  draggedRig = null;
});

function setupLevel(level) {
  currentLevel = level;
  tutorialStep = 0;
  score = 0;
  hullIntegrity = 3;
  successfulChords = 0;
  incorrectChords = 0;
  currentChordIndex = level === 1 ? 0 : 1;
  recentStrikes = [];
  CALVED_CHUNKS.length = 0;
  activeRipples.length = 0;
  floatingFeedbacks.length = 0;

  ACOUSTIC_GATES.forEach((gate, idx) => {
    // Tutorial room has only 1 locked gate (index 1); Level 2 locks all 3
    gate.locked = level === 1 ? idx === 1 : true;
    gate.active = !gate.locked;
    gate.openProgress = gate.locked ? 0 : 1;
  });

  ICEBERGS.forEach((berg) => {
    berg.hazard = level > 1;
  });

  const movableRig = CARILLON_RIGS.find((r) => r.movable);
  if (movableRig) {
    movableRig.x = 488;
    movableRig.y = movableRig.baseY;
    movableRig.vx = 0;
    movableRig.vy = 0;
    movableRig.minX = level > 1 ? 275 : 250;
    movableRig.maxX = level > 1 ? 705 : 730;
  }
  gameState = "playing";
}

function resetGame() {
  setupLevel(currentLevel);
}

window.addEventListener("keydown", (event) => {
  if (gameState === "menu") {
    if (event.key === "1") setupLevel(1);
    else if (event.key === "2") setupLevel(2);
    return;
  }
  if (event.code === "KeyP" || event.code === "Escape") {
    if (gameState === "playing") gameState = "paused";
    else if (gameState === "paused") gameState = "playing";
    return;
  }
  if (event.code === "KeyM" && gameState !== "playing") {
    gameState = "menu";
    return;
  }
  if (event.code === "KeyR" && gameState !== "playing") {
    resetGame();
    return;
  }
  if (event.code === "KeyN" && gameState === "victory" && currentLevel === 1) {
    setupLevel(2);
    return;
  }
  if (gameState !== "playing") return;
  keysDown.add(event.code);
  if (event.key >= "1" && event.key <= "9") {
    const idx = Number(event.key) - 1;
    if (ALL_BELLS[idx]) {
      selectedBellIndex = idx;
      ringBell(ALL_BELLS[idx]);
    }
  } else if (event.key === "ArrowRight") {
    selectedBellIndex = (selectedBellIndex + 1) % ALL_BELLS.length;
  } else if (event.key === "ArrowLeft") {
    selectedBellIndex = (selectedBellIndex - 1 + ALL_BELLS.length) % ALL_BELLS.length;
  } else if (event.code === "Space") {
    event.preventDefault();
    ringBell(ALL_BELLS[selectedBellIndex]);
  }
});

window.addEventListener("keyup", (event) => {
  keysDown.delete(event.code);
});

requestAnimationFrame(gameLoop);
