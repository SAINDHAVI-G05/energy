"use strict";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const ui = {
  energyText: document.getElementById("energyText"),
  energyBar: document.getElementById("energyBar"),
  timerText: document.getElementById("timerText"),
  scoreText: document.getElementById("scoreText"),
  statusText: document.getElementById("statusText"),
  statusDot: document.getElementById("statusDot"),
  stationText: document.getElementById("stationText"),
  interactionPrompt: document.getElementById("interactionPrompt"),
  interactionTitle: document.getElementById("interactionTitle"),
  interactionDetail: document.getElementById("interactionDetail"),
  startOverlay: document.getElementById("startOverlay"),
  gameOverlay: document.getElementById("gameOverlay"),
  endEyebrow: document.getElementById("endEyebrow"),
  endTitle: document.getElementById("endTitle"),
  endMessage: document.getElementById("endMessage"),
  startButton: document.getElementById("startButton"),
  restartButton: document.getElementById("restartButton"),
  pauseButton: document.getElementById("pauseButton"),
  pauseIcon: document.getElementById("pauseIcon")
};

const WORLD = { width: 960, height: 540 };
const keys = {};
let state = "menu";
let paused = false;
let lastTime = 0;
let elapsed = 0;
let blackoutTimer = 45;
let energy = 100;
let score = 0;
let screenShake = 0;
let particles = [];
let cores = [];
let hazards = [];
let pulse = 0;

const player = {
  x: 480,
  y: 380,
  radius: 13,
  angle: 0,
  invulnerable: 0,
  nearStation: null,
  managing: false
};

const stations = [
  { x: 145, y: 390, radius: 28, phase: 0, integrity: 100, label: "A" },
  { x: 805, y: 390, radius: 28, phase: 2, integrity: 100, label: "B" },
  { x: 480, y: 135, radius: 28, phase: 4, integrity: 100, label: "C" }
];

const obstacles = [
  { x: 260, y: 190, w: 145, h: 22 },
  { x: 555, y: 190, w: 145, h: 22 },
  { x: 260, y: 310, w: 22, h: 145 },
  { x: 678, y: 310, w: 22, h: 145 }
];

function resetGame() {
  elapsed = 0;
  blackoutTimer = 45;
  energy = 100;
  score = 0;
  screenShake = 0;
  particles = [];
  player.x = 480;
  player.y = 380;
  player.invulnerable = 0;
  player.nearStation = null;
  player.managing = false;
  paused = false;
  ui.pauseIcon.textContent = "Ⅱ";
  stations.forEach(station => { station.integrity = 100; });

  cores = [
    { x: 145, y: 145, radius: 10, collected: false, phase: 0 },
    { x: 815, y: 145, radius: 10, collected: false, phase: 1.2 },
    { x: 145, y: 260, radius: 10, collected: false, phase: 2.4 },
    { x: 815, y: 280, radius: 10, collected: false, phase: 3.6 },
    { x: 480, y: 470, radius: 10, collected: false, phase: 4.8 }
  ];

  hazards = [
    { x: 365, y: 262, radius: 18, vx: 42, vy: 0, range: 90, originX: 365 },
    { x: 595, y: 350, radius: 18, vx: 0, vy: -38, range: 70, originY: 350 },
    { x: 480, y: 245, radius: 18, vx: 32, vy: 32, range: 55, originX: 480, originY: 245 }
  ];

  updateUI();
}

