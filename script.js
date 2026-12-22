/*
  MODEL:
  1. Atmospheric CO2 follows a user-selected linear scenario.
  2. Surface ocean pH follows a calibrated logarithmic approximation.
  3. Hydrogen-ion change is calculated from the pH difference.
*/


// constants

const BASE_YEAR = 2025;
const BASE_CO2 = 425.62;

const PREINDUSTRIAL_CO2 = 278;
const PREINDUSTRIAL_PH = 8.20;

const BASE_PH = 8.10;

// Calibrate sensitivity against two reference points:

// 278 ppm     -> pH 8.20
// 425.62 ppm  -> pH 8.10

const PH_SENSITIVITY =
  (PREINDUSTRIAL_PH - BASE_PH) /
  Math.log10(BASE_CO2 / PREINDUSTRIAL_CO2);


// possible scenarios

const SCENARIOS = {

  optimistic: {
    growthRate: 0.5,
    description:
      "Assumes atmospheric CO₂ increases by 0.5 ppm annually."
  },

  realistic: {
    growthRate: 1.5,
    description:
      "Assumes atmospheric CO₂ increases by 1.5 ppm annually."
  },

  severe: {
    growthRate: 2.5,
    description:
      "Assumes atmospheric CO₂ increases by 2.5 ppm annually."
  }

};


// state

let time = 0;

let selectedYear = BASE_YEAR;
let selectedScenario = "realistic";

let displayPH = BASE_PH;

let currentMetrics = null;

let yearSlider;
let scenarioSelect;
let yearDisplay;

let phDisplay;
let co2Display;
let acidityDisplay;

let stageYear;
let stageScenario;
let scenarioDescription;

let resetBtn;

let infoBtn;
let closeInfoBtn;
let infoBox;

let reducedMotion = false;


// MATH

//Calculate atmospheric CO2 concentration.
// C(y) = C0 + r * (y - y0)

 /* @param {number} year
 * @param {string} scenario
 * @returns {number} CO2 concentration in ppm
 */

function computeCO2(year, scenario) {

  const assumptions = SCENARIOS[scenario];

  if (!assumptions) {
    throw new Error(`Unknown scenario: ${scenario}`);
  }

  if (!Number.isFinite(year)) {
    throw new Error("Year must be a finite number.");
  }

  const elapsedYears = year - BASE_YEAR;
  return BASE_CO2 +
    assumptions.growthRate * elapsedYears;

}


// Calculate estimated ocean surface pH.
// pH(C) = pH_preindustrial- k * log10(C / C_preindustrial)

 // Two-point calibrated approximation; does NOT solve carbonate equilibrium
 /*
 @param {number} co2
 @returns {number} estimated pH
 */

function computePH(co2) {

  if (!Number.isFinite(co2) || co2 <= 0) {
    throw new Error("CO2 must be a positive finite number.");
  }

  return PREINDUSTRIAL_PH -
    PH_SENSITIVITY *
    Math.log10(co2 / PREINDUSTRIAL_CO2);

}

// Calculate percentage change in hydrogen-ion
// Activity relative to the 2025 reference pH.

// H+ ratio = 10^(pH_reference - pH_current)

// Percentage change = (ratio - 1) * 100

/* @param {number} ph
 @returns {number} percentage change
*/

function computeHydrogenIonChange(ph) {

  if (!Number.isFinite(ph)) {
    throw new Error("pH must be a finite number.");
  }

  const ratio = Math.pow(10, BASE_PH - ph);
  return (ratio - 1) * 100;

}

// calculate all metrics for a given year and scenario
// keep all displayed values consistent

function calculateMetrics(year, scenario) {
  const co2 = computeCO2(year, scenario);
  const ph = computePH(co2);
  const hydrogenIonChange =
    computeHydrogenIonChange(ph);

  return {
    year,
    scenario,
    co2,
    ph,
    hydrogenIonChange
  };

}

// model validation
function runModelChecks() {
  // Reference CO2
  console.assert(
    computeCO2(BASE_YEAR, "realistic") === BASE_CO2,
    "Reference CO2 calculation failed."
  );

  // Reference pH
  console.assert(
    Math.abs(computePH(BASE_CO2) - BASE_PH) < 1e-10,
    "Reference pH calibration failed."
  );

  // Reference hydrogen-ion change
  console.assert(
    Math.abs(computeHydrogenIonChange(BASE_PH)) < 1e-10,
    "Reference hydrogen-ion calculation failed."
  );

  // CO2 increase over time
  console.assert(
    computeCO2(2100, "severe") >
    computeCO2(2025, "severe"),
    "CO2 should increase over time."
  );

  // pH decrease as CO2 increases
  console.assert(
    computePH(500) < computePH(425.62),
    "pH should decrease as CO2 increases."
  );

  // Scenario ordering
  console.assert(
    computeCO2(2100, "optimistic") <
    computeCO2(2100, "realistic") &&
    computeCO2(2100, "realistic") <
    computeCO2(2100, "severe"),
    "Scenario ordering failed."
  );


  // Hydrogen-ion percentage
  const testChange = computeHydrogenIonChange(8.0);

  console.assert(
    Math.abs(testChange - 25.8925) < 0.01,
    "Hydrogen-ion percentage calculation failed."
  );

  console.info("acidtide: mathematical checks completed.");
}

