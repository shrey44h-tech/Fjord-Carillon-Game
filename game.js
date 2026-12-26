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
  { x: 245, y: 365, w: 42, h: 12, phase: 0.2 },
  { x: 472, y: 382, w: 48, h: 14, phase: 1.7 },
  { x: 718, y: 368, w: 40, h: 11, phase: 3.1 },
];

const ICEBERGS = [
  { x: 252, y: 318, scale: 0.85, phase: 0.5 },
  { x: 726, y: 314, scale: 1.0, phase: 2.2 },
];

const ACOUSTIC_GATES = [
  { x: 252, y: 274, width: 54, height: 64, freqLabel: "C4", active: false },
  { x: 488, y: 278, width: 54, height: 64, freqLabel: "E4", active: true },
  { x: 726, y: 272, width: 54, height: 64, freqLabel: "G4", active: false },
];

const CARILLON_RIGS = [
  {
    x: 105,
    y: 318,
    bells: [
      { note: "C4", offsetX: -36, radius: 13, sway: 0 },
      { note: "D4", offsetX: -12, radius: 12, sway: 0 },
      { note: "E4", offsetX: 12, radius: 11, sway: 0 },
      { note: "G4", offsetX: 36, radius: 10, sway: 0 },
    ],
  },
  {
    x: 862,
    y: 316,
    bells: [
      { note: "A4", offsetX: -24, radius: 11, sway: 0 },
      { note: "C5", offsetX: 0, radius: 10, sway: 0 },
      { note: "D5", offsetX: 24, radius: 9, sway: 0 },
    ],
  },
];

let lastTime = null;
let elapsedTime = 0;

function update(dt) {
  elapsedTime += dt;
  for (const rig of CARILLON_RIGS) {
    for (let i = 0; i < rig.bells.length; i++) {
      rig.bells[i].sway = Math.sin(elapsedTime * 1.8 + i * 0.9) * 0.05;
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
    // Submerged / cliff face
    const cliffGrad = ctx.createLinearGradient(0, g.y, 0, g.y + g.h);
    cliffGrad.addColorStop(0, "#6fa3c7");
    cliffGrad.addColorStop(1, "#2a5270");
    ctx.fillStyle = cliffGrad;
    ctx.fillRect(g.x, g.y + 8, g.w, g.h - 8);

    // Icy top surface
    ctx.fillStyle = "#e3f2fd";
    ctx.beginPath();
    ctx.moveTo(g.x, g.y + 8);
    ctx.lineTo(g.x + 10, g.y);
    ctx.lineTo(g.x + g.w - 10, g.y);
    ctx.lineTo(g.x + g.w, g.y + 8);
    ctx.closePath();
    ctx.fill();

    // Crisp rim highlight
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(g.x + 10, g.y + 0.5);
    ctx.lineTo(g.x + g.w - 10, g.y + 0.5);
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
}

function renderGlacierFloes() {
  for (const floe of GLACIER_FLOES) {
    const bobY = floe.y + Math.sin(elapsedTime * 1.5 + floe.phase) * 2;
    // Submerged shadow
    ctx.fillStyle = "rgba(42, 82, 112, 0.75)";
    ctx.beginPath();
    ctx.ellipse(floe.x, bobY + 4, floe.w * 0.52, floe.h * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    // Icy top
    ctx.fillStyle = "#d9eefc";
    ctx.beginPath();
    ctx.ellipse(floe.x, bobY, floe.w * 0.5, floe.h * 0.4, 0, 0, Math.PI * 2);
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

    ctx.restore();
  }
}

function renderAcousticGates() {
  for (const gate of ACOUSTIC_GATES) {
    const leftX = gate.x - gate.width / 2;
    const rightX = gate.x + gate.width / 2;
    const topY = gate.y;
    const bottomY = gate.y + gate.height;

    // Pillars
    ctx.fillStyle = "#324b66";
    ctx.fillRect(leftX - 5, topY, 10, gate.height);
    ctx.fillRect(rightX - 5, topY, 10, gate.height);

    // Glowing rune caps
    const glowColor = gate.active ? "#7ce8ff" : "#5c8aa8";
    ctx.fillStyle = glowColor;
    ctx.beginPath();
    ctx.arc(leftX, topY, 4, 0, Math.PI * 2);
    ctx.arc(rightX, topY, 4, 0, Math.PI * 2);
    ctx.fill();

    // Harmonic resonance arc
    ctx.strokeStyle = gate.active
      ? "rgba(124, 232, 255, 0.75)"
      : "rgba(124, 232, 255, 0.25)";
    ctx.lineWidth = gate.active ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(leftX, topY + 12);
    ctx.quadraticCurveTo(gate.x, topY - 12, rightX, topY + 12);
    ctx.stroke();

    // Tuning label
    ctx.fillStyle = "#cfe7f5";
    ctx.font = "600 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(gate.freqLabel, gate.x, bottomY - 8);
  }
}

function renderCarillonRigs() {
  for (const rig of CARILLON_RIGS) {
    const frameWidth = rig.bells.length * 26 + 24;
    const frameHeight = 68;
    const topY = rig.y - frameHeight;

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

      // Hanging rod
      ctx.strokeStyle = "#8d99ae";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 12);
      ctx.stroke();

      // Bell body
      const r = bell.radius;
      ctx.fillStyle = "#d4a373";
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, 12);
      ctx.quadraticCurveTo(-r * 0.65, 12 + r * 0.9, -r, 12 + r * 1.4);
      ctx.lineTo(r, 12 + r * 1.4);
      ctx.quadraticCurveTo(r * 0.65, 12 + r * 0.9, r * 0.55, 12);
      ctx.closePath();
      ctx.fill();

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
  ctx.fillText("Fjord Carillon", 24, LAYOUT.hudHeight / 2);

  ctx.fillStyle = "#778da9";
  ctx.font = "14px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("Score: 0", LOGICAL_WIDTH - 24, LAYOUT.hudHeight / 2);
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

  ctx.fillStyle = "#778da9";
  ctx.font = "14px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Carillon Bell Controls", LOGICAL_WIDTH / 2, y + LAYOUT.controlsHeight / 2);
}

function draw() {
  ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  renderBackground();
  renderIcebergs();
  renderGlacierFloes();
  renderAcousticGates();
  renderCarillonRigs();
  renderHUD();
  renderControlBar();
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
requestAnimationFrame(gameLoop);
