
const BASE_YEAR = 2026;
const BASE_CO2 = 425.62;
const BASE_PH = 8.10;
const PREINDUSTRIAL_CO2 = 278;
const PREINDUSTRIAL_PH = 8.20;
const PH_SENSITIVITY =
  (PREINDUSTRIAL_PH - BASE_PH) /
  Math.log10(BASE_CO2 / PREINDUSTRIAL_CO2);

const SCENARIOS = {
  optimistic: {
    rate: 0.5,
    name: "low growth",
    description: "CO₂ goes up by 0.5 ppm a year."
  },
  realistic: {
    rate: 1.5,
    name: "moderate growth",
    description: "CO₂ goes up by 1.5 ppm a year."
  },
  severe: {
    rate: 2.5,
    name: "high growth",
    description: "CO₂ goes up by 2.5 ppm a year."
  }
};

const REACTIONS = [
  {
    title: "carbon dioxide dissolves",
    description: "CO₂ moves from the air into seawater.",
    equation: "CO₂ (g) ⇌ CO₂ (aq)"
  },
  {
    title: "carbonic acid forms",
    description: "some dissolved CO₂ reacts with water to form carbonic acid.",
    equation: "CO₂ + H₂O ⇌ H₂CO₃"
  },
  {
    title: "hydrogen ions increase",
    description: "carbonic acid can release hydrogen ions. more H⁺ means a lower pH.",
    equation: "H₂CO₃ ⇌ H⁺ + HCO₃⁻"
  },
  {
    title: "less carbonate is available",
    description: "H⁺ reacts with carbonate to form bicarbonate, leaving less carbonate for animals that build shells and skeletons.",
    equation: "H⁺ + CO₃²⁻ ⇌ HCO₃⁻"
  }
];

const LIFE = {
  coral: {
    title: "coral reefs",
    description: "corals build their reefs from calcium carbonate. less carbonate can make that harder."
  },
  shellfish: {
    title: "shellfish",
    description: "oysters, mussels, and other shellfish use calcium carbonate to build shells. lower carbonate can make shell-building harder, especially for the young."
  },
  plankton: {
    title: "tiny plankton",
    description: "some plankton, like pteropods, make tiny calcium carbonate shells. changing seawater chemistry can make those shells harder to build."
  }
};

let year = BASE_YEAR;
let scenario = "realistic";
let metrics;
let animationTimer = null;
let displayPH = BASE_PH;
let time = 0;
let reducedMotion = false;
let canvasResizeObserver = null;
let currentTab = "baseline";
let visited = new Set(["baseline"]);

function co2At(targetYear, key) {
  return BASE_CO2 + SCENARIOS[key].rate * (targetYear - BASE_YEAR);
}

function phAt(co2) {
  return PREINDUSTRIAL_PH -
    PH_SENSITIVITY * Math.log10(co2 / PREINDUSTRIAL_CO2);
}

function hydrogenChange(ph) {
  return (10 ** (BASE_PH - ph) - 1) * 100;
}

function calculate(targetYear, key) {
  const co2 = co2At(targetYear, key);
  const ph = phAt(co2);
  return { co2, ph, hydrogen: hydrogenChange(ph) };
}

function setup() {
  const holder = document.getElementById("sketch-holder");
  const canvas = createCanvas(holder.clientWidth, holder.clientHeight);

  canvas.parent(holder);
  pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
  reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  if ("ResizeObserver" in window) {
    canvasResizeObserver = new ResizeObserver(scheduleCanvasResize);
    canvasResizeObserver.observe(holder);
  }
  window.addEventListener("resize", scheduleCanvasResize);

  bindControls();
  updateSimulation();
  updateProgress();
}