function setup() {

  const holder = document.getElementById("sketch-holder");

  const canvas = createCanvas(
    holder.clientWidth,
    holder.clientHeight
  );

  canvas.parent("sketch-holder");

  pixelDensity(
    Math.min(window.devicePixelRatio || 1, 2)
  );

  noStroke();

  reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  yearSlider = document.getElementById("yearSlider");

  scenarioSelect =
    document.getElementById("scenarioSelect");

  yearDisplay =
    document.getElementById("yearDisplay");

  phDisplay =
    document.getElementById("phDisplay");

  co2Display =
    document.getElementById("co2Display");

  acidityDisplay =
    document.getElementById("acidityDisplay");

  stageYear =
    document.getElementById("stageYear");

  stageScenario =
    document.getElementById("stageScenario");

  scenarioDescription =
    document.getElementById("scenarioDescription");

  resetBtn =
    document.getElementById("resetBtn");

  infoBtn =
    document.getElementById("infoBtn");

  closeInfoBtn =
    document.getElementById("closeInfoBtn");

  infoBox =
    document.getElementById("infoBox");


  // events
  yearSlider.addEventListener(
    "input",
    updateSimulation
  );

  scenarioSelect.addEventListener(
    "change",
    updateSimulation
  );

  resetBtn.addEventListener(
    "click",
    resetSimulation
  );

  infoBtn.addEventListener(
    "click",
    toggleInfo
  );

  closeInfoBtn.addEventListener(
    "click",
    toggleInfo
  );


  // init
  runModelChecks();
  updateSimulation();

}


// interface update(s)/ing

function updateSimulation() {

  selectedYear = Number(yearSlider.value);
  selectedScenario = scenarioSelect.value;

  currentMetrics = calculateMetrics(
    selectedYear,
    selectedScenario
  );

  yearDisplay.textContent = selectedYear;
  stageYear.textContent = selectedYear;


  // types of secnarios
  const scenarioNames = {
    optimistic: "optimistic scenario",
    realistic: "realistic scenario",
    severe: "severe scenario"

  };

  stageScenario.textContent =
    scenarioNames[selectedScenario];

  scenarioDescription.textContent =
    SCENARIOS[selectedScenario].description;


  // metricss
  phDisplay.textContent =
    currentMetrics.ph.toFixed(2);

  co2Display.textContent =
    currentMetrics.co2.toFixed(1);

  const change =
    currentMetrics.hydrogenIonChange;

  acidityDisplay.textContent =
    `${change >= 0 ? "+" : ""}${change.toFixed(1)}%`;

}


// reset to original state
function resetSimulation() {
  yearSlider.value = BASE_YEAR;
  scenarioSelect.value = "realistic";
  updateSimulation();
}

// display info panel
function toggleInfo() {

  const isHidden = infoBox.hidden;

  infoBox.hidden = !isHidden;

  infoBtn.setAttribute(
    "aria-expanded",
    String(isHidden)
  );

}

// animation
function draw() {

  if (!reducedMotion) {
    time = (time + 0.006) % TWO_PI;
  }

  if (currentMetrics) {

    displayPH = lerp(
      displayPH,
      currentMetrics.ph,
      0.035
    );

    drawBackground();

    drawWaves(displayPH);

  }

}

// bg
function drawBackground() {

  const ctx = drawingContext;

  const gradient = ctx.createLinearGradient(
    0,
    0,
    0,
    height
  );

  gradient.addColorStop(0, "#b3dce9");
  gradient.addColorStop(0.4, "#5598b6");
  gradient.addColorStop(1, "#174b69");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  // some light
  push();

  noStroke();

  fill(180, 225, 240, 17);

  ellipse(
    width * 0.73,
    height * 0.32,
    width * 0.75,
    height * 0.55
  );

  pop();

}

// WAVES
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


  for (
    let layer = 0;
    layer < WAVE_LAYERS;
    layer++
  ) {
    // wave math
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


    for (
      let x = -10;
      x <= width + 10;
      x += 5
    ) {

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

// make it responsive
function windowResized() {

  const holder =
    document.getElementById("sketch-holder");

  if (!holder) return;

  resizeCanvas(
    holder.clientWidth,
    holder.clientHeight
  );

}