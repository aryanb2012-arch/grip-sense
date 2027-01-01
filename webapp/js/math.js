/**
 * Grip Sense — Option A Parametric Wrap Mapping Engine
 * Maps measured MCP/PIP joint mobility and wrap parameters to the
 * Fingerless Forearm-to-PIP Flat-Printed TPU Wrap + Optional PLA Dorsal Stay.
 *
 * Pure 2D angle math lives in `./geometry.js` (shared with `src/geometry.py`).
 */

export const MOBILITY_PRESETS = {
  healthy: {
    label: 'Healthy Reference',
    mcp: 82,
    pip: 92,
    wristExt: 15,
    forearmLen: 85,
    wallThickness: 2.0,
  },
  mild: {
    label: 'Mild Stiffness',
    mcp: 64,
    pip: 72,
    wristExt: 15,
    forearmLen: 90,
    wallThickness: 2.2,
  },
  moderate: {
    label: 'Moderate Arthritis',
    mcp: 48,
    pip: 54,
    wristExt: 18,
    forearmLen: 95,
    wallThickness: 2.4,
  },
  severe: {
    label: 'Severe Limited Flexion',
    mcp: 32,
    pip: 36,
    wristExt: 20,
    forearmLen: 100,
    wallThickness: 2.6,
  },
};

/**
 * Computes ergonomic Option A flat-wrap preview parameters from MCP/PIP mobility
 * and linear preview dimensions.
 */
export function computeCadParameters(state) {
  const { mcp, pip, wristExt, forearmLen, wallThickness } = state;

  // Normalize stiffness factor (0 = full mobility, 1 = severe stiffness)
  const mcpStiff = clamp01((85 - mcp) / 55);
  const pipStiff = clamp01((95 - pip) / 60);
  const overallStiffness = mcpStiff * 0.55 + pipStiff * 0.45;

  // Representative adult default circumferences (preview only; real prints use tape measure)
  const forearmCircumference = round1(198 + overallStiffness * 8); // mm
  const wristCircumference = round1(164 + overallStiffness * 6);   // mm
  const palmCircumference = round1(196 + overallStiffness * 10);   // mm
  const palmLength = 76;                                           // wrist crease -> MCP line (mm)
  const pipTrimOffset = round1(34 - pipStiff * 4);                 // MCP -> PIP trim line (mm), fingertips open
  const wrapGap = round1(14 + mcpStiff * 6);                       // open strap-closure seam (mm)

  // MCP/PIP driven ergonomic adjustments
  const mcpRestArchDeg = round1(10 + (1 - mcpStiff) * 18);         // gentle resting palm-to-finger arch
  const pipCuffFlareMm = round1(0.5 + pipStiff * 1.1);             // subtle PIP rim flare so stiff joints aren't pinched
  const flexSlotDepthMm = round1(wallThickness * (0.42 + mcpStiff * 0.16));

  const totalLength = Math.round(forearmLen + palmLength + pipTrimOffset);

  // Estimate joint stabilization / load-distribution benefit
  const strainReductionPct = Math.round(clamp(28 + overallStiffness * 34 + (wristExt - 10) * 0.6, 25, 68));

  // Estimate flat TPU 95A print mass & time (zero supports!)
  const avgFlatWidth = (forearmCircumference + wristCircumference + palmCircumference) / 3 - wrapGap;
  const approxAreaCm2 = (avgFlatWidth * (forearmLen + palmLength + pipTrimOffset * 0.72) * 0.84) / 100;
  const approxVolumeCm3 = approxAreaCm2 * (wallThickness / 10);
  const filamentGrams = round1(Math.max(18, approxVolumeCm3 * 1.21 * 0.82)); // TPU 95A ~1.21 g/cm3
  const printTimeMin = Math.round(35 + filamentGrams * 2.2);

  return {
    mcp,
    pip,
    wristExt: round1(wristExt),
    forearmLen: Math.round(forearmLen),
    wallThickness: round1(wallThickness),
    forearmCircumference,
    wristCircumference,
    palmCircumference,
    palmLength,
    pipTrimOffset,
    totalLength,
    wrapGap,
    mcpRestArchDeg,
    pipCuffFlareMm,
    flexSlotDepthMm,
    overallStiffness: round2(overallStiffness),
    strainReductionPct,
    filamentGrams,
    printTimeMin,
  };
}

/**
 * Generates a versioned Fusion 360 JSON payload matching `fusion360/parameters.template.json`
 * (keeping measured angles separate from uncalibrated linear sizing dimensions).
 */
export function buildFusion360Payload(cad) {
  return {
    schema_version: '1.0.0',
    aid_design: 'fingerless_forearm_to_pip_flat_tpu_wrap',
    generated_at_utc: new Date().toISOString(),
    units: {
      angles: 'deg',
      dimensions: 'mm',
    },
    measured_angles: {
      note: 'Interior angles estimated from 2D landmarks / interactive tester; validate with goniometer.',
      mcp_flexion_deg: cad.mcp,
      pip_flexion_deg: cad.pip,
      wrist_extension_target_deg: cad.wristExt,
    },
    sleeve_dimensions_mm: {
      note: 'Preview defaults only — replace with personal tape-measure values before printing.',
      forearm_circumference_mm: null,
      wrist_circumference_mm: null,
      palm_circumference_mm: null,
      forearm_length_mm: cad.forearmLen,
      palm_length_mm: null,
      pip_trim_offset_mm: null,
      wrap_gap_mm: cad.wrapGap,
      tpu_wall_thickness_mm: cad.wallThickness,
      pla_stay_thickness_mm: 3.0,
    },
    print_estimate: {
      material: 'TPU 95A (flat, zero supports) + optional PLA dorsal stay',
      estimated_filament_grams: cad.filamentGrams,
      estimated_print_time_minutes: cad.printTimeMin,
    },
  };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function clamp01(v) {
  return clamp(v, 0, 1);
}

function round1(v) {
  return Math.round(v * 10) / 10;
}

function round2(v) {
  return Math.round(v * 100) / 100;
}
