/**
 * Grip Sense — Vector Maths & Parametric CAD Mapping Engine
 * Direct JavaScript port of `angle_2d(a, b, c)` from `src/hand_tracker.py`.
 */

export function angle2D(a, b, c) {
  const baX = a.x - b.x;
  const baY = a.y - b.y;
  const bcX = c.x - b.x;
  const bcY = c.y - b.y;

  const dotProduct = baX * bcX + baY * bcY;
  const lenBA = Math.hypot(baX, baY);
  const lenBC = Math.hypot(bcX, bcY);

  if (lenBA < 1e-6 || lenBC < 1e-6) return 180;

  let cosAng = dotProduct / (lenBA * lenBC);
  cosAng = Math.max(-1.0, Math.min(1.0, cosAng));
  return (Math.acos(cosAng) * 180) / Math.PI;
}

/**
 * Mobility presets representing typical hand flexion ranges.
 * Lower flexion angles here represent how much comfortable bend (degrees of flexion from straight)
 * the user can achieve without pain.
 *   - 85° MCP / 95° PIP / 70° DIP => Healthy full flexion -> sleeker grip
 *   - 35° MCP / 40° PIP / 25° DIP => Severe arthritis stiffness -> wide ergonomic barrel + shallow grooves
 */
export const MOBILITY_PRESETS = {
  healthy: {
    label: 'Healthy Reference',
    mcp: 82,
    pip: 92,
    dip: 68,
    shaftDiameter: 9.0,
    gripLength: 78,
  },
  mild: {
    label: 'Mild Stiffness',
    mcp: 64,
    pip: 72,
    dip: 52,
    shaftDiameter: 9.0,
    gripLength: 82,
  },
  moderate: {
    label: 'Moderate Arthritis',
    mcp: 48,
    pip: 54,
    dip: 36,
    shaftDiameter: 9.5,
    gripLength: 88,
  },
  severe: {
    label: 'Severe Limited Flexion',
    mcp: 32,
    pip: 36,
    dip: 22,
    shaftDiameter: 10.0,
    gripLength: 94,
  },
};

/**
 * Maps measured finger joint mobility (degrees of comfortable flexion)
 * to ergonomic Fusion 360 CAD dimensions (in mm / degrees).
 */
export function computeCadParameters(state) {
  const { mcp, pip, dip, shaftDiameter, gripLength } = state;

  // Normalize stiffness factor: 0 = full mobility, 1 = severe limited flexion
  const mcpStiff = clamp01((85 - mcp) / 55);
  const pipStiff = clamp01((95 - pip) / 60);
  const dipStiff = clamp01((70 - dip) / 50);
  const overallStiffness = mcpStiff * 0.4 + pipStiff * 0.4 + dipStiff * 0.2;

  // Wider outer diameter reduces required finger flexion & pinch torque
  const outerDiameter = round1(Math.max(shaftDiameter + 8, 19 + overallStiffness * 21)); // 19mm -> 40mm
  // Groove depth adapts to PIP flexion: stiffer PIP needs gentler, wider cradles
  const grooveDepth = round1(1.4 + (1 - pipStiff * 0.55) * 2.4); // ~2.4mm - 3.8mm
  // Dorsal MCP palm flare stabilizes ulnar drift
  const palmFlare = round1(2.0 + mcpStiff * 6.5); // 2.0mm -> 8.5mm
  // Thumb rest ridge height adapts to DIP mobility
  const thumbRestHeight = round1(1.8 + dipStiff * 4.2); // 1.8mm -> 6.0mm
  // Ergonomic taper angle
  const flareAngle = round1(8 + mcpStiff * 14); // 8° -> 22°

  // Biomechanical estimate of pinch-force & joint-strain reduction vs. bare 8.5mm pen
  const strainReductionPct = Math.round(
    clamp(((outerDiameter - shaftDiameter) / outerDiameter) * 78 + 12, 18, 72)
  );

  // Estimate 3D print volume (hollow sleeve @ 20% gyroid infill)
  const outerR = outerDiameter / 2;
  const innerR = shaftDiameter / 2;
  const crossSectionMm2 = Math.PI * (outerR * outerR - innerR * innerR);
  const approxVolumeCm3 = (crossSectionMm2 * gripLength * 0.42) / 1000;
  const filamentGrams = round1(Math.max(6.5, approxVolumeCm3 * 1.24));
  const printTimeMin = Math.round(18 + filamentGrams * 2.6);

  return {
    mcp,
    pip,
    dip,
    shaftDiameter: round1(shaftDiameter),
    gripLength: Math.round(gripLength),
    outerDiameter,
    grooveDepth,
    palmFlare,
    thumbRestHeight,
    flareAngle,
    overallStiffness: round2(overallStiffness),
    strainReductionPct,
    filamentGrams,
    printTimeMin,
  };
}

/**
 * Generates a Fusion 360 User Parameters JSON payload ready for script import.
 */
export function buildFusion360Payload(cad) {
  return {
    schema: 'grip-sense/fusion360-params/v1',
    generatedAt: new Date().toISOString(),
    aidType: 'ergonomic_utensil_pen_grip',
    measuredJointMobilityDeg: {
      MCP_Flexion: cad.mcp,
      PIP_Flexion: cad.pip,
      DIP_Flexion: cad.dip,
    },
    fusion360UserParameters: {
      Grip_Outer_Diameter: { value: cad.outerDiameter, unit: 'mm' },
      Utensil_Bore_Diameter: { value: cad.shaftDiameter, unit: 'mm' },
      Grip_Length: { value: cad.gripLength, unit: 'mm' },
      PIP_Groove_Depth: { value: cad.grooveDepth, unit: 'mm' },
      MCP_Palm_Flare: { value: cad.palmFlare, unit: 'mm' },
      DIP_Thumb_Rest_Height: { value: cad.thumbRestHeight, unit: 'mm' },
      Taper_Flare_Angle: { value: cad.flareAngle, unit: 'deg' },
      Shell_Wall_Thickness: { value: 2.4, unit: 'mm' },
    },
    printEstimate: {
      estimatedFilamentGrams: cad.filamentGrams,
      estimatedPrintTimeMinutes: cad.printTimeMin,
      recommendedMaterial: cad.overallStiffness > 0.55 ? 'Soft-Touch TPU 95A' : 'Matte PLA',
      infillPercent: 20,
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