function startGame() {
  resetGame();
  state = "playing";
  ui.startOverlay.classList.add("hidden");
  ui.gameOverlay.classList.add("hidden");
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function endGame(won) {
  if (state !== "playing") return;
  state = won ? "won" : "lost";
  ui.endEyebrow.textContent = won ? "Sector 7 stabilized" : "Sector 7 emergency";
  ui.endTitle.textContent = won ? "GRID SAVED" : "GRID COLLAPSED";
  ui.endMessage.textContent = won
    ? `You recovered ${score} cores with ${Math.ceil(energy)}% power remaining.`
    : "Your reserve ran out before the grid was restored.";
  ui.gameOverlay.classList.remove("hidden");
}

function togglePause() {
  if (state !== "playing") return;
  paused = !paused;
  ui.pauseIcon.textContent = paused ? "▶" : "Ⅱ";
}

function updateUI() {
  const energyValue = Math.max(0, Math.ceil(energy));
  ui.energyText.textContent = `${energyValue}%`;
  ui.energyBar.style.width = `${energyValue}%`;
  ui.energyBar.className = "meter-fill energy-fill";
  if (energyValue <= 25) ui.energyBar.classList.add("critical");
  else if (energyValue <= 50) ui.energyBar.classList.add("warning");

  const seconds = Math.max(0, Math.ceil(blackoutTimer));
  ui.timerText.textContent = `00:${String(seconds).padStart(2, "0")}`;
  ui.scoreText.textContent = `${score} / 5`;
  const averageIntegrity = stations.reduce((sum, station) => sum + station.integrity, 0) / stations.length;
  ui.stationText.textContent = averageIntegrity >= 70 ? "ONLINE" : averageIntegrity >= 35 ? "UNSTABLE" : "CRITICAL";

  if (energyValue <= 25) {
    ui.statusText.textContent = "GRID STATUS: CRITICAL";
    ui.statusDot.style.background = "#ff6b52";
    ui.statusDot.style.boxShadow = "0 0 8px #ff6b52";
  } else if (energyValue <= 50) {
    ui.statusText.textContent = "GRID STATUS: UNSAFE";
    ui.statusDot.style.background = "#ffb84d";
    ui.statusDot.style.boxShadow = "0 0 8px #ffb84d";
  } else {
    ui.statusText.textContent = "GRID STATUS: STABLE";
    ui.statusDot.style.background = "#b9ff3d";
    ui.statusDot.style.boxShadow = "0 0 8px #b9ff3d";
  }
}

function circleHitsRect(circle, rect) {
  const nearestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
  const nearestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));
  return (circle.x - nearestX) ** 2 + (circle.y - nearestY) ** 2 < circle.radius ** 2;
}

function isBlocked(x, y, radius) {
  if (x - radius < 24 || x + radius > WORLD.width - 24 ||
      y - radius < 24 || y + radius > WORLD.height - 24) return true;
  return obstacles.some(rect => circleHitsRect({ x, y, radius }, rect));
}

function update(dt) {
  elapsed += dt;
  pulse += dt;
  blackoutTimer -= dt;

  if (blackoutTimer <= 0) {
    blackoutTimer = 45;
  }

  let dx = 0;
  let dy = 0;
  if (keys.w || keys.arrowup) dy -= 1;
  if (keys.s || keys.arrowdown) dy += 1;
  if (keys.a || keys.arrowleft) dx -= 1;
  if (keys.d || keys.arrowright) dx += 1;

  const moving = dx !== 0 || dy !== 0;
  if (moving) {
    const length = Math.hypot(dx, dy);
    dx /= length;
    dy /= length;
    player.angle = Math.atan2(dy, dx);
  }

  const boosting = (keys.shift || keys.shiftleft || keys.shiftright) && moving && energy > 5;
  const speed = boosting ? 188 : 118;
  if (boosting) energy -= 3.2 * dt;
  else energy -= 0.9 * dt;

  const nextX = player.x + dx * speed * dt;
  const nextY = player.y + dy * speed * dt;
  if (!isBlocked(nextX, player.y, player.radius)) player.x = nextX;
  if (!isBlocked(player.x, nextY, player.radius)) player.y = nextY;

  player.nearStation = null;
  stations.forEach(station => {
    station.integrity = Math.max(0, station.integrity - 0.42 * dt);

    const distance = Math.hypot(player.x - station.x, player.y - station.y);
    if (distance < station.radius + player.radius + 16) {
      player.nearStation = station;
    }
    if (station.integrity > 20) {
      energy = Math.min(100, energy + 1.25 * dt);
    }
  });

  player.managing = Boolean(player.nearStation && keys.e && energy > 5);
  if (player.managing) {
    player.nearStation.integrity = Math.min(100, player.nearStation.integrity + 18 * dt);
    energy = Math.max(0, energy - 5 * dt);
  }

  if (player.nearStation) {
    ui.interactionPrompt.classList.remove("hidden");
    ui.interactionTitle.textContent = `STATION ${player.nearStation.label}`;
    ui.interactionDetail.textContent = player.nearStation.integrity >= 100
      ? "Fully operational"
      : player.managing
        ? `Repairing — ${Math.ceil(player.nearStation.integrity)}%`
        : `Integrity ${Math.ceil(player.nearStation.integrity)}% — hold E`;
  } else {
    ui.interactionPrompt.classList.add("hidden");
  }

  cores.forEach(core => {
    if (!core.collected) {
      const distance = Math.hypot(player.x - core.x, player.y - core.y);
      if (distance < core.radius + player.radius + 4) {
        core.collected = true;
        score++;
        energy = Math.min(100, energy + 12);
        screenShake = 8;
        for (let i = 0; i < 18; i++) {
          particles.push({
            x: core.x,
            y: core.y,
            vx: (Math.random() - 0.5) * 140,
            vy: (Math.random() - 0.5) * 140,
            life: 0.8,
            color: i % 2 ? "#b9ff3d" : "#66d9cf"
          });
        }
      }
    }
  });

  hazards.forEach(hazard => {
    if (hazard.originX !== undefined) {
      if (hazard.originY !== undefined) {
        hazard.x = hazard.originX + Math.sin(pulse * 0.9) * hazard.range;
        hazard.y = hazard.originY + Math.cos(pulse * 0.9) * hazard.range;
      } else {
        hazard.x = hazard.originX + Math.sin(pulse * 0.75) * hazard.range;
      }
    } else if (hazard.originY !== undefined) {
      hazard.y = hazard.originY + Math.sin(pulse * 0.85) * hazard.range;
    }

    if (player.invulnerable <= 0 &&
        Math.hypot(player.x - hazard.x, player.y - hazard.y) < player.radius + hazard.radius) {
      energy -= 18;
      player.invulnerable = 1.2;
      screenShake = 12;
      const angle = Math.atan2(player.y - hazard.y, player.x - hazard.x);
      player.x += Math.cos(angle) * 25;
      player.y += Math.sin(angle) * 25;
    }
  });

  player.invulnerable = Math.max(0, player.invulnerable - dt);
  screenShake *= 0.86;

  particles = particles.filter(particle => {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 0.96;
    particle.vy *= 0.96;
    return particle.life > 0;
  });

  if (score >= 5) endGame(true);
  else if (energy <= 0) endGame(false);
  updateUI();
}