function bindControls() {
  document.getElementById("yearSlider").addEventListener("input", event => {
    year = Number(event.target.value);
    updateSimulation();
  });

  document.getElementById("scenarioSelect").addEventListener("change", event => {
    scenario = event.target.value;
    updateSimulation();
  });

  document.querySelectorAll('input[name="scenarioChoice"]').forEach(input => {
    input.addEventListener("change", event => {
      const scenarioSelect = document.getElementById("scenarioSelect");
      scenarioSelect.value = event.target.value;
      scenarioSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });

    input.addEventListener("click", () => {
      requestAnimationFrame(() => {
        document.getElementById("scenarioDropdown").open = false;
        document.getElementById("scenarioTrigger").focus();
      });
    });
  });

  document.getElementById("resetBtn").addEventListener("click", resetSimulation);
  document.getElementById("playBtn").addEventListener("click", togglePlayback);
  document.getElementById("infoBtn").addEventListener("click", toggleInfo);
  document.getElementById("closeInfoBtn").addEventListener("click", toggleInfo);
  document.getElementById("exploreBtn").addEventListener("click", openExplore);
  document.getElementById("backBtn").addEventListener("click", closeExplore);

  document.querySelectorAll(".tab").forEach(button => {
    button.addEventListener("click", () => showTab(button.dataset.tab));
  });

  document.querySelectorAll(".reaction").forEach(button => {
    button.addEventListener("click", () => {
      showReaction(Number(button.dataset.reaction));
    });
  });

  document.querySelectorAll(".life-card").forEach(button => {
    button.addEventListener("click", () => showLife(button.dataset.life));
  });
}

function updateSimulation() {
  metrics = calculate(year, scenario);

  document.getElementById("yearDisplay").textContent = year;
  document.getElementById("stageYear").textContent = year;
  document.getElementById("stageScenario").textContent = SCENARIOS[scenario].name;
  document.getElementById("scenarioDescription").textContent =
    SCENARIOS[scenario].description;
  syncScenarioDropdown();

  document.getElementById("phDisplay").textContent = metrics.ph.toFixed(2);
  document.getElementById("co2Display").textContent = metrics.co2.toFixed(1);

  const sign = metrics.hydrogen >= 0 ? "+" : "";
  document.getElementById("acidityDisplay").textContent =
    `${sign}${metrics.hydrogen.toFixed(1)}%`;

}

function syncScenarioDropdown() {
  const scenarioSelect = document.getElementById("scenarioSelect");
  document.getElementById("scenarioCurrent").textContent =
    scenarioSelect.options[scenarioSelect.selectedIndex].textContent;

  document.querySelectorAll('input[name="scenarioChoice"]').forEach(input => {
    input.checked = input.value === scenarioSelect.value;
  });
}

function resetSimulation() {
  stopPlayback();
  year = BASE_YEAR;
  scenario = "realistic";

  document.getElementById("yearSlider").value = year;
  document.getElementById("scenarioSelect").value = scenario;

  updateSimulation();
}

function togglePlayback() {
  if (animationTimer) {
    stopPlayback();
    return;
  }

  if (year >= 2100) year = BASE_YEAR;

  document.getElementById("playBtn").textContent = "Ⅱ pause timeline";

  animationTimer = setInterval(() => {
    year = Math.min(2100, year + 1);
    document.getElementById("yearSlider").value = year;
    updateSimulation();

    if (year >= 2100) stopPlayback();
  }, 160);
}

function stopPlayback() {
  clearInterval(animationTimer);
  animationTimer = null;

  const button = document.getElementById("playBtn");
  if (button) button.textContent = "▶ play timeline";
}

function toggleInfo() {
  const box = document.getElementById("infoBox");
  box.hidden = !box.hidden;

  document.getElementById("infoBtn").setAttribute(
    "aria-expanded",
    String(!box.hidden)
  );
}

function openExplore() {
  stopPlayback();
  document.getElementById("simulationPage").hidden = true;
  document.getElementById("explorePage").hidden = false;
  showTab(currentTab);
}

function closeExplore() {
  document.getElementById("explorePage").hidden = true;
  document.getElementById("simulationPage").hidden = false;
  requestAnimationFrame(resizeOceanCanvas);
}

function showTab(name) {
  const tabs = Array.from(document.querySelectorAll(".tab"));
  const previousIndex = tabs.findIndex(button => button.dataset.tab === currentTab);
  const nextIndex = tabs.findIndex(button => button.dataset.tab === name);
  const shouldSlide = name !== currentTab;
  currentTab = name;

  tabs.forEach(button => {
    button.classList.toggle("active", button.dataset.tab === name);
  });

  document.querySelectorAll(".panel").forEach(panel => {
    const active = panel.id === `panel-${name}`;
    panel.hidden = !active;
    panel.classList.toggle("active", active);
    panel.classList.toggle(
      "slide-from-right",
      active && shouldSlide && nextIndex > previousIndex
    );
    panel.classList.toggle(
      "slide-from-left",
      active && shouldSlide && nextIndex < previousIndex
    );
  });

  updateTabIndicator();
  visited.add(name);
  updateProgress();
}

