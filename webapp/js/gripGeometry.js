import * as THREE from 'three';

/**
 * Generates a watertight, 3D-printable parametric ergonomic pen/utensil grip mesh
 * with vertex colors for the Pressure-Relief Heatmap mode and dynamic hotspot anchors.
 *
 * Units: 1 Three.js scene unit = 1 mm (scaled for viewport comfort via parent group,
 * while STL export uses raw millimeter coordinates).
 */
export function buildErgonomicGripGeometry(cad) {
  const radialSegs = 96;
  const heightSegs = 72;

  const length = cad.gripLength;
  const halfLen = length / 2;
  const baseOuterR = cad.outerDiameter / 2;
  const innerR = cad.shaftDiameter / 2 + 0.35; // slight 0.35mm print tolerance

  const grooveDepth = cad.grooveDepth;
  const palmFlare = cad.palmFlare;
  const thumbRest = cad.thumbRestHeight;

  /**
   * Computes the ergonomic outer radius at normalized height t in [0, 1]
   * and circumferential angle theta in [0, 2*PI).
   */
  function sampleOuterRadius(t, theta) {
    // 1. Longitudinal barrel envelope (tapered smoothly at both ends for comfort)
    const endTaper = Math.sin(Math.pow(t, 0.85) * Math.PI);
    const envelope = 0.72 + 0.28 * Math.pow(endTaper, 0.55);

    // 2. Subtle ergonomic tri-lobe profile (matches tripod grip: thumb, index, middle)
    const triLobe = Math.cos(3 * theta - 0.45) * (1.25 + cad.overallStiffness * 1.1);

    // 3. PIP Finger Grooves: two smooth sculpted cradles on the front-side (theta ~ 0.6 and ~ 2.4)
    const indexGrooveZ = Math.exp(-Math.pow((t - 0.34) / 0.14, 2));
    const indexGrooveAng = Math.exp(-Math.pow(angleDiff(theta, 0.65) / 0.65, 2));
    const middleGrooveZ = Math.exp(-Math.pow((t - 0.56) / 0.16, 2));
    const middleGrooveAng = Math.exp(-Math.pow(angleDiff(theta, 2.35) / 0.7, 2));
    const fingerCarve = (indexGrooveZ * indexGrooveAng + middleGrooveZ * middleGrooveAng * 0.85) * grooveDepth;

    // 4. Dorsal MCP Palm Saddle: widens upper-back section to distribute load into the palm
    const palmZ = Math.exp(-Math.pow((t - 0.76) / 0.22, 2));
    const palmAng = Math.exp(-Math.pow(angleDiff(theta, Math.PI * 1.45) / 1.05, 2));
    const palmSupport = palmZ * palmAng * palmFlare;

    // 5. DIP Thumb Rest Ridge: flared anti-slip collar near the tip on the thumb side
    const thumbZ = Math.exp(-Math.pow((t - 0.24) / 0.11, 2));
    const thumbAng = Math.exp(-Math.pow(angleDiff(theta, -1.15) / 0.75, 2));
    const thumbSupport = thumbZ * thumbAng * thumbRest;

    // 6. Subtle tactile micro-ribs along the grip mid-section for low-force friction
    const ribZone = Math.exp(-Math.pow((t - 0.48) / 0.32, 2));
    const microRib = Math.sin(t * Math.PI * 22) * 0.22 * ribZone;

    const r = baseOuterR * envelope + triLobe + palmSupport + thumbSupport + microRib - fingerCarve;
    return Math.max(innerR + 2.2, r);
  }

  /**
   * Maps a surface point to an ergonomic pressure-relief heatmap color.
   * Lower pressure (wide cradle / relieved joint zone) -> Electric Mint (#00E5A3)
   * Moderate contact -> Sky Cyan (#38BDF8)
   * Higher concentrated pinch load -> Amber (#FBBF24) -> Coral (#F87171)
   */
  function sampleHeatmapColor(t, theta, r) {
    // Wider grip reduces baseline pinch intensity
    const baseLoad = 0.78 - cad.overallStiffness * 0.12 - (cad.outerDiameter - 19) / 60;

    // Finger groove cradles & palm saddle actively distribute pressure (cool/mint)
    const indexCradle =
      Math.exp(-Math.pow((t - 0.34) / 0.16, 2)) *
      Math.exp(-Math.pow(angleDiff(theta, 0.65) / 0.75, 2));
    const middleCradle =
      Math.exp(-Math.pow((t - 0.56) / 0.18, 2)) *
      Math.exp(-Math.pow(angleDiff(theta, 2.35) / 0.8, 2));
    const palmSaddle =
      Math.exp(-Math.pow((t - 0.76) / 0.24, 2)) *
      Math.exp(-Math.pow(angleDiff(theta, Math.PI * 1.45) / 1.1, 2));

    // Tip pinch zone carries higher localized contact pressure when diameter is narrow
    const tipPinch =
      Math.exp(-Math.pow((t - 0.18) / 0.12, 2)) * (1.0 - (cad.outerDiameter - 19) / 30);

    const load = Math.max(
      0,
      Math.min(1, baseLoad + tipPinch * 0.45 - indexCradle * 0.42 - middleCradle * 0.35 - palmSaddle * 0.45)
    );

    return heatmapRamp(load);
  }

  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];

  const ringStride = radialSegs + 1;

  // --- 1. Outer Shell Vertices ---
  const outerOffset = 0;
  for (let iy = 0; iy <= heightSegs; iy++) {
    const t = iy / heightSegs;
    const y = -halfLen + t * length;
    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const theta = u * Math.PI * 2;
      const r = sampleOuterRadius(t, theta);
      positions.push(r * Math.cos(theta), y, r * Math.sin(theta));
      uvs.push(u, t);
      const col = sampleHeatmapColor(t, theta, r);
      colors.push(col.r, col.g, col.b);
    }
  }

  // Outer shell triangles (CCW outward)
  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = outerOffset + iy * ringStride + ix;
      const b = a + 1;
      const c = a + ringStride;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  // --- 2. Inner Bore Vertices ---
  const innerOffset = positions.length / 3;
  for (let iy = 0; iy <= heightSegs; iy++) {
    const t = iy / heightSegs;
    const y = -halfLen + t * length;
    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const theta = u * Math.PI * 2;
      positions.push(innerR * Math.cos(theta), y, innerR * Math.sin(theta));
      uvs.push(u, t);
      // Inner bore gets neutral mint-slate tone in heatmap mode
      colors.push(0.12, 0.35, 0.32);
    }
  }

  // Inner bore triangles (facing inward toward bore axis)
  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = innerOffset + iy * ringStride + ix;
      const b = a + 1;
      const c = a + ringStride;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // --- 3. Bottom Cap (iy = 0, facing -Y) ---
  for (let ix = 0; ix < radialSegs; ix++) {
    const oA = outerOffset + ix;
    const oB = outerOffset + ix + 1;
    const iA = innerOffset + ix;
    const iB = innerOffset + ix + 1;
    indices.push(oA, oB, iA);
    indices.push(oB, iB, iA);
  }

  // --- 4. Top Cap (iy = heightSegs, facing +Y) ---
  const topOuterStart = outerOffset + heightSegs * ringStride;
  const topInnerStart = innerOffset + heightSegs * ringStride;
  for (let ix = 0; ix < radialSegs; ix++) {
    const oA = topOuterStart + ix;
    const oB = topOuterStart + ix + 1;
    const iA = topInnerStart + ix;
    const iB = topInnerStart + ix + 1;
    indices.push(oA, iA, oB);
    indices.push(oB, iA, iB);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  // Compute dynamic 3D hotspot anchor coordinates on the generated surface
  const hotspots = [
    {
      id: 'pip',
      badge: '1',
      title: 'PIP Finger Flexion Grooves',
      description: `Sculpted ${cad.grooveDepth} mm cradles tuned to your ${cad.pip}° PIP mobility—letting fingers rest naturally without painful tight curling.`,
      position: surfacePoint(0.34, 0.65, sampleOuterRadius(0.34, 0.65) + 1.5, length),
    },
    {
      id: 'mcp',
      badge: '2',
      title: 'MCP Dorsal Palm Saddle',
      description: `Flared ${cad.palmFlare} mm upper contour transfers writing/utensil torque into the palm, stabilizing ulnar drift at ${cad.mcp}° MCP flexion.`,
      position: surfacePoint(0.76, Math.PI * 1.45, sampleOuterRadius(0.76, Math.PI * 1.45) + 1.5, length),
    },
    {
      id: 'dip',
      badge: '3',
      title: 'DIP Thumb Rest Ridge',
      description: `Elevated ${cad.thumbRestHeight} mm anti-slip thumb flange prevents tip hyperextension and lowers pinch force for ${cad.dip}° DIP joints.`,
      position: surfacePoint(0.24, -1.15, sampleOuterRadius(0.24, -1.15) + 1.5, length),
    },
    {
      id: 'bore',
      badge: '4',
      title: 'Universal Utensil / Pen Bore',
      description: `${cad.shaftDiameter} mm friction-fit center channel (+0.35 mm print tolerance) fits pens, spoons, forks, or toothbrushes securely.`,
      position: new THREE.Vector3(0, halfLen + 2, 0),
    },
    {
      id: 'shell',
      badge: '5',
      title: '3D-Printable Ergonomic Shell',
      description: `${cad.outerDiameter} mm outer barrel (~${cad.filamentGrams} g filament, ~${cad.printTimeMin} min print). Reduces estimated joint strain by ~${cad.strainReductionPct}%.`,
      position: surfacePoint(0.54, -2.55, sampleOuterRadius(0.54, -2.55) + 1.5, length),
    },
  ];

  return { geometry, hotspots };
}

function surfacePoint(t, theta, r, length) {
  const y = -length / 2 + t * length;
  return new THREE.Vector3(r * Math.cos(theta), y, r * Math.sin(theta));
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function heatmapRamp(v) {
  // 0.0 -> #00E5A3 (mint) | 0.35 -> #38BDF8 (cyan) | 0.7 -> #FBBF24 (amber) | 1.0 -> #F87171 (coral)
  const c0 = new THREE.Color('#00E5A3');
  const c1 = new THREE.Color('#38BDF8');
  const c2 = new THREE.Color('#FBBF24');
  const c3 = new THREE.Color('#F87171');

  if (v < 0.35) return c0.lerp(c1, v / 0.35);
  if (v < 0.7) return c1.lerp(c2, (v - 0.35) / 0.35);
  return c2.lerp(c3, (v - 0.7) / 0.3);
}
