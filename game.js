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

let lastTime = null;
let elapsedTime = 0;

function update(dt) {
  elapsedTime += dt;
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