function updateTabIndicator() {
  const tabs = document.querySelector(".tabs");
  const activeTab = tabs.querySelector(".tab.active");
  const tabsRect = tabs.getBoundingClientRect();
  const activeRect = activeTab.getBoundingClientRect();

  tabs.style.setProperty(
    "--indicator-left",
    `${activeRect.left - tabsRect.left - tabs.clientLeft}px`
  );
  tabs.style.setProperty("--indicator-width", `${activeRect.width}px`);
}

function showReaction(index) {
  const item = REACTIONS[index];

  document.querySelectorAll(".reaction").forEach(button => {
    button.classList.toggle(
      "active",
      Number(button.dataset.reaction) === index
    );
  });

  document.getElementById("reactionTitle").textContent = item.title;
  document.getElementById("reactionDescription").textContent = item.description;
  document.getElementById("reactionEquation").textContent = item.equation;

}

function showLife(key) {
  const item = LIFE[key];

  document.querySelectorAll(".life-card").forEach(button => {
    button.classList.toggle("active", button.dataset.life === key);
  });

  document.getElementById("lifeTitle").textContent = item.title;
  document.getElementById("lifeDescription").textContent = item.description;
}

function updateProgress() {
  const tabs = Array.from(document.querySelectorAll(".tab"));
  const count = tabs.filter(button => visited.has(button.dataset.tab)).length;

  document.getElementById("progressText").textContent =
    `${count} of ${tabs.length}`;

  document.getElementById("progressFill").style.width =
    `${(count / tabs.length) * 100}%`;
}

function draw() {
  if (!reducedMotion) {
    time = (time + 0.006) % TWO_PI;
  }

  if (metrics) {
    displayPH = lerp(
      displayPH,
      metrics.ph,
      0.035
    );

    drawBackground();
    drawWaves(displayPH);
  }
}

function drawBackground() {
  const ctx = drawingContext;

  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#b3dce9");
  gradient.addColorStop(0.4, "#5598b6");
  gradient.addColorStop(1, "#174b69");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  push();
  noStroke();
  fill(180, 225, 240, 17);
  ellipse(width * 0.73, height * 0.32, width * 0.75, height * 0.55);
  pop();
}

function drawWaves(ph) {
  const baseY = height * 0.57;
  const severity = constrain(
    (BASE_PH - ph) / 0.25,
    0,
    1
  );

  const calmColor = color(145, 208, 226);
  const affectedColor = color(74, 137, 165);
  const WAVE_LAYERS = 4;

  for (let layer = 0; layer < WAVE_LAYERS; layer++) {
    const depth = layer / (WAVE_LAYERS - 1);
    const amplitude = 24 + depth * 15;
    const frequency = 0.009 + depth * 0.004;
    const speed = 0.7 - depth * 0.23;
    const offsetY = depth * 29;
    const waveColor = lerpColor(
      calmColor,
      affectedColor,
      severity
    );

    waveColor.setAlpha(190 - depth * 45);
    fill(waveColor);
    noStroke();
    beginShape();

    for (let x = -10; x <= width + 10; x += 5) {
      const primaryWave = Math.sin(
        x * frequency +
        time * speed +
        layer * 1.7
      );
      const secondaryWave = Math.sin(
        x * frequency * 0.47 -
        time * speed * 0.65
      );
      const y =
        baseY +
        offsetY +
        primaryWave * amplitude +
        secondaryWave * amplitude * 0.28;

      vertex(x, y);
    }

    vertex(width + 10, height);
    vertex(-10, height);
    endShape(CLOSE);
  }
}

function windowResized() {
  scheduleCanvasResize();
}

function scheduleCanvasResize() {
  requestAnimationFrame(() => {
    resizeOceanCanvas();
    const explorePage = document.getElementById("explorePage");
    if (!explorePage.hidden) updateTabIndicator();
  });
}

function resizeOceanCanvas() {
  const simulationPage = document.getElementById("simulationPage");
  if (!simulationPage || simulationPage.hidden) return;

  const holder = document.getElementById("sketch-holder");
  const canvasWidth = holder.clientWidth;
  const canvasHeight = holder.clientHeight;

  if (
    canvasWidth > 0 &&
    canvasHeight > 0 &&
    (width !== canvasWidth || height !== canvasHeight)
  ) {
    resizeCanvas(canvasWidth, canvasHeight);
  }
}
