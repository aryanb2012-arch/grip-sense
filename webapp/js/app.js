import { MOBILITY_PRESETS, computeCadParameters, buildFusion360Payload } from './math.js';
import { GripStudioViewer } from './viewer.js';
import { LiveHandTracker } from './handTracker.js';
import { initFeedbackSystem } from './feedback.js';

// Core reactive state for Option A (Flat-Printed Fingerless Forearm-to-PIP TPU Wrap)
const state = {
  mcp: MOBILITY_PRESETS.moderate.mcp,
  pip: MOBILITY_PRESETS.moderate.pip,
  wristExt: MOBILITY_PRESETS.moderate.wristExt,
  forearmLen: MOBILITY_PRESETS.moderate.forearmLen,
  wallThickness: MOBILITY_PRESETS.moderate.wallThickness,
  activePreset: 'moderate',
  liveSync: true,
};

let currentCad = computeCadParameters(state);

// Toast helper
const toastEl = document.getElementById('toast');
let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3200);
}

// Hotspot Popover elements
const hotspotPopover = document.getElementById('hotspot-popover');
const hotspotTitle = document.getElementById('hotspot-title');
const hotspotDesc = document.getElementById('hotspot-desc');
const hotspotClose = document.getElementById('hotspot-close');

// Initialize 3D Studio Viewer
const viewer = new GripStudioViewer({
  canvas: document.getElementById('three-canvas'),
  hotspotsLayer: document.getElementById('hotspots-layer'),
  onHotspotSelect: (h) => {
    hotspotTitle.textContent = h.title;
    hotspotDesc.textContent = h.description;
    hotspotPopover.classList.remove('hidden');
  },
});

hotspotClose.addEventListener('click', () => {
  hotspotPopover.classList.add('hidden');
  viewer.clearSelectedHotspot();
});

// UI Slider & Telemetry References
const sliders = {
  mcp: document.getElementById('slider-mcp'),
  pip: document.getElementById('slider-pip'),
  wristExt: document.getElementById('slider-wrist'),
  forearmLen: document.getElementById('slider-forearm'),
  wallThickness: document.getElementById('slider-wall'),
};

const sliderValues = {
  mcp: document.getElementById('val-mcp'),
  pip: document.getElementById('val-pip'),
  wristExt: document.getElementById('val-wrist'),
  forearmLen: document.getElementById('val-forearm'),
  wallThickness: document.getElementById('val-wall'),
};

function syncAllUI(rebuildMesh = true) {
  currentCad = computeCadParameters(state);

  // Sync slider positions & JetBrains Mono readouts
  sliders.mcp.value = state.mcp;
  sliders.pip.value = state.pip;
  sliders.wristExt.value = state.wristExt;
  sliders.forearmLen.value = state.forearmLen;
  sliders.wallThickness.value = state.wallThickness;

  sliderValues.mcp.textContent = `${state.mcp}°`;
  sliderValues.pip.textContent = `${state.pip}°`;
  sliderValues.wristExt.textContent = `${state.wristExt}°`;
  sliderValues.forearmLen.textContent = `${state.forearmLen} mm`;
  sliderValues.wallThickness.textContent = `${state.wallThickness.toFixed(1)} mm`;

  // Update Hero KPIs & Viewport Telemetry Strip
  document.getElementById('kpi-strain').textContent = `-${currentCad.strainReductionPct}%`;
  document.getElementById('kpi-length').textContent = `${currentCad.totalLength} mm`;
  document.getElementById('kpi-print').textContent = `~${currentCad.printTimeMin} min`;

  document.getElementById('hud-length').textContent = `${currentCad.totalLength} mm`;
  document.getElementById('hud-pip-trim').textContent = `${currentCad.pipTrimOffset} mm`;
  document.getElementById('hud-wrist').textContent = `${currentCad.wristExt}°`;
  document.getElementById('hud-wall').textContent = `${currentCad.wallThickness} mm`;
  document.getElementById('hud-weight').textContent = `${currentCad.filamentGrams} g`;
  document.getElementById('hud-strain').textContent = `-${currentCad.strainReductionPct}%`;

  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.preset === state.activePreset);
  });

  if (rebuildMesh) {
    viewer.updateParametricGrip(currentCad);
  }
}

// Slider event listeners
Object.entries(sliders).forEach(([key, input]) => {
  input.addEventListener('input', () => {
    state[key] = parseFloat(input.value);
    state.activePreset = null;
    syncAllUI(true);
  });
});

// Mobility preset buttons
document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.preset;
    const p = MOBILITY_PRESETS[key];
    if (!p) return;
    state.mcp = p.mcp;
    state.pip = p.pip;
    state.wristExt = p.wristExt;
    state.forearmLen = p.forearmLen;
    state.wallThickness = p.wallThickness;
    state.activePreset = key;
    hotspotPopover.classList.add('hidden');
    syncAllUI(true);
    showToast(`Applied "${p.label}" mobility profile.`);
  });
});

