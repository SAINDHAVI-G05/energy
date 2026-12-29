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
  consumptionText: document.getElementById("consumptionText"),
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
  pauseIcon: document.getElementById("pauseIcon"),
  routingLoad: document.getElementById("routingLoad"),
  capacityWarning: document.getElementById("capacityWarning"),
  failureBanner: document.getElementById("failureBanner"),
  failureText: document.getElementById("failureText"),
  efficiencyText: document.getElementById("efficiencyText"),
  routingList: document.getElementById("routingList"),
  stageDescription: document.getElementById("stageDescription"),
  stageNameText: document.getElementById("stageNameText"),
  storageText: document.getElementById("storageText"),
  rewardText: document.getElementById("rewardText")
};

const WORLD = { width: 960, height: 540 };
const keys = {};
let state = "menu";
let paused = false;
let lastTime = 0;
let elapsed = 0;
let blackoutTimer = 75;
let energy = 100;
let score = 0;
let screenShake = 0;
let particles = [];
let cores = [];
let hazards = [];
let pulse = 0;
const reserveCapacity = 100;
let coreTarget = 3;
let powerConsumption = 0.6;
let powerProduction = 0;
let selectedStage = "starter";
let routeCapacity = 3.6;
let capacityWarning = "";
const storageCapacity = 100;
let emergencyStorage = 40;
let nextPowerFailure = 18;
let failedMachineId = null;
let efficiencyScore = 0;

const player = {
  x: 480,
  y: 380,
  radius: 13,
  angle: 0,
  invulnerable: 0,
  nearStation: null,
  nearMachine: null,
  managing: false
};

const stations = [
  { x: 145, y: 390, radius: 28, phase: 0, integrity: 100, label: "A" },
  { x: 805, y: 390, radius: 28, phase: 2, integrity: 100, label: "B" },
  { x: 480, y: 135, radius: 28, phase: 4, integrity: 100, label: "C" }
];

const obstacles = [
  { x: 48, y: 238, w: 250, h: 18, type: "wall" },
  { x: 662, y: 238, w: 250, h: 18, type: "wall" },
  { x: 298, y: 48, w: 18, h: 208, type: "wall" },
  { x: 644, y: 48, w: 18, h: 208, type: "wall" },
  { x: 298, y: 284, w: 18, h: 208, type: "wall" },
  { x: 644, y: 284, w: 18, h: 208, type: "wall" },
  { x: 330, y: 260, w: 86, h: 58, type: "machine", machineId: "pump" },
  { x: 544, y: 260, w: 86, h: 58, type: "machine", machineId: "compressor" },
  { x: 438, y: 338, w: 84, h: 34, type: "machine", machineId: "grid" },
  { x: 110, y: 290, w: 70, h: 50, type: "machine", machineId: "reactor" },
  { x: 780, y: 290, w: 70, h: 50, type: "machine", machineId: "elevator" }
];

const machines = [
  { id: "oxygen", name: "Oxygen System", load: 1.0, activationCost: 5, powered: true, priority: 1 },
  { id: "lights", name: "Emergency Lights", load: 0.6, activationCost: 3, powered: true, priority: 2 },
  { id: "security", name: "Security Systems", load: 1.4, activationCost: 7, powered: true, priority: 3 },
  { id: "pump", name: "Coolant Pump", load: 0.8, activationCost: 4, powered: false, priority: 4 },
  { id: "compressor", name: "Air Compressor", load: 1.2, activationCost: 6, powered: false, priority: 5 },
  { id: "grid", name: "Grid Inverter", load: 1.6, activationCost: 8, powered: true, priority: 3 },
  { id: "reactor", name: "Reactor Cooler", load: 2.0, activationCost: 10, powered: false, priority: 4 },
  { id: "elevator", name: "Service Elevator", load: 1.4, activationCost: 7, powered: false, priority: 6 }
];

