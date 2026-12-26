const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const LOGICAL_WIDTH = 960;
const LOGICAL_HEIGHT = 540;

function initCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = LOGICAL_WIDTH * dpr;
  canvas.height = LOGICAL_HEIGHT * dpr;
  canvas.style.width = `${LOGICAL_WIDTH}px`;
  canvas.style.height = `${LOGICAL_HEIGHT}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

let lastTime = 0;

function update(dt) {
  // Game state updates will go here
}

function render() {
  ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT * 0.65);
  sky.addColorStop(0, "#0d1b2a");
  sky.addColorStop(1, "#1b263b");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Fjord water
  ctx.fillStyle = "#14213d";
  ctx.fillRect(0, LOGICAL_HEIGHT * 0.65, LOGICAL_WIDTH, LOGICAL_HEIGHT * 0.35);

  // Title text
  ctx.fillStyle = "#e0e1dd";
  ctx.font = "600 32px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Fjord Carillon", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 12);

  ctx.fillStyle = "#778da9";
  ctx.font = "16px system-ui, sans-serif";
  ctx.fillText("Canvas initialized", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 + 20);
}

function gameLoop(timestamp) {
  const dt = (timestamp - lastTime) / 1000;
  lastTime = timestamp;

  update(dt);
  render();

  requestAnimationFrame(gameLoop);
}

initCanvas();
window.addEventListener("resize", initCanvas);
requestAnimationFrame(gameLoop);