// Camera Presets
document.querySelectorAll('[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => {
    viewer.setCameraPreset(btn.dataset.cam);
  });
});

// Auto-Orbit Toggle
const autoRotateBtn = document.getElementById('btn-autorotate');
let autoRotating = false;
autoRotateBtn.addEventListener('click', () => {
  autoRotating = !autoRotating;
  viewer.setAutoRotate(autoRotating);
  autoRotateBtn.classList.toggle('active', autoRotating);
});

// Hotspots Toggle
const hotspotsBtn = document.getElementById('btn-hotspots');
let hotspotsOn = true;
hotspotsBtn.addEventListener('click', () => {
  hotspotsOn = !hotspotsOn;
  viewer.setShowHotspots(hotspotsOn);
  hotspotsBtn.classList.toggle('active', hotspotsOn);
  if (!hotspotsOn) hotspotPopover.classList.add('hidden');
});

// Optional Slide-In PLA Dorsal Stay Toggle
const plaStayBtn = document.getElementById('btn-pla-stay');
let plaStayOn = true;
plaStayBtn.addEventListener('click', () => {
  plaStayOn = !plaStayOn;
  viewer.setShowPlaStay(plaStayOn);
  plaStayBtn.classList.toggle('active', plaStayOn);
  showToast(plaStayOn ? 'Showing optional slide-in PLA dorsal stay.' : 'Hidden PLA dorsal stay (TPU wrap only).');
});

// Anatomical Model Hand Toggle (visible inside wrap in worn pose; excluded from STL export)
const modelHandBtn = document.getElementById('btn-model-hand');
let modelHandOn = true;
modelHandBtn.addEventListener('click', () => {
  modelHandOn = !modelHandOn;
  viewer.setShowModelHand(modelHandOn);
  modelHandBtn.classList.toggle('active', modelHandOn);
  showToast(modelHandOn ? 'Showing anatomical model hand inside wrap.' : 'Hidden model hand (sleeve only).');
});

// Flat Print Preview Toggle (Unfolds TPU Wrap 100% flat on build plate!)
const flatPrintBtn = document.getElementById('btn-flat-print');
let flatPrintOn = false;
flatPrintBtn.addEventListener('click', () => {
  flatPrintOn = !flatPrintOn;
  viewer.setFlatPrintMode(flatPrintOn);
  flatPrintBtn.classList.toggle('active', flatPrintOn);
  hotspotPopover.classList.add('hidden');
  showToast(
    flatPrintOn
      ? 'Flat Print Preview — unfolded 100% flat for zero-support TPU 95A printing.'
      : 'Worn 3D Wrap Pose — forearm to mid-finger PIP cuffs.'
  );
});

// View Mode Buttons (Solid / X-Ray / Heatmap)
const heatmapLegend = document.getElementById('heatmap-legend');
const clipControl = document.getElementById('clip-control');
const clipSlider = document.getElementById('slider-clip');
const clipVal = document.getElementById('val-clip');

document.querySelectorAll('[data-view]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.view;
    viewer.setViewMode(mode);
    document.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('active', b === btn));
    heatmapLegend.classList.toggle('hidden', mode !== 'heatmap');
    clipControl.classList.toggle('hidden', mode !== 'xray');
  });
});

clipSlider.addEventListener('input', () => {
  const val = parseFloat(clipSlider.value);
  clipVal.textContent = `${val} mm`;
  viewer.setClipOffset(val);
});

// Material Buttons (TPU / PLA / Silicone / Wireframe)
document.querySelectorAll('[data-mat]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mat = btn.dataset.mat;
    viewer.setMaterial(mat);
    document.querySelectorAll('[data-mat]').forEach((b) => b.classList.toggle('active', b === btn));
    if (!heatmapLegend.classList.contains('hidden')) {
      heatmapLegend.classList.add('hidden');
      document.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === 'solid'));
    }
  });
});

// Custom Fusion 360 Model Upload (Button + Drag & Drop)
const fileInput = document.getElementById('custom-model-input');
const customBanner = document.getElementById('custom-model-banner');
const customFileName = document.getElementById('custom-model-name');
const returnParametricBtn = document.getElementById('btn-return-parametric');
const viewportStage = document.getElementById('viewport-stage');
const dropOverlay = document.getElementById('drop-overlay');

async function handleModelFile(file) {
  if (!file) return;
  try {
    await viewer.loadCustomFile(file);
    customFileName.textContent = file.name;
    customBanner.classList.remove('hidden');
    hotspotPopover.classList.add('hidden');
    showToast(`Loaded custom Fusion 360 model: ${file.name}`);
  } catch (err) {
    showToast(err.message || 'Could not load 3D model file.');
  }
}

document.getElementById('btn-upload-model').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', (e) => {
  handleModelFile(e.target.files[0]);
  fileInput.value = '';
});

