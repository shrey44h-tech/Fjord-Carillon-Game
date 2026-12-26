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

function renderBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, LAYOUT.waterTop);
  sky.addColorStop(0, "#0d1b2a");
  sky.addColorStop(1, "#1b263b");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LAYOUT.waterTop);

  // Distant fjord silhouettes
  ctx.fillStyle = "#162438";
  ctx.beginPath();
  ctx.moveTo(0, LAYOUT.waterTop);
  ctx.lineTo(140, 195);
  ctx.lineTo(290, 255);
  ctx.lineTo(460, 170);
  ctx.lineTo(640, 245);
  ctx.lineTo(810, 185);
  ctx.lineTo(LOGICAL_WIDTH, 235);
  ctx.lineTo(LOGICAL_WIDTH, LAYOUT.waterTop);
  ctx.closePath();
  ctx.fill();

  // Fjord water
  const water = ctx.createLinearGradient(0, LAYOUT.waterTop, 0, LOGICAL_HEIGHT);
  water.addColorStop(0, "#14213d");
  water.addColorStop(1, "#0b1320");
  ctx.fillStyle = water;
  ctx.fillRect(0, LAYOUT.waterTop, LOGICAL_WIDTH, LOGICAL_HEIGHT - LAYOUT.waterTop);

  // Subtle animated water ripples
  ctx.strokeStyle = "rgba(119, 141, 169, 0.18)";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) {
    const y = LAYOUT.waterTop + 22 + i * 24;
    const offset = Math.sin(elapsedTime * 1.2 + i * 1.4) * 18;
    ctx.beginPath();
    ctx.moveTo(120 + offset + i * 30, y);
    ctx.lineTo(280 + offset + i * 30, y);
    ctx.moveTo(540 - offset + i * 20, y + 8);
    ctx.lineTo(720 - offset + i * 20, y + 8);
    ctx.stroke();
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