function drawGrid() {
  ctx.fillStyle = "#09110f";
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  ctx.strokeStyle = "rgba(120, 155, 140, 0.08)";
  ctx.lineWidth = 1;
  for (let x = 24; x < WORLD.width; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 24);
    ctx.lineTo(x, WORLD.height - 24);
    ctx.stroke();
  }
  for (let y = 24; y < WORLD.height; y += 24) {
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(WORLD.width - 24, y);
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(185, 255, 61, 0.12)";
  ctx.strokeRect(24, 24, WORLD.width - 48, WORLD.height - 48);
}

function drawObstacles() {
  obstacles.forEach(rect => {
    ctx.fillStyle = "#1b2824";
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = "rgba(185, 255, 61, 0.22)";
    ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1);
    ctx.fillStyle = "rgba(185, 255, 61, 0.12)";
    ctx.fillRect(rect.x + 4, rect.y + 4, rect.w - 8, 3);
  });
}

function drawStations() {
  stations.forEach(station => {
    const online = station.integrity > 20;
    const glow = 0.5 + Math.sin(pulse * 2 + station.phase) * 0.15;
    ctx.beginPath();
    ctx.arc(station.x, station.y, station.radius + 12 + glow * 4, 0, Math.PI * 2);
    ctx.fillStyle = online
      ? `rgba(185, 255, 61, ${0.05 + glow * 0.04})`
      : "rgba(255, 107, 82, 0.08)";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(station.x, station.y, station.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#17261f";
    ctx.fill();
    ctx.strokeStyle = online ? "#b9ff3d" : "#ff6b52";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(station.x, station.y, station.radius - 5, -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * (station.integrity / 100));
    ctx.strokeStyle = online ? "#66d9cf" : "#ff6b52";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(station.x, station.y, 9, 0, Math.PI * 2);
    ctx.fillStyle = online ? "#b9ff3d" : "#ff6b52";
    ctx.fill();

    ctx.fillStyle = "#07110f";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 9px Segoe UI";
    ctx.fillText(station.label, station.x, station.y);
  });
}

function drawCores() {
  cores.forEach(core => {
    if (core.collected) return;
    const bob = Math.sin(pulse * 3 + core.phase) * 4;
    ctx.beginPath();
    ctx.arc(core.x, core.y + bob, core.radius + 8, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(102, 217, 207, 0.08)";
    ctx.fill();

    ctx.save();
    ctx.translate(core.x, core.y + bob);
    ctx.rotate(pulse * 0.8 + core.phase);
    ctx.fillStyle = "#66d9cf";
    ctx.shadowColor = "#66d9cf";
    ctx.shadowBlur = 14;
    ctx.fillRect(-7, -7, 14, 14);
    ctx.restore();
  });
}

function drawHazards() {
  hazards.forEach(hazard => {
    ctx.beginPath();
    ctx.arc(hazard.x, hazard.y, hazard.radius + 7, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 107, 82, 0.07)";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(hazard.x, hazard.y, hazard.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#3a2521";
    ctx.fill();
    ctx.strokeStyle = "#ff6b52";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(hazard.x - 7, hazard.y);
    ctx.lineTo(hazard.x + 7, hazard.y);
    ctx.moveTo(hazard.x, hazard.y - 7);
    ctx.lineTo(hazard.x, hazard.y + 7);
    ctx.strokeStyle = "#ff9a82";
    ctx.lineWidth = 2;
    ctx.stroke();
  });
}

function drawPlayer() {
  if (player.invulnerable > 0 && Math.floor(player.invulnerable * 12) % 2 === 0) return;

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);

  ctx.beginPath();
  ctx.arc(0, 0, player.radius + 8, 0, Math.PI * 2);
  ctx.fillStyle = player.managing
    ? "rgba(102, 217, 207, 0.14)"
    : "rgba(185, 255, 61, 0.07)";
  ctx.fill();

  ctx.fillStyle = "#d7a36b";
  ctx.fillRect(-4, -11, 8, 7);

  ctx.fillStyle = "#edf5f1";
  ctx.beginPath();
  ctx.arc(0, -10, 8, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = "#b9ff3d";
  ctx.fillRect(-9, -13, 18, 4);

  ctx.fillStyle = "#e9efe9";
  ctx.beginPath();
  ctx.moveTo(-9, -2);
  ctx.lineTo(9, -2);
  ctx.lineTo(7, 11);
  ctx.lineTo(-7, 11);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#293b35";
  ctx.fillRect(-11, 1, 4, 10);
  ctx.fillRect(7, 1, 4, 10);

  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fillStyle = "#66d9cf";
  ctx.fill();

  ctx.fillStyle = "#b9ff3d";
  ctx.fillRect(-5, 11, 3, 9);
  ctx.fillRect(2, 11, 3, 9);
  ctx.restore();
}

function drawParticles() {
  particles.forEach(particle => {
    ctx.globalAlpha = Math.max(0, particle.life);
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x - 2, particle.y - 2, 4, 4);
  });
  ctx.globalAlpha = 1;
}

function draw() {
  ctx.save();
  if (screenShake > 0.5) {
    ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
  }
  drawGrid();
  drawStations();
  drawObstacles();
  drawCores();
  drawHazards();
  drawPlayer();
  drawParticles();
  ctx.restore();

  if (paused) {
    ctx.fillStyle = "rgba(3, 8, 7, 0.62)";
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    ctx.fillStyle = "#edf5f1";
    ctx.textAlign = "center";
    ctx.font = "900 28px Segoe UI";
    ctx.fillText("PAUSED", WORLD.width / 2, WORLD.height / 2);
  }
}

function loop(timestamp) {
  if (state !== "playing") return;
  const dt = Math.min((timestamp - lastTime) / 1000, 0.033);
  lastTime = timestamp;
  if (!paused) update(dt);
  draw();
  if (state === "playing") requestAnimationFrame(loop);
}

window.addEventListener("keydown", event => {
  const key = event.key.toLower();
  if (["w", "a", "s", "d", "e", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift"].includes(key)) {
    event.preventDefault();
  }
  keys[key] = true;
  if (key === "p" || key === "escape") togglePause();
});

window.addEventListener("keyup", event => {
  keys[event.key.toLower()] = false;
});

document.querySelectorAll(".control-pad").forEach(button => {
  const key = button.dataset.key;
  button.addEventListener("pointerdown", event => {
    event.preventDefault();
    keys[key] = true;
  });
  button.addEventListener("pointerup", () => { keys[key] = false; });
  button.addEventListener("pointerleave", () => { keys[key] = false; });
  button.addEventListener("pointercancel", () => { keys[key] = false; });
});

ui.startButton.addEventListener("click", startGame);
ui.restartButton.addEventListener("click", startGame);
ui.pauseButton.addEventListener("click", togglePause);

resetGame();
draw();