const rooms = [
  { x: 48, y: 48, w: 250, h: 190, name: "TURBINE HALL", code: "A-01", accent: "#66d9cf" },
  { x: 662, y: 48, w: 250, h: 190, name: "SWITCHGEAR", code: "B-02", accent: "#ffb84d" },
  { x: 316, y: 48, w: 328, h: 190, name: "CONTROL ROOM", code: "C-03", accent: "#b9ff3d" },
  { x: 48, y: 256, w: 250, h: 236, name: "GENERATOR BAY", code: "A-04", accent: "#66d9cf" },
  { x: 662, y: 256, w: 250, h: 236, name: "GRID EXCHANGE", code: "B-05", accent: "#ffb84d" },
  { x: 316, y: 256, w: 328, h: 236, name: "POWER CORE", code: "C-06", accent: "#b9ff3d" }
];

function resetGame() {
  elapsed = 0;
  efficiencyScore = 0;
  coreTarget = selectedStage === "emergency" ? 7 : selectedStage === "medium" ? 5 : 3;
  blackoutTimer = selectedStage === "emergency" ? 45 : selectedStage === "medium" ? 60 : 75;
  routeCapacity = selectedStage === "emergency" ? 7.5 : selectedStage === "medium" ? 5.5 : 3.6;
  capacityWarning = "";
  nextPowerFailure = selectedStage === "emergency" ? 8 : selectedStage === "medium" ? 12 : 20;
  failedMachineId = null;
  if (ui.failureBanner) ui.failureBanner.classList.add("hidden");
  emergencyStorage = selectedStage === "emergency" ? 40 : 100;
  energy = 100;
  powerConsumption = 0.6;
  powerProduction = 0;
  score = 0;
  screenShake = 0;
  particles = [];
  player.x = 480;
  player.y = 380;
  player.invulnerable = 0;
  player.nearStation = null;
  player.nearMachine = null;
  player.managing = false;
  player.angle = 0;
  pulse = 0;
  Object.keys(keys).forEach(key => { keys[key] = false; });
  paused = false;
  ui.pauseIcon.textContent = "Ⅱ";
  stations.forEach(station => { station.integrity = 100; });
  machines.forEach(machine => {
    if (selectedStage === "starter") {
      machine.powered = machine.id === "grid";
    } else if (selectedStage === "medium") {
      machine.powered = ["oxygen", "lights", "security", "grid"].includes(machine.id);
    } else {
      machine.powered = ["oxygen", "lights", "security", "grid"].includes(machine.id);
    }
    machine.failed = false;
  });
  if (ui.stageNameText) {
    ui.stageNameText.textContent = selectedStage === "emergency"
      ? "EMERGENCY"
      : selectedStage === "medium"
        ? "MEDIUM"
        : "STARTER";
  }
  document.querySelectorAll(".stage-choice").forEach(choice => {
    choice.classList.toggle("active", choice.dataset.stage === selectedStage);
  });
  updateRoutingUI();

  cores = selectedStage === "emergency"
    ? [
        { x: 145, y: 145, radius: 10, collected: false, phase: 0 },
        { x: 815, y: 145, radius: 10, collected: false, phase: 1.2 },
        { x: 145, y: 470, radius: 10, collected: false, phase: 2.4 },
        { x: 815, y: 470, radius: 10, collected: false, phase: 3.6 },
        { x: 480, y: 470, radius: 10, collected: false, phase: 4.8 },
        { x: 480, y: 210, radius: 10, collected: false, phase: 6 },
        { x: 480, y: 390, radius: 10, collected: false, phase: 7.2 }
      ]
    : selectedStage === "medium"
    ? [
        { x: 145, y: 145, radius: 10, collected: false, phase: 0 },
        { x: 815, y: 145, radius: 10, collected: false, phase: 1.2 },
        { x: 145, y: 470, radius: 10, collected: false, phase: 2.4 },
        { x: 815, y: 470, radius: 10, collected: false, phase: 3.6 },
        { x: 480, y: 470, radius: 10, collected: false, phase: 4.8 }
      ]
    : [
        { x: 145, y: 145, radius: 10, collected: false, phase: 0 },
        { x: 815, y: 145, radius: 10, collected: false, phase: 1.2 },
        { x: 480, y: 470, radius: 10, collected: false, phase: 2.4 }
      ];

  hazards = selectedStage === "emergency"
    ? [
        { x: 365, y: 262, radius: 18, vx: 48, vy: 0, range: 92, originX: 365 },
        { x: 595, y: 350, radius: 18, vx: 0, vy: -44, range: 78, originY: 350 },
        { x: 480, y: 245, radius: 18, vx: 38, vy: 38, range: 58, originX: 480, originY: 245 },
        { x: 220, y: 420, radius: 14, vx: 30, vy: -30, range: 48, originX: 220, originY: 420 }
      ]
    : selectedStage === "medium"
    ? [
        { x: 365, y: 262, radius: 16, vx: 42, vy: 0, range: 88, originX: 365 },
        { x: 595, y: 350, radius: 16, vx: 0, vy: -38, range: 70, originY: 350 },
        { x: 480, y: 245, radius: 16, vx: 32, vy: 32, range: 55, originX: 480, originY: 245 }
      ]
    : [
        { x: 480, y: 245, radius: 14, vx: 24, vy: 24, range: 42, originX: 480, originY: 245 }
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
  const remainingReserve = selectedStage === "emergency"
    ? emergencyStorage
    : energy;
  const rewardPoints = won
    ? Math.ceil(remainingReserve * 10 + score * 100)
    : 0;
  efficiencyScore = rewardPoints;
  ui.endEyebrow.textContent = won ? "Sector 7 stabilized" : "Sector 7 emergency";
  ui.endTitle.textContent = won ? "GRID SAVED" : "GRID COLLAPSED";
  ui.restartButton.textContent = won
    ? selectedStage === "starter"
      ? "PLAY MEDIUM STAGE"
      : selectedStage === "medium"
        ? "PLAY EMERGENCY STAGE"
        : "PLAY AGAIN"
    : "TRY AGAIN";
  const wastedPower = hasWastedMachinePower();
  ui.endMessage.textContent = won
    ? selectedStage === "emergency"
      ? `Emergency storage stabilized. ${score} cores recovered with ${Math.ceil(emergencyStorage)}% battery remaining. Efficiency reward: +${rewardPoints}.`
      : selectedStage === "medium"
        ? `Medium grid restored. ${score} cores recovered with ${Math.ceil(energy)}% reserve remaining. Efficiency reward: +${rewardPoints}.`
      : wastedPower
        ? "Task complete, but turn off the coolant pump and compressor to finish efficiently."
        : `You recovered ${score} cores with ${Math.ceil(energy)}% power remaining and no wasted electricity. Efficiency reward: +${rewardPoints}.`
    : selectedStage === "emergency" && emergencyStorage <= 0
      ? "Emergency battery storage reached 0%. The facility could not be sustained."
      : blackoutTimer <= 0
        ? "The survival timer expired before all required cores were recovered."
        : energy <= 0
          ? "The power reserve reached 0%. The grid collapsed."
          : "The grid could not satisfy all stage requirements.";
  ui.gameOverlay.classList.remove("hidden");
}

function hasWastedMachinePower() {
  return machines.some(machine =>
    ["pump", "compressor", "reactor", "elevator"].includes(machine.id) && machine.powered
  );
}

function togglePause() {
  if (state !== "playing") return;
  paused = !paused;
  if (paused) Object.keys(keys).forEach(key => { keys[key] = false; });
  ui.pauseIcon.textContent = paused ? "▶" : "Ⅱ";
}

function updateRoutingUI() {
  let routeLoad = 0;
  if (ui.routingList) {
    const visibleMachines = selectedStage === "emergency"
      ? [...machines].sort((a, b) => a.priority - b.priority)
      : selectedStage === "medium"
        ? machines.filter(machine => ["oxygen", "lights", "security", "grid", "pump"].includes(machine.id))
        : machines.filter(machine => ["pump", "compressor", "grid"].includes(machine.id));
    if (ui.routingList.dataset.stage !== selectedStage) {
      ui.routingList.innerHTML = visibleMachines
        .map((machine, index) => `
          <button class="machine-switch${machine.powered ? " active" : ""}" type="button" role="switch"
            aria-checked="${machine.powered}" aria-label="Turn ${machine.name} ${machine.powered ? "off" : "on"}"
            data-machine="${machine.id}">
            <span>${String(index + 1).padStart(2, "0")} ${machine.name.toUpperCase()}
              <small class="switch-cost">${machine.load.toFixed(1)} MW</small>
              <small class="priority-label">P${machine.priority} ${machine.priority <= 3 ? "CRITICAL" : "SHEDDABLE"}</small>
            </span>
            <span class="toggle-track" aria-hidden="true"><span class="toggle-knob"></span></span>
          </button>
        `).join("");
      ui.routingList.dataset.stage = selectedStage;
    }
    ui.routingList.querySelectorAll(".machine-switch").forEach(button => {
      const machine = machines.find(item => item.id === button.dataset.machine);
      if (!machine) return;
      button.classList.toggle("active", machine.powered);
      button.classList.toggle("failed", machine.failed);
      button.setAttribute("aria-checked", String(machine.powered));
      button.setAttribute("aria-label", machine.failed
        ? `${machine.name} failed; press R to repair`
        : `Turn ${machine.name} ${machine.powered ? "off" : "on"}`);
    });
  }
  machines.forEach(machine => {
    if (machine.powered && !machine.failed) routeLoad += machine.load;
  });
  if (ui.routingLoad) {
    ui.routingLoad.textContent = `${routeLoad.toFixed(1)} / ${routeCapacity.toFixed(1)} MW`;
    ui.routingLoad.style.color = routeLoad > routeCapacity
      ? "#ff6b52"
      : routeLoad >= routeCapacity * 0.85
        ? "#ffb84d"
        : "#66d9cf";
  }
  if (ui.capacityWarning) {
    const routeLoad = machines.reduce((sum, machine) =>
      sum + (machine.powered && !machine.failed ? machine.load : 0), 0);
    ui.capacityWarning.textContent = capacityWarning || (routeLoad >= routeCapacity
      ? "AT GRID LIMIT"
      : routeLoad >= routeCapacity * 0.85
        ? "GRID UNDER HIGH LOAD"
        : "WITHIN GRID LIMIT");
    ui.capacityWarning.className = "capacity-warning" + (capacityWarning || routeLoad >= routeCapacity
      ? " warning"
      : routeLoad >= routeCapacity * 0.85
        ? " caution"
        : "");
  }
}

function triggerRandomFailure() {
  if (state !== "playing") return;
  const candidates = machines.filter(machine => machine.powered && !machine.failed);
  if (candidates.length === 0) return;
  const machine = candidates[Math.floor(Math.random() * candidates.length)];
  machine.failed = true;
  machine.powered = false;
  failedMachineId = machine.id;
  if (selectedStage === "emergency") {
    emergencyStorage = Math.max(0, emergencyStorage - 8);
  } else {
    energy = Math.max(0, energy - 5);
  }

  if (selectedStage !== "starter") {
    const station = stations[Math.floor(Math.random() * stations.length)];
    station.integrity = Math.max(0, station.integrity - 18);
  }

  if (ui.failureBanner && ui.failureText) {
    ui.failureText.textContent = `${machine.name} — Press R to repair`;
    ui.failureBanner.classList.remove("hidden");
  }
  screenShake = 10;
  updateRoutingUI();
}

function repairFailedSystem() {
  if (state !== "playing" || paused) return;
  if (!failedMachineId) return;
  const machine = machines.find(item => item.id === failedMachineId);
  if (!machine) return;
  const repairCost = selectedStage === "emergency" ? 8 : 5;
  const reserveAvailable = selectedStage === "emergency" ? emergencyStorage : energy;
  if (reserveAvailable >= repairCost) {
    if (selectedStage === "emergency") {
      emergencyStorage = Math.max(0, emergencyStorage - repairCost);
    } else {
      energy -= repairCost;
    }
    machine.failed = false;
    machine.powered = true;
    failedMachineId = null;
    if (ui.failureBanner) ui.failureBanner.classList.add("hidden");
  }
  capacityWarning = "";
  updateRoutingUI();
}

function toggleMachine(machineId) {
  if (state !== "playing" || paused) return;
  const machine = machines.find(item => item.id === machineId);
  if (!machine) return;
  if (machine.failed) {
    capacityWarning = `${machine.name} is failed — press R to repair`;
    updateRoutingUI();
    return;
  }
  if (selectedStage === "emergency" && machine.priority <= 3) {
    capacityWarning = `${machine.name} is protected by emergency priority`;
    updateRoutingUI();
    return;
  }
  if (!machine.powered) {
    const activeLoad = machines.reduce((sum, item) =>
      sum + (item.powered && !item.failed ? item.load : 0), 0);
    if (activeLoad + machine.load > routeCapacity) {
      capacityWarning = `${machine.name} needs ${machine.load.toFixed(1)} MW — budget full`;
      if (state === "playing") screenShake = 6;
      updateRoutingUI();
      return;
    }
  }
  machine.powered = !machine.powered;
  if (machine.powered && state === "playing") {
    energy = Math.max(0, energy - machine.activationCost);
  }
  capacityWarning = "";
  updateRoutingUI();
}

function updateUI() {
  const energyValue = Math.max(0, Math.ceil(energy));
  ui.energyText.textContent = `${energyValue} / ${reserveCapacity}`;
  ui.energyBar.style.width = `${energyValue}%`;
  ui.energyBar.className = "meter-fill energy-fill";
  if (energyValue <= 25) ui.energyBar.classList.add("critical");
  else if (energyValue <= 50) ui.energyBar.classList.add("warning");

  const seconds = Math.max(0, Math.ceil(blackoutTimer));
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  ui.timerText.textContent = `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
  ui.timerText.style.color = seconds <= 15 ? "#ff6b52" : "#edf5f1";
  ui.scoreText.textContent = `${score} / ${coreTarget}`;
  const averageIntegrity = stations.reduce((sum, station) => sum + station.integrity, 0) / stations.length;
  ui.stationText.textContent = averageIntegrity >= 70 ? "ONLINE" : averageIntegrity >= 35 ? "UNSTABLE" : "CRITICAL";
  ui.consumptionText.textContent = `${powerConsumption.toFixed(1)} / SEC`;
  updateRoutingUI();
  if (ui.storageText) {
    ui.storageText.textContent = `${Math.ceil(emergencyStorage)} / ${storageCapacity}`;
  }
  if (ui.rewardText) {
    const liveReserve = selectedStage === "emergency" ? emergencyStorage : energy;
    const liveReward = score * 100 + Math.max(0, Math.floor(liveReserve * 2));
    ui.rewardText.textContent = `+${efficiencyScore > 0 ? efficiencyScore : liveReward}`;
  }
  if (selectedStage === "emergency") {
    ui.efficiencyText.textContent = `STORAGE ${Math.ceil(emergencyStorage)}%`;
    ui.efficiencyText.style.color = emergencyStorage <= 15 ? "#ff6b52" : "#66d9cf";
  } else if (selectedStage === "medium") {
    ui.efficiencyText.textContent = `${machines.filter(machine => machine.powered).length} / 5 MACHINES`;
    ui.efficiencyText.style.color = "#66d9cf";
  } else {
    ui.efficiencyText.textContent = hasWastedMachinePower() ? "WASTING POWER" : "EFFICIENCY PASS";
    ui.efficiencyText.style.color = hasWastedMachinePower() ? "#ffb84d" : "#b9ff3d";
  }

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
  nextPowerFailure -= dt;
  if (selectedStage !== "starter" && nextPowerFailure <= 0 && !failedMachineId) {
    triggerRandomFailure();
    nextPowerFailure = selectedStage === "emergency"
      ? 9 + Math.random() * 7
      : 14 + Math.random() * 9;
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
  powerConsumption = 0.6;
  powerProduction = 0;
  if (moving) powerConsumption += 0.35;
  if (boosting) powerConsumption += 2.2;
  if (selectedStage === "emergency" && emergencyStorage <= 20) {
    machines.forEach(machine => {
      if (machine.priority >= 4) machine.powered = false;
    });
  }
  powerConsumption += machines.reduce((sum, machine) =>
    sum + (machine.powered && !machine.failed ? machine.load : 0), 0);
  if (machines.find(machine => machine.id === "elevator")?.powered) powerConsumption -= 0.25;

  const nextX = player.x + dx * speed * dt;
  const nextY = player.y + dy * speed * dt;
  if (!isBlocked(nextX, player.y, player.radius)) player.x = nextX;
  if (!isBlocked(player.x, nextY, player.radius)) player.y = nextY;

  player.nearMachine = null;
  obstacles.forEach(rect => {
    if (rect.type !== "machine") return;
    const centerX = rect.x + rect.w / 2;
    const centerY = rect.y + rect.h / 2;
    const distance = Math.hypot(player.x - centerX, player.y - centerY);
    if (distance < 58) {
      player.nearMachine = machines.find(machine => machine.id === rect.machineId) || null;
    }
  });

  player.nearStation = null;
  stations.forEach(station => {
    const decayRate = selectedStage === "emergency" ? 0.52 : selectedStage === "medium" ? 0.34 : 0.16;
    let stationDecay = decayRate;
    if (machines.find(machine => machine.id === "pump")?.powered) stationDecay -= 0.08;
    if (machines.find(machine => machine.id === "reactor")?.powered) stationDecay -= 0.12;
    station.integrity = Math.max(0, station.integrity - Math.max(0.04, stationDecay) * dt);

    const distance = Math.hypot(player.x - station.x, player.y - station.y);
    if (distance < station.radius + player.radius + 16) {
      player.nearStation = station;
    }
    if (station.integrity > 20) {
      powerProduction += selectedStage === "medium" ? 0.55 : 0.7;
    }
  });
  if (machines.find(machine => machine.id === "compressor")?.powered) powerProduction += 0.35;
  if (machines.find(machine => machine.id === "grid")?.powered) powerProduction += 0.25;

  player.managing = Boolean(player.nearStation && keys.e && energy > 5);
  if (player.managing) {
    player.nearStation.integrity = Math.min(100, player.nearStation.integrity + 18 * dt);
    powerConsumption += 4.0;
  }

  const netPower = powerProduction - powerConsumption;
  if (selectedStage === "emergency") {
    if (netPower < 0 && emergencyStorage > 0) {
      emergencyStorage = Math.max(0, emergencyStorage + netPower * 1.25 * dt);
      energy = Math.max(0, Math.min(reserveCapacity, energy + netPower * 0.15 * dt));
    } else if (netPower > 0) {
      emergencyStorage = Math.min(storageCapacity, emergencyStorage + netPower * 0.55 * dt);
      energy = Math.max(0, Math.min(reserveCapacity, energy + netPower * 0.35 * dt));
    } else {
      energy = Math.max(0, Math.min(reserveCapacity, energy + netPower * dt));
    }
  } else {
    energy = Math.max(0, Math.min(reserveCapacity, energy + netPower * dt));
  }

  if (player.nearMachine) {
    ui.interactionPrompt.classList.remove("hidden");
    ui.interactionTitle.textContent = player.nearMachine.name.toUpperCase();
    if (player.nearMachine.failed) {
      ui.interactionDetail.textContent = "Machine failed — press R to repair";
    } else if (selectedStage === "emergency" && player.nearMachine.priority <= 3) {
      ui.interactionDetail.textContent = "Protected system — ON";
    } else {
      ui.interactionDetail.textContent = player.nearMachine.powered
        ? `ON — press E to shut down`
        : `OFF — press E to start`;
    }
  } else if (player.nearStation) {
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
        energy = Math.min(100, energy + 15);
        if (selectedStage === "emergency") {
          emergencyStorage = Math.min(storageCapacity, emergencyStorage + 18);
        }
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
      if (selectedStage === "emergency") {
        emergencyStorage = Math.max(0, emergencyStorage - 12);
      } else {
        energy -= 8;
      }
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

  if ((selectedStage !== "emergency" && energy <= 0) || blackoutTimer <= 0 ||
      (selectedStage === "emergency" && emergencyStorage <= 0)) {
    endGame(false);
    updateUI();
    return;
  }

  let completed = false;
  if (selectedStage === "starter") {
    completed = score >= coreTarget && !hasWastedMachinePower();
  } else if (selectedStage === "emergency") {
    completed = score >= coreTarget && emergencyStorage > 0;
  } else {
    completed = score >= coreTarget;
  }

  if (completed) endGame(true);
  updateUI();
}

function drawGrid() {
  ctx.fillStyle = "#09110f";
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  rooms.forEach(room => {
    ctx.fillStyle = "rgba(25, 42, 36, 0.42)";
    ctx.fillRect(room.x, room.y, room.w, room.h);
    ctx.strokeStyle = "rgba(164, 190, 178, 0.16)";
    ctx.lineWidth = 1;
    ctx.strokeRect(room.x + 0.5, room.y + 0.5, room.w - 1, room.h - 1);

    ctx.fillStyle = room.accent;
    ctx.globalAlpha = 0.7;
    ctx.fillRect(room.x + 12, room.y + 12, 30, 3);
    ctx.globalAlpha = 1;

    ctx.fillStyle = "#83968f";
    ctx.textAlign = "left";
    ctx.font = "800 8px Segoe UI";
    ctx.fillText(room.code, room.x + 48, room.y + 17);
    ctx.fillStyle = "#c3d0cb";
    ctx.font = "900 10px Segoe UI";
    ctx.fillText(room.name, room.x + 12, room.y + 30);
  });

  ctx.save();
  ctx.setLineDash([8, 7]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(102, 217, 207, 0.38)";
  ctx.beginPath();
  ctx.moveTo(145, 390);
  ctx.lineTo(145, 238);
  ctx.lineTo(480, 238);
  ctx.lineTo(480, 135);
  ctx.lineTo(805, 135);
  ctx.lineTo(805, 390);
  ctx.stroke();
  ctx.restore();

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
    ctx.fillStyle = rect.type === "machine" ? "#26352f" : "#1b2824";
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = rect.type === "machine"
      ? "rgba(102, 217, 207, 0.48)"
      : "rgba(185, 255, 61, 0.22)";
    ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1);

    if (rect.type === "machine") {
      const machine = machines.find(item => item.id === rect.machineId);
      const powered = machine ? machine.powered && !machine.failed : false;
      ctx.fillStyle = "#111916";
      ctx.fillRect(rect.x + 8, rect.y + 8, rect.w - 16, rect.h - 16);
      ctx.fillStyle = powered ? "#66d9cf" : "#6f7d78";
      ctx.shadowColor = powered ? "#66d9cf" : "transparent";
      ctx.shadowBlur = 8;
      ctx.fillRect(rect.x + 14, rect.y + 14, 8, 8);
      ctx.fillRect(rect.x + rect.w - 22, rect.y + 14, 8, 8);
      ctx.shadowBlur = 0;

      ctx.fillStyle = "rgba(185, 255, 61, 0.7)";
      for (let x = rect.x + 30; x < rect.x + rect.w - 12; x += 14) {
        ctx.fillRect(x, rect.y + rect.h - 12, 7, 3);
      }

      if (machine) {
        ctx.fillStyle = machine.failed
          ? "#ff6b52"
          : powered
            ? "#b9ff3d"
            : "#9eaaa5";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.font = "900 8px Segoe UI";
        ctx.fillText(machine.failed ? "FAILED" : powered ? "ON" : "OFF",
          rect.x + rect.w / 2, rect.y - 8);
      }
    } else {
      ctx.fillStyle = "rgba(185, 255, 61, 0.12)";
      ctx.fillRect(rect.x + 4, rect.y + 4, rect.w - 8, 3);
    }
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

    if (station.label === "A") {
      ctx.save();
      ctx.translate(station.x, station.y);
      ctx.rotate(pulse * (online ? 1.4 : 0.15));
      ctx.strokeStyle = online ? "#b9ff3d" : "#ff6b52";
      ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(4, 0);
        ctx.lineTo(13, -4);
        ctx.lineTo(13, 4);
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    } else if (station.label === "B") {
      ctx.fillStyle = online ? "#ffb84d" : "#ff6b52";
      ctx.fillRect(station.x - 10, station.y - 9, 20, 18);
      ctx.fillStyle = "#17261f";
      ctx.fillRect(station.x - 6, station.y - 5, 12, 10);
      ctx.fillStyle = online ? "#66d9cf" : "#ff6b52";
      ctx.fillRect(station.x - 3, station.y - 7, 6, 14);
    } else {
      ctx.fillStyle = "#17261f";
      ctx.fillRect(station.x - 12, station.y - 10, 24, 20);
      ctx.strokeStyle = online ? "#b9ff3d" : "#ff6b52";
      ctx.strokeRect(station.x - 12, station.y - 10, 24, 20);
      ctx.fillStyle = online ? "#66d9cf" : "#ff6b52";
      ctx.fillRect(station.x - 7, station.y - 5, 14, 3);
      ctx.fillRect(station.x - 7, station.y + 2, 14, 3);
    }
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
  if (["w", "a", "s", "d", "e", "r", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift"].includes(key)) {
    event.preventDefault();
  }
  if (key === "p" || key === "escape") togglePause();
  if (state !== "playing" || paused) return;
  keys[key] = true;
  if (key === "r") repairFailedSystem();
  if (key === "e" && !event.repeat && player.nearMachine) {
    toggleMachine(player.nearMachine.id);
  }
});

window.addEventListener("keyup", event => {
  keys[event.key.toLower()] = false;
});

document.querySelectorAll(".control-pad").forEach(button => {
  const key = button.dataset.key;
  button.addEventListener("pointerdown", event => {
    event.preventDefault();
    if (state !== "playing" || paused) return;
    if (button.dataset.action === "repair") {
      repairFailedSystem();
      return;
    }
    if (!key) return;
    keys[key] = true;
    if (key === "e" && player.nearMachine) toggleMachine(player.nearMachine.id);
  });
  button.addEventListener("pointerup", () => { keys[key] = false; });
  button.addEventListener("pointerleave", () => { keys[key] = false; });
  button.addEventListener("pointercancel", () => { keys[key] = false; });
});

ui.startButton.addEventListener("click", startGame);
ui.restartButton.addEventListener("click", () => {
  if (state === "won") {
    if (selectedStage === "starter") {
      selectedStage = "medium";
    } else if (selectedStage === "medium") {
      selectedStage = "emergency";
    }
  }
  startGame();
});
ui.pauseButton.addEventListener("click", togglePause);
ui.routingList.addEventListener("click", event => {
  const button = event.target.closest(".machine-switch");
  if (button) toggleMachine(button.dataset.machine);
});
document.querySelectorAll(".stage-choice").forEach(button => {
  button.addEventListener("click", () => {
    selectedStage = button.dataset.stage;
    document.querySelectorAll(".stage-choice").forEach(choice => {
      choice.classList.toggle("active", choice === button);
    });
    if (selectedStage === "emergency") {
      ui.stageDescription.textContent = "Prioritize oxygen, lights, and security. Noncritical systems automatically shed below 20% storage. Collect 7 cores in 45 seconds.";
    } else if (selectedStage === "medium") {
      ui.stageDescription.textContent = "Balance 5 machines across 5 cores. Station decay is faster and three hazards patrol the facility.";
    } else {
      ui.stageDescription.textContent = "Collect 3 cores with the coolant pump and compressor switched off. Use only the grid inverter to avoid wasting electricity.";
    }
    resetGame();
  });
});

canvas.addEventListener("pointerdown", event => {
  if (state !== "playing" || paused) return;
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * (WORLD.width / rect.width);
  const y = (event.clientY - rect.top) * (WORLD.height / rect.height);
  const machineObstacle = obstacles.find(rectItem =>
    rectItem.type === "machine" &&
    x >= rectItem.x &&
    x <= rectItem.x + rectItem.w &&
    y >= rectItem.y &&
    y <= rectItem.y + rectItem.h
  );
  if (machineObstacle) toggleMachine(machineObstacle.machineId);
});

resetGame();
draw();