returnParametricBtn.addEventListener('click', () => {
  viewer.returnToParametric();
  customBanner.classList.add('hidden');
  showToast('Returned to Option A parametric wrap preview.');
});

viewportStage.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropOverlay.classList.add('visible');
});
viewportStage.addEventListener('dragleave', (e) => {
  if (!viewportStage.contains(e.relatedTarget)) {
    dropOverlay.classList.remove('visible');
  }
});
viewportStage.addEventListener('drop', (e) => {
  e.preventDefault();
  dropOverlay.classList.remove('visible');
  const file = e.dataTransfer.files[0];
  handleModelFile(file);
});

// STL & Fusion 360 JSON Exports
function downloadSTL() {
  const blob = viewer.exportSTLBlob();
  if (!blob) return;
  const poseTag = flatPrintOn ? 'flat-tpu' : 'worn-wrap';
  const filename = `grip-sense-optionA-${poseTag}-MCP${currentCad.mcp}-PIP${currentCad.pip}.stl`;
  triggerDownload(blob, filename);
  showToast(`Downloaded Option A STL (${filename})`);
}

function downloadFusionJSON() {
  const payload = buildFusion360Payload(currentCad);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const filename = `grip-sense-optionA-fusion360-params.json`;
  triggerDownload(blob, filename);
  showToast('Downloaded versioned Fusion 360 parameters JSON.');
}

document.getElementById('btn-export-stl').addEventListener('click', downloadSTL);
document.getElementById('btn-top-export-stl').addEventListener('click', downloadSTL);
document.getElementById('btn-export-fusion').addEventListener('click', downloadFusionJSON);

// Right Panel Mode Tabs (Manual vs. Live Webcam MediaPipe)
const tabBtns = document.querySelectorAll('.mode-tab[data-tab]');
const manualPane = document.getElementById('pane-manual');
const webcamPane = document.getElementById('pane-webcam');

tabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
    manualPane.classList.toggle('hidden', tab !== 'manual');
    webcamPane.classList.toggle('hidden', tab !== 'webcam');
  });
});

// Live MediaPipe Hand Tracking (100% local in-browser via geometry.js)
const webcamVideo = document.getElementById('webcam-video');
const webcamCanvas = document.getElementById('webcam-canvas');
const webcamPlaceholder = document.getElementById('webcam-placeholder');
const webcamStatus = document.getElementById('webcam-status');
const liveMcpEl = document.getElementById('live-mcp');
const livePipEl = document.getElementById('live-pip');
const liveDipEl = document.getElementById('live-dip');
const liveSyncCheckbox = document.getElementById('chk-live-sync');
const btnStartCam = document.getElementById('btn-start-cam');
const btnStopCam = document.getElementById('btn-stop-cam');
const btnApplySnapshot = document.getElementById('btn-apply-snapshot');

let latestLiveAngles = { mcp: state.mcp, pip: state.pip, dip: 36 };
let lastMeshSyncMs = 0;

const tracker = new LiveHandTracker({
  videoEl: webcamVideo,
  canvasEl: webcamCanvas,
  onStatus: (msg) => {
    webcamStatus.textContent = msg;
  },
  onAngles: (angles) => {
    latestLiveAngles = angles;
    liveMcpEl.textContent = `${angles.mcp}°`;
    livePipEl.textContent = `${angles.pip}°`;
    liveDipEl.textContent = `${angles.dip}°`;

    const now = performance.now();
    if (liveSyncCheckbox.checked && now - lastMeshSyncMs > 180) {
      lastMeshSyncMs = now;
      state.mcp = angles.mcp;
      state.pip = angles.pip;
      state.activePreset = null;
      syncAllUI(true);
    }
  },
});

btnStartCam.addEventListener('click', async () => {
  webcamPlaceholder.style.display = 'none';
  btnStartCam.disabled = true;
  await tracker.start();
  if (tracker.running) {
    btnStopCam.disabled = false;
    btnApplySnapshot.disabled = false;
  } else {
    webcamPlaceholder.style.display = 'block';
    btnStartCam.disabled = false;
  }
});

btnStopCam.addEventListener('click', () => {
  tracker.stop();
  webcamPlaceholder.style.display = 'block';
  btnStartCam.disabled = false;
  btnStopCam.disabled = true;
  btnApplySnapshot.disabled = true;
  webcamStatus.textContent = 'Camera stopped. Click "Start Hand Tracking" to measure again.';
});

btnApplySnapshot.addEventListener('click', () => {
  state.mcp = latestLiveAngles.mcp;
  state.pip = latestLiveAngles.pip;
  state.activePreset = null;
  syncAllUI(true);
  showToast(`Applied measured MCP ${state.mcp}° & PIP ${state.pip}° to Option A wrap.`);
});

// Initialize Feedback System
initFeedbackSystem({
  getCurrentCad: () => ({ ...currentCad }),
  showToast,
});

// Initial Render
syncAllUI(true);

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
