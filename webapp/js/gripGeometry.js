import * as THREE from 'three';

/**
 * Shared anatomical & sleeve-fit parameters (1 Three.js unit = 1 mm).
 * Both the visual 3D hand and the Option A sleeve openings derive from this
 * single source of truth so clearance stays uniform with zero clipping or floating.
 */
export const HAND_MODEL_PARAMS = {
  // Snug, athletic visual clearance between hand skin and inner TPU sleeve wall (mm)
  sleeveClearanceMm: 0.6,
  // Distance below each finger's PIP joint where the open finger cuff terminates (mm)
  pipJointClearanceMm: 5.0,
  // Wider-than-deep anatomical cross-section ratios (depth / width)
  fingerDepthToWidth: 0.85,
  thumbDepthToWidth: 0.88,
  // Bony dorsal knuckle condyles & fuller palmar/lateral muscle belly amplitudes
  knuckleBumpRatio: 0.22,
  knuckleCondyleWidthRatio: 0.11,
  shaftWaistRatio: 0.025,
  lateralBellyRatio: 0.085,
  palmarPadRatio: 0.26,
  // Curved transverse & longitudinal MCP palm arch
  palmArchCurvatureZ: 5.5,
  // Four fingers (all lengths & base half-widths in mm)
  fingers: [
    {
      name: 'index',
      proxLen: 41.0,
      midLen: 24.0,
      distLen: 18.0,
      baseHalfW: 9.0,
      xFrac: -0.66,
      archYOffset: -1.5,
      archZOffset: 2.2,
      splayRad: -0.055,
    },
    {
      name: 'middle',
      proxLen: 45.0,
      midLen: 28.0,
      distLen: 19.5,
      baseHalfW: 9.3,
      xFrac: -0.22,
      archYOffset: 2.5,
      archZOffset: 0.0,
      splayRad: -0.012,
    },
    {
      name: 'ring',
      proxLen: 41.5,
      midLen: 25.0,
      distLen: 18.0,
      baseHalfW: 8.7,
      xFrac: 0.22,
      archYOffset: -1.0,
      archZOffset: 1.6,
      splayRad: 0.028,
    },
    {
      name: 'pinky',
      proxLen: 33.0,
      midLen: 19.0,
      distLen: 15.0,
      baseHalfW: 7.6,
      xFrac: 0.64,
      archYOffset: -7.5,
      archZOffset: 4.8,
      splayRad: 0.075,
    },
  ],
  // Thumb modeled separately: CMC -> MCP -> IP -> Tip with natural opposing angle
  thumb: {
    metacarpalLen: 31.0,
    proxLen: 26.5,
    distLen: 22.0,
    baseHalfW: 10.4,
    cmcV: 0.54,           // longitudinal position along forearm+palm body
    abductionRad: 0.58,   // outward radial spread
    oppositionRad: 0.44,  // natural palmar opposition
    mcpFlexRad: 0.16,
    ipFlexRad: 0.20,
    cutoutCenterU: 0.54,
    cutoutCenterV: 0.70,
    cutoutRadiusU: 0.088,
    cutoutRadiusV: 0.115,
  },
};

/**
 * Shared forearm -> wrist -> palm centerline & cross-section model (mm).
 * Used identically by both the hand core and the Option A TPU wrap.
 */
function createArmFrame(cad, flatMode = false) {
  const {
    forearmLen,
    palmLength,
    forearmCircumference,
    wristCircumference,
    palmCircumference,
    wristExt,
  } = cad;

  const bodyLen = forearmLen + palmLength;
  const wristV = forearmLen / bodyLen;
  const wristExtRad = (wristExt * Math.PI) / 180;

  // Returns the ANATOMICAL HAND cross-section half-axes (rx = half-width, rz = half-depth)
  function sampleHandSection(v) {
    let circ;
    let flatness;
    if (v <= wristV) {
      const k = smoothstep(0, wristV, v);
      circ = lerp(forearmCircumference, wristCircumference, k);
      flatness = lerp(0.82, 0.66, k);
    } else {
      const k = smoothstep(wristV, 1, v);
      circ = lerp(wristCircumference, palmCircumference, k);
      flatness = lerp(0.66, 0.44, k);
    }
    const sumAB = circ / Math.PI;
    const rx = sumAB / (1 + flatness);
    const rz = rx * flatness;
    return { circ, rx, rz };
  }

  // Spine centerline (gentle dorsal wrist extension bend in worn mode)
  function sampleSpine(v) {
    const yRaw = -forearmLen + v * bodyLen;
    if (flatMode) {
      return { x: 0, y: yRaw, z: 0 };
    }
    const bendStart = Math.max(0, yRaw + 12);
    const zOffset = -Math.sin(wristExtRad) * Math.max(0, bendStart - 12) * 0.85;
    return { x: 0, y: yRaw, z: zOffset };
  }

  // Returns the exact curved MCP anchor position for a finger spec
  function getFingerMcpAnchor(fingerSpec) {
    const palmSec = sampleHandSection(1.0);
    const mcpSp = sampleSpine(1.0);
    const x = fingerSpec.xFrac * (palmSec.rx * 0.80);
    const y = mcpSp.y + fingerSpec.archYOffset;
    const z = mcpSp.z + fingerSpec.archZOffset;
    return new THREE.Vector3(x, y, z);
  }

  // Shared visual finger flexion angles derived from current MCP/PIP controls
  // Keeps cuffs & proximal phalanges aligned across straight, half-bent, and fully bent poses
  const mcpFlexRad = (clamp(cad.mcp * 0.36, 4, 34) * Math.PI) / 180;
  const pipFlexRad = (clamp((cad.pip - 25) * 1.15 + 6, 6, 92) * Math.PI) / 180;
  const dipFlexRad = pipFlexRad * 0.62;

  return {
    bodyLen,
    wristV,
    wristExtRad,
    sampleHandSection,
    sampleSpine,
    getFingerMcpAnchor,
    mcpFlexRad,
    pipFlexRad,
    dipFlexRad,
  };
}

/**
 * Option A Procedural 3D Sleeve Generator (Worn 3D Wrap or Flat Print Preview).
 * Built directly from `HAND_MODEL_PARAMS` + `sleeveClearanceMm` (1.0 mm).
 */
export function buildOptionASleeve(cad, { flatMode = false } = {}) {
  const {
    forearmLen,
    palmLength,
    palmCircumference,
    forearmCircumference,
    wrapGap,
    wallThickness,
    wristExt,
    pipCuffFlareMm,
    flexSlotDepthMm,
    overallStiffness,
  } = cad;

  const clearance = HAND_MODEL_PARAMS.sleeveClearanceMm;
  const frame = createArmFrame(cad, flatMode);
  const { wristV, sampleHandSection, sampleSpine, getFingerMcpAnchor, mcpFlexRad } = frame;

  // Sleeve inner cross-section = exact hand cross-section + even 1.0 mm clearance
  function sampleSleeveInnerSection(v) {
    const h = sampleHandSection(v);
    const rx = h.rx + clearance;
    const rz = h.rz + clearance;
    const circ = Math.PI * (rx + rz);
    return { circ, rx, rz };
  }

  function evalWrapPoint(u, v, thicknessOffset) {
    const { circ, rx, rz } = sampleSleeveInnerSection(v);
    const spine = sampleSpine(v);
    const flatWidth = Math.max(80, circ - wrapGap);

    // Subtle living-hinge flex grooves near MCP palm crease
    const flexZone = Math.exp(-Math.pow((v - 0.85) / 0.06, 2));
    const flexRipple = Math.sin(v * Math.PI * 26) * flexSlotDepthMm * 0.36 * flexZone;
    const localOffset = thicknessOffset > 0 ? thicknessOffset - Math.max(0, flexRipple) : thicknessOffset;

    if (flatMode) {
      const x = (u - 0.5) * flatWidth;
      const z = -spine.y;
      const y = localOffset;
      return new THREE.Vector3(x, y, z);
    }

    // Open wrap seam on ulnar (+X, theta = 0) edge
    const gapAngle = (wrapGap / circ) * Math.PI * 2;
    const startAng = gapAngle * 0.5;
    const endAng = Math.PI * 2 - gapAngle * 0.5;
    const theta = lerp(startAng, endAng, u);

    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    // Curved transverse palm arch modulation near MCP rim (v -> 1)
    const archWeight = smoothstep(0.65, 1.0, v);
    const archZ = Math.pow(cosT, 2) * HAND_MODEL_PARAMS.palmArchCurvatureZ * 0.45 * archWeight;
    // Slight curved distal rim matching finger MCP arch heights
    const rimYCurve = (-Math.pow(cosT, 2) * 3.5 + 1.5) * smoothstep(0.82, 1.0, v);

    // Outward normal
    const nx = cosT / rx;
    const nz = sinT / rz;
    const nLen = Math.hypot(nx, nz) || 1;

    const x = spine.x + rx * cosT + (nx / nLen) * localOffset;
    const z = spine.z + rz * sinT + archZ + (nz / nLen) * localOffset;
    return new THREE.Vector3(x, spine.y + rimYCurve, z);
  }

  function sampleHeatmapColor(u, v) {
    const mcpCrease = Math.exp(-Math.pow((v - 0.86) / 0.09, 2)) * (0.45 + overallStiffness * 0.45);
    const wristSupport = Math.exp(-Math.pow((v - wristV) / 0.14, 2)) * 0.25;
    const base = 0.12 + (1 - overallStiffness) * 0.1;
    return heatmapRamp(clamp01(base + mcpCrease + wristSupport));
  }

  // --- 1. Main TPU Forearm-to-MCP Wrap Shell with Smooth Thumb Cutout ---
  const uSegs = 96;
  const vSegs = 72;
  const stride = uSegs + 1;
  const { cutoutCenterU, cutoutCenterV, cutoutRadiusU, cutoutRadiusV } = HAND_MODEL_PARAMS.thumb;

  function thumbCutoutDistSq(u, v) {
    const du = (u - cutoutCenterU) / cutoutRadiusU;
    const dv = (v - cutoutCenterV) / cutoutRadiusV;
    return du * du + dv * dv;
  }

  // Project vertices that sit just inside the cutout onto the exact smooth ellipse rim
  function snapToSmoothThumbRim(u, v) {
    const d2 = thumbCutoutDistSq(u, v);
    if (d2 < 1.0 && d2 > 0.35) {
      const d = Math.sqrt(d2);
      return [
        cutoutCenterU + ((u - cutoutCenterU) / d) * cutoutRadiusU,
        cutoutCenterV + ((v - cutoutCenterV) / d) * cutoutRadiusV,
      ];
    }
    return [u, v];
  }

  const positions = [];
  const colors = [];
  const indices = [];

  const outerBase = 0;
  for (let iv = 0; iv <= vSegs; iv++) {
    const vRaw = iv / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const uRaw = iu / uSegs;
      const [u, v] = snapToSmoothThumbRim(uRaw, vRaw);
      const p = evalWrapPoint(u, v, wallThickness);
      positions.push(p.x, p.y, p.z);
      const c = sampleHeatmapColor(u, v);
      colors.push(c.r, c.g, c.b);
    }
  }

  const innerBase = positions.length / 3;
  for (let iv = 0; iv <= vSegs; iv++) {
    const vRaw = iv / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const uRaw = iu / uSegs;
      const [u, v] = snapToSmoothThumbRim(uRaw, vRaw);
      const p = evalWrapPoint(u, v, 0);
      positions.push(p.x, p.y, p.z);
      const c = sampleHeatmapColor(u, v);
      colors.push(c.r * 0.8, c.g * 0.8, c.b * 0.8);
    }
  }

  const activeGrid = Array.from({ length: vSegs }, (_, iv) =>
    Array.from({ length: uSegs }, (_, iu) => {
      const uMid = (iu + 0.5) / uSegs;
      const vMid = (iv + 0.5) / vSegs;
      return thumbCutoutDistSq(uMid, vMid) >= 0.92;
    })
  );

  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      if (!activeGrid[iv][iu]) continue;

      const oA = outerBase + iv * stride + iu;
      const oB = oA + 1;
      const oC = oA + stride;
      const oD = oC + 1;

      const iA = innerBase + iv * stride + iu;
      const iB = iA + 1;
      const iC = iA + stride;
      const iD = iC + 1;

      indices.push(oA, oC, oB, oB, oC, oD);
      indices.push(iA, iB, iC, iB, iD, iC);

      if (iv === 0 || !activeGrid[iv - 1][iu]) {
        indices.push(oA, oB, iA, oB, iB, iA);
      }
      if (iv === vSegs - 1 || !activeGrid[iv + 1][iu]) {
        indices.push(oC, iC, oD, oD, iC, iD);
      }
      if (iu === 0 || !activeGrid[iv][iu - 1]) {
        indices.push(oA, iA, oC, oC, iA, iC);
      }
      if (iu === uSegs - 1 || !activeGrid[iv][iu + 1]) {
        indices.push(oB, oD, iB, oD, iD, iB);
      }
    }
  }

  const wrapGeometry = new THREE.BufferGeometry();
  wrapGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  wrapGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  wrapGeometry.setIndex(indices);
  wrapGeometry.computeVertexNormals();

  // --- 2. Four Open-Ended Mid-Finger Cuffs (Built from exact HAND_MODEL_PARAMS + 1.0 mm clearance) ---
  // Each cuff ends `pipJointClearanceMm` (5.5 mm) BELOW its finger's PIP joint so PIP bends freely!
  const cuffGeometries = HAND_MODEL_PARAMS.fingers.map((f) => {
    const cuffLen = Math.max(18, f.proxLen - HAND_MODEL_PARAMS.pipJointClearanceMm);
    const innerHalfW = f.baseHalfW + clearance;
    const innerHalfD = f.baseHalfW * HAND_MODEL_PARAMS.fingerDepthToWidth + clearance;

    if (flatMode) {
      const tabWidth = innerHalfW * 2.15;
      const geo = buildFlatTabGeometry(tabWidth, cuffLen, wallThickness, overallStiffness);
      const flatPalmW = palmCircumference - wrapGap;
      const xPos = f.xFrac * (flatPalmW * 0.25);
      geo.translate(xPos, 0, -(palmLength + cuffLen * 0.5 - 2));
      return geo;
    }

    const geo = buildOpenFingerCuffGeometry(
      innerHalfW,
      innerHalfD,
      cuffLen,
      wallThickness * 0.90,
      pipCuffFlareMm,
      overallStiffness
    );
    // Align each cuff identically with its finger's MCP anchor, flexion, and slight splay
    const anchor = getFingerMcpAnchor(f);
    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(mcpFlexRad, 0, -f.splayRad, 'XYZ'));
    const mat = new THREE.Matrix4().compose(anchor, quat, new THREE.Vector3(1, 1, 1));
    geo.applyMatrix4(mat);
    return geo;
  });

  // --- 3. Optional Slide-In Rigid PLA Dorsal Stay ---
  const stayThick = 3.0;
  const stayClearance = 0.6;
  const stayGeometry = buildPlaDorsalStayGeometry({
    sampleSleeveInnerSection,
    sampleSpine,
    wallThickness,
    stayThick,
    stayClearance,
    flatMode,
  });

  // --- 4. Soft Velcro Closure Straps (routed cleanly OVER the dorsal stay — zero clipping!) ---
  const strapGeometries = flatMode
    ? []
    : [0.22, 0.48].map((vPos) => {
        const sec = sampleSleeveInnerSection(vPos);
        const sp = sampleSpine(vPos);
        return buildVelcroStrapGeometry(
          sec.rx + wallThickness + 1.1,
          sec.rz + wallThickness + 1.1,
          stayThick + stayClearance + 1.0,
          17,
          sp
        );
      });

  // --- 5. Dynamic 3D Hotspots ---
  const indexAnchor = getFingerMcpAnchor(HAND_MODEL_PARAMS.fingers[0]);
  const palmSec = sampleSleeveInnerSection(1.0);
  const mcpSp = sampleSpine(1.0);
  const avgPipTrim = Math.round(HAND_MODEL_PARAMS.fingers[0].proxLen - HAND_MODEL_PARAMS.pipJointClearanceMm);

  const hotspots = [
    {
      id: 'pip_cuffs',
      badge: '1',
      title: 'Open-Tip Mid-Finger Cuffs (Below PIP)',
      description: `Cuffs match each finger's elliptical width with ${clearance.toFixed(1)} mm clearance and end ${HAND_MODEL_PARAMS.pipJointClearanceMm} mm below the PIP joints so fingers bend freely and fingertips stay open.`,
      position: flatMode
        ? new THREE.Vector3(-14, wallThickness + 4, -(palmLength + avgPipTrim * 0.7))
        : new THREE.Vector3(indexAnchor.x, indexAnchor.y + avgPipTrim * 0.85, indexAnchor.z + 12),
    },
    {
      id: 'mcp_arch',
      badge: '2',
      title: 'Curved MCP Palm Arch & Flex Slots',
      description: `Curved transverse palm arch and living-hinge relief grooves (${flexSlotDepthMm} mm) match your ${cad.mcp}° MCP / ${cad.pip}° PIP mobility.`,
      position: flatMode
        ? new THREE.Vector3(0, wallThickness + 4, -(palmLength * 0.78))
        : new THREE.Vector3(0, mcpSp.y - 12, mcpSp.z + palmSec.rz + wallThickness + 3),
    },
    {
      id: 'thumb_cutout',
      badge: '3',
      title: 'Thumb Opposition Cutout',
      description: 'Smooth rounded radial opening gives the thumb (CMC → MCP → IP) full freedom to oppose without chafing.',
      position: flatMode
        ? new THREE.Vector3(14, wallThickness + 4, -(palmLength * 0.35))
        : evalWrapPoint(cutoutCenterU, cutoutCenterV, wallThickness + 5),
    },
    {
      id: 'open_wrap',
      badge: '4',
      title: 'Flat-Printed Open-Seam TPU Wrap',
      description: `${wallThickness} mm TPU 95A wrap with ${wrapGap} mm strap gap—wraps on effortlessly over swollen knuckles and unfolds flat for zero-support printing (~${cad.printTimeMin} min).`,
      position: flatMode
        ? new THREE.Vector3((forearmCircumference - wrapGap) * 0.42, wallThickness + 4, forearmLen * 0.35)
        : new THREE.Vector3(sampleSleeveInnerSection(0.32).rx + wallThickness + 5, -forearmLen * 0.35, 0),
    },
    {
      id: 'pla_stay',
      badge: '5',
      title: 'Optional Slide-In PLA Dorsal Stay',
      description: `Separate 3.0 mm rigid PLA spine (${wristExt}° neutral wrist extension) held by dorsal straps for extra wrist stability—no dual-extruder printer needed.`,
      position: flatMode
        ? new THREE.Vector3(0, wallThickness + 9, forearmLen * 0.25)
        : new THREE.Vector3(0, -forearmLen * 0.15, -(sampleSleeveInnerSection(0.45).rz + wallThickness + 7)),
    },
  ];

  return {
    wrapGeometry,
    cuffGeometries,
    stayGeometry,
    strapGeometries,
    hotspots,
  };
}

/**
 * Builds a realistic, seamless anatomical 3D forearm + curved palm + 4 articulated fingers
 * (MCP, PIP, DIP) + separately modeled opposed thumb (CMC, MCP, IP) using the exact same
 * `HAND_MODEL_PARAMS` as the sleeve.
 * Visual preview only — excluded from STL exports.
 */
export function buildAnatomicalHandGroup(cad) {
  const { forearmLen } = cad;
  const frame = createArmFrame(cad, false);
  const {
    bodyLen,
    sampleHandSection,
    sampleSpine,
    getFingerMcpAnchor,
    mcpFlexRad,
    pipFlexRad,
    dipFlexRad,
  } = frame;

  const group = new THREE.Group();
  group.name = 'Anatomical_Hand_Reference';

  // Sculpted matte-satin anatomical material so bony knuckles, tendons & muscles catch crisp studio highlights
  const handMat = new THREE.MeshPhysicalMaterial({
    color: 0x94a8bc,
    roughness: 0.44,
    metalness: 0.04,
    clearcoat: 0.14,
    clearcoatRoughness: 0.5,
  });

  // --- 1. Seamless Forearm + Wrist + Curved Palm (with Muscles, Dorsal Tendons & Wrist Bones) ---
  const rSegs = 64;
  const vSegs = 48;
  const stride = rSegs + 1;
  const positions = [];
  const indices = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const vRaw = -0.14 + (iv / vSegs) * 1.14;
    const vClamped = clamp01(vRaw);
    const sec = sampleHandSection(vClamped);
    const sp = sampleSpine(vClamped);
    const y = vRaw < 0 ? -forearmLen + vRaw * bodyLen : sp.y;
    const zBase = vRaw < 0 ? 0 : sp.z;
    const armScale = vRaw < 0 ? 1.0 + Math.abs(vRaw) * 0.28 : 1.0;

    // Curved transverse palm arch & distal rounding near MCP knuckles
    const archWeight = smoothstep(0.65, 1.0, vClamped);
    const mcpRound = vClamped > 0.94 ? 1.0 - Math.pow((vClamped - 0.94) / 0.06, 2) * 0.14 : 1.0;

    for (let ix = 0; ix <= rSegs; ix++) {
      const th = (ix / rSegs) * Math.PI * 2;
      const cosT = Math.cos(th);
      const sinT = Math.sin(th);

      const isPalmar = Math.max(0, sinT);
      const isDorsal = Math.max(0, -sinT);

      // 1. Defined palmar muscle mounds (sized cleanly within the snug 0.6 mm TPU wrap fit!)
      const thenarMuscle =
        isPalmar *
        Math.exp(-Math.pow((vClamped - 0.67) / 0.11, 2)) *
        Math.exp(-Math.pow((cosT + 0.62) / 0.42, 2)) *
        1.2;
      const hypothenarMuscle =
        isPalmar *
        Math.exp(-Math.pow((vClamped - 0.72) / 0.13, 2)) *
        Math.exp(-Math.pow((cosT - 0.68) / 0.38, 2)) *
        0.9;
      // Subtle concave hollow in the center of the palm + fleshy MCP palmar crease pad
      const palmHollow =
        isPalmar *
        Math.exp(-Math.pow((vClamped - 0.78) / 0.09, 2)) *
        Math.exp(-Math.pow(cosT / 0.35, 2)) *
        -1.8;
      const mcpPalmarPad =
        isPalmar *
        Math.exp(-Math.pow((vClamped - 0.93) / 0.05, 2)) *
        (0.5 + 0.5 * Math.cos(cosT * Math.PI * 2.5)) *
        0.5;

      // 2. Forearm flexor/extensor muscle bellies tapering cleanly into bony wrist
      const forearmMuscle =
        Math.exp(-Math.pow((vClamped - 0.04) / 0.14, 2)) *
        (0.7 * isPalmar + 0.5 * isDorsal);

      // 3. Dorsal bony landmarks: ulnar styloid wrist bump + 4 dorsal extensor tendon/metacarpal ridges
      const ulnarStyloid =
        isDorsal *
        Math.exp(-Math.pow((vClamped - frame.wristV) / 0.045, 2)) *
        Math.exp(-Math.pow((cosT - 0.78) / 0.24, 2)) *
        0.55;
      const dorsalMetacarpalZone =
        isDorsal *
        smoothstep(frame.wristV + 0.04, 0.76, vClamped) *
        (1.0 - smoothstep(0.94, 1.0, vClamped));
      const tendonRidges =
        dorsalMetacarpalZone *
        (Math.exp(-Math.pow((cosT + 0.62) / 0.11, 2)) +
          Math.exp(-Math.pow((cosT + 0.20) / 0.11, 2)) +
          Math.exp(-Math.pow((cosT - 0.22) / 0.11, 2)) +
          Math.exp(-Math.pow((cosT - 0.60) / 0.11, 2))) *
        0.55;
      const dorsalMcpHeads =
        isDorsal *
        Math.exp(-Math.pow((vClamped - 0.96) / 0.035, 2)) *
        (Math.exp(-Math.pow((cosT + 0.62) / 0.12, 2)) +
          Math.exp(-Math.pow((cosT + 0.20) / 0.12, 2)) +
          Math.exp(-Math.pow((cosT - 0.22) / 0.12, 2)) +
          Math.exp(-Math.pow((cosT - 0.60) / 0.12, 2))) *
        0.85;

      const archZ = Math.pow(cosT, 2) * HAND_MODEL_PARAMS.palmArchCurvatureZ * 0.45 * archWeight;
      const rimYCurve = (-Math.pow(cosT, 2) * 3.5 + 1.5) * smoothstep(0.82, 1.0, vClamped);

      const radialMuscle = forearmMuscle * 0.45;
      const zSculpt =
        (thenarMuscle + hypothenarMuscle + palmHollow + mcpPalmarPad + forearmMuscle) * isPalmar -
        (ulnarStyloid + tendonRidges + dorsalMcpHeads) * isDorsal;

      const x = (sec.rx * armScale * mcpRound + radialMuscle) * cosT;
      const z = zBase + sec.rz * armScale * mcpRound * sinT + zSculpt + archZ;
      positions.push(x, y + rimYCurve, z);
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    for (let ix = 0; ix < rSegs; ix++) {
      const a = iv * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Watertight end caps
  const botCenterIdx = positions.length / 3;
  positions.push(0, -forearmLen - 0.14 * bodyLen, 0);
  const topSp = sampleSpine(1.0);
  const topCenterIdx = positions.length / 3;
  positions.push(0, topSp.y + 1.5, topSp.z + 1.0);

  const topStart = vSegs * stride;
  for (let ix = 0; ix < rSegs; ix++) {
    indices.push(botCenterIdx, ix + 1, ix);
    indices.push(topCenterIdx, topStart + ix, topStart + ix + 1);
  }

  const palmGeo = new THREE.BufferGeometry();
  palmGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  palmGeo.setIndex(indices);
  palmGeo.computeVertexNormals();
  group.add(new THREE.Mesh(palmGeo, handMat));

  // --- 2. Four Seamless Articulated Fingers (MCP -> PIP -> DIP -> Tip) ---
  for (const f of HAND_MODEL_PARAMS.fingers) {
    const fingerGeo = buildSeamlessDigitGeometry({
      segLengths: [f.proxLen, f.midLen, f.distLen],
      jointFlexRads: [0, pipFlexRad, dipFlexRad],
      baseHalfW: f.baseHalfW,
      depthToWidth: HAND_MODEL_PARAMS.fingerDepthToWidth,
      knuckleBumpRatio: HAND_MODEL_PARAMS.knuckleBumpRatio,
      palmarPadRatio: HAND_MODEL_PARAMS.palmarPadRatio,
      rootOverlapMm: 6.0, // blends cleanly into palm with zero gap or floating
    });

    const fingerMesh = new THREE.Mesh(fingerGeo, handMat);
    const anchor = getFingerMcpAnchor(f);
    fingerMesh.position.copy(anchor);
    fingerMesh.rotation.set(mcpFlexRad, 0, -f.splayRad, 'XYZ');
    group.add(fingerMesh);
  }

  // --- 3. Thumb Modeled Separately (CMC -> MCP -> IP -> Tip) with Natural Opposition ---
  const th = HAND_MODEL_PARAMS.thumb;
  const cmcSec = sampleHandSection(th.cmcV);
  const cmcSp = sampleSpine(th.cmcV);

  // Subtle thumb flexion response tied gently to MCP slider so thumb stays natural
  const thumbMcpFlex = th.mcpFlexRad + mcpFlexRad * 0.28;
  const thumbIpFlex = th.ipFlexRad + pipFlexRad * 0.22;

  const thumbGeo = buildSeamlessDigitGeometry({
    segLengths: [th.metacarpalLen, th.proxLen, th.distLen],
    jointFlexRads: [0, thumbMcpFlex, thumbIpFlex],
    baseHalfW: th.baseHalfW,
    depthToWidth: HAND_MODEL_PARAMS.thumbDepthToWidth,
    knuckleBumpRatio: HAND_MODEL_PARAMS.knuckleBumpRatio * 0.85,
    palmarPadRatio: HAND_MODEL_PARAMS.palmarPadRatio * 1.15,
    rootOverlapMm: 9.0, // roots smoothly inside the thenar eminence of the palm
  });

  const thumbMesh = new THREE.Mesh(thumbGeo, handMat);
  // Radial (-X) palmar (+Z) CMC base aligned to pass cleanly through the thumb cutout
  thumbMesh.position.set(
    -cmcSec.rx * 0.56,
    cmcSp.y + 4,
    cmcSp.z + cmcSec.rz * 0.28
  );
  // Natural abduction + palmar opposition + slight axial pronation (thumb pad faces fingers!)
  thumbMesh.rotation.set(th.oppositionRad, 0.42, th.abductionRad, 'ZYX');
  group.add(thumbMesh);

  return group;
}

/**
 * Generates ONE continuous, seamless, watertight anatomical digit mesh (3 phalanges + rounded tip)
 * using parallel-transport frames along a smoothly rounded articulated 3-joint spine.
 *
 * Features:
 *   - Smooth tapered cross-sections that are wider than they are deep (`depthToWidth < 1`).
 *   - Subtle dorsal knuckle swells at each joint (MCP/PIP/DIP or CMC/MCP/IP).
 *   - Soft palmar pads along each phalanx belly + rounded fingertip dome.
 *   - Zero cylinder/sphere seams even at 90°+ flexion.
 */
function buildSeamlessDigitGeometry({
  segLengths,
  jointFlexRads,
  baseHalfW,
  depthToWidth,
  knuckleBumpRatio,
  palmarPadRatio,
  rootOverlapMm = 6.0,
}) {
  const [L1, L2, L3] = segLengths;
  const [, flex1, flex2] = jointFlexRads;

  // Build articulated 2D-in-YZ centerline joints: root (-rootOverlapMm) -> J0 (0) -> J1 (L1) -> J2 -> Tip
  const j0 = new THREE.Vector3(0, 0, 0);
  const root = new THREE.Vector3(0, -rootOverlapMm, 0);

  const dir1 = new THREE.Vector3(0, 1, 0);
  const j1 = j0.clone().addScaledVector(dir1, L1);

  // Rotate around +X (flexing toward palmar +Z)
  const dir2 = dir1.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), flex1);
  const j2 = j1.clone().addScaledVector(dir2, L2);

  const dir3 = dir2.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), flex2);
  const tip = j2.clone().addScaledVector(dir3, L3);

  const totalLen = rootOverlapMm + L1 + L2 + L3;
  const sJ0 = rootOverlapMm / totalLen;
  const sJ1 = (rootOverlapMm + L1) / totalLen;
  const sJ2 = (rootOverlapMm + L1 + L2) / totalLen;

  // Sample crisp bony phalanx segments with tight anatomical hinge bends (eliminates "floppy hose" look!)
  const knuckleWidth = 0.036;
  function sampleCenterline(s) {
    const d = s * totalLen;
    if (d <= rootOverlapMm) {
      return root.clone().lerp(j0, d / rootOverlapMm);
    }
    const dFromJ0 = d - rootOverlapMm;
    // Tight 9% hinge radius keeps phalanx bones straight & rigid while bending crisply at PIP/DIP
    const r1 = Math.min(L1, L2) * 0.095;
    const r2 = Math.min(L2, L3) * 0.095;

    if (dFromJ0 < L1 - r1) {
      return j0.clone().addScaledVector(dir1, dFromJ0);
    }
    if (dFromJ0 <= L1 + r1) {
      const t = (dFromJ0 - (L1 - r1)) / (2 * r1);
      const p0 = j1.clone().addScaledVector(dir1, -r1);
      const p2 = j1.clone().addScaledVector(dir2, r1);
      return quadBezier(p0, j1, p2, t);
    }
    const dFromJ1 = dFromJ0 - L1;
    if (dFromJ1 < L2 - r2) {
      return j1.clone().addScaledVector(dir2, dFromJ1);
    }
    if (dFromJ1 <= L2 + r2) {
      const t = (dFromJ1 - (L2 - r2)) / (2 * r2);
      const p0 = j2.clone().addScaledVector(dir2, -r2);
      const p2 = j2.clone().addScaledVector(dir3, r2);
      return quadBezier(p0, j2, p2, t);
    }
    const dFromJ2 = dFromJ1 - L2;
    return j2.clone().addScaledVector(dir3, dFromJ2);
  }

  const lengthSteps = 56;
  const tipDomeSteps = 6;
  const radialSegs = 24;
  const stride = radialSegs + 1;

  // Build station list along shaft [0 .. 1] plus rounded fingertip dome
  const stations = [];
  for (let i = 0; i <= lengthSteps; i++) {
    const s = i / lengthSteps;
    const p = sampleCenterline(s);
    const eps = 0.004;
    const pPrev = sampleCenterline(Math.max(0, s - eps));
    const pNext = sampleCenterline(Math.min(1, s + eps));
    const tangent = pNext.sub(pPrev).normalize();

    // Anatomical taper from base to tip
    const taper = lerp(1.03, 0.72, Math.pow(Math.max(0, (s - sJ0) / (1 - sJ0)), 0.85));
    const rootTaper = s < sJ0 ? lerp(0.94, 1.03, s / sJ0) : 1.0;

    // Sharp bony knuckles at MCP (sJ0), PIP (sJ1), DIP (sJ2) + lateral bone condyle flare
    const k0 = Math.exp(-Math.pow((s - sJ0) / 0.04, 2));
    const k1 = Math.exp(-Math.pow((s - sJ1) / knuckleWidth, 2));
    const k2 = Math.exp(-Math.pow((s - sJ2) / knuckleWidth, 2));
    const knucklePeak = k0 * 0.85 + k1 * 1.15 + k2 * 0.82;
    const knuckle = knucklePeak * knuckleBumpRatio;
    const condyleFlare = knucklePeak * HAND_MODEL_PARAMS.knuckleCondyleWidthRatio;

    // Subtle bony waist near joints + fuller muscular mid-phalanx belly
    const w1 = Math.exp(-Math.pow((s - (sJ0 + sJ1) * 0.5) / 0.11, 2));
    const w2 = Math.exp(-Math.pow((s - (sJ1 + sJ2) * 0.5) / 0.085, 2));
    const w3 = Math.exp(-Math.pow((s - (sJ2 + 1.0) * 0.52) / 0.07, 2));
    const lateralBelly = (w1 * 0.95 + w2 * 0.9 + w3 * 0.75) * HAND_MODEL_PARAMS.lateralBellyRatio;
    const shaftWaist = (w1 + w2 * 0.85) * HAND_MODEL_PARAMS.shaftWaistRatio;

    // Fuller palmar soft-tissue & flexor muscle pads (with clean flexion-crease pinch right under PIP/DIP)
    const pMid1 = Math.exp(-Math.pow((s - (sJ0 + sJ1) * 0.52) / 0.10, 2));
    const pMid2 = Math.exp(-Math.pow((s - (sJ1 + sJ2) * 0.52) / 0.08, 2));
    const pTip = Math.exp(-Math.pow((s - (sJ2 + 1.0) * 0.58) / 0.075, 2));
    const jointCreasePinch = (k1 * 0.65 + k2 * 0.55) * 0.09;
    const palmarPad = (pMid1 * 1.05 + pMid2 * 1.0 + pTip * 1.3) * palmarPadRatio - jointCreasePinch;

    // Subtle fingernail bed flattening on dorsal distal phalanx
    const nailFlat = smoothstep(sJ2 + 0.02, 0.96, s) * 0.14;

    const halfW = baseHalfW * taper * rootTaper * (1 + condyleFlare + lateralBelly - shaftWaist);
    const halfD = halfW * depthToWidth;

    stations.push({ pos: p, tangent, halfW, halfD, knuckle, palmarPad, nailFlat });
  }

  // Append hemispherical rounded fingertip dome seamlessly from final station
  const lastSt = stations[stations.length - 1];
  const tipLen = lastSt.halfD * 0.95;
  for (let i = 1; i <= tipDomeSteps; i++) {
    const phi = (i / tipDomeSteps) * (Math.PI / 2);
    const scale = Math.cos(phi);
    const advance = Math.sin(phi) * tipLen;
    stations.push({
      pos: lastSt.pos.clone().addScaledVector(lastSt.tangent, advance),
      tangent: lastSt.tangent.clone(),
      halfW: Math.max(0.05, lastSt.halfW * scale),
      halfD: Math.max(0.05, lastSt.halfD * scale),
      knuckle: 0,
      palmarPad: lastSt.palmarPad * scale * 0.6,
      nailFlat: lastSt.nailFlat * scale,
    });
  }

  // Build vertices using twist-free frame: widthAxis = +X, depthAxis = cross(widthAxis, tangent)
  const widthAxis = new THREE.Vector3(1, 0, 0);
  const positions = [];
  const indices = [];

  for (const st of stations) {
    const depthAxis = new THREE.Vector3().crossVectors(widthAxis, st.tangent).normalize();

    for (let ix = 0; ix <= radialSegs; ix++) {
      const th = (ix / radialSegs) * Math.PI * 2;
      const cosT = Math.cos(th);
      const sinT = Math.sin(th);

      // Sharper bony dorsal knuckle ridge (pow 1.6 concentrates peak on dorsal crest!)
      const dorsalFactor = Math.pow(Math.max(0, -sinT), 1.6);
      const palmarFactor = Math.max(0, sinT);
      const localD =
        st.halfD *
        (1 + dorsalFactor * (st.knuckle - st.nailFlat) + palmarFactor * st.palmarPad);

      const pt = st.pos
        .clone()
        .addScaledVector(widthAxis, cosT * st.halfW)
        .addScaledVector(depthAxis, sinT * localD);

      positions.push(pt.x, pt.y, pt.z);
    }
  }

  const totalRings = stations.length - 1;
  for (let ir = 0; ir < totalRings; ir++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = ir * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Cap root end cleanly
  const rootCenterIdx = positions.length / 3;
  positions.push(stations[0].pos.x, stations[0].pos.y, stations[0].pos.z);
  for (let ix = 0; ix < radialSegs; ix++) {
    indices.push(rootCenterIdx, ix + 1, ix);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Watertight open-ended elliptical finger cuff (wider-than-deep matching the hand,
 * with exact 1.0 mm visual clearance and a subtle PIP comfort lip).
 */
function buildOpenFingerCuffGeometry(innerHalfW, innerHalfD, length, wall, flareMm, stiffness) {
  const rSegs = 28;
  const hSegs = 12;
  const stride = rSegs + 1;
  const positions = [];
  const colors = [];
  const indices = [];

  // Slight natural taper + proximal muscle-belly contour matching the fuller phalanx
  function sampleHalfAxes(t) {
    const taper = lerp(1.05, 0.96, t) + Math.sin(t * Math.PI) * 0.055;
    const rimFlare = Math.pow(t, 2.4) * flareMm;
    return {
      rx: innerHalfW * taper + rimFlare,
      rz: innerHalfD * (taper + 0.06) + rimFlare * 0.85,
    };
  }

  const innerBase = 0;
  for (let iy = 0; iy <= hSegs; iy++) {
    const t = iy / hSegs;
    const y = -2.5 + t * (length + 2.5); // overlaps palm rim slightly for seamless union
    const { rx, rz } = sampleHalfAxes(t);
    for (let ix = 0; ix <= rSegs; ix++) {
      const th = (ix / rSegs) * Math.PI * 2;
      positions.push(rx * Math.cos(th), y, rz * Math.sin(th));
      const c = heatmapRamp(clamp01(0.22 + t * 0.35 + stiffness * 0.2));
      colors.push(c.r * 0.85, c.g * 0.85, c.b * 0.85);
    }
  }

  const outerBase = positions.length / 3;
  for (let iy = 0; iy <= hSegs; iy++) {
    const t = iy / hSegs;
    const y = -2.5 + t * (length + 2.5);
    const { rx, rz } = sampleHalfAxes(t);
    for (let ix = 0; ix <= rSegs; ix++) {
      const th = (ix / rSegs) * Math.PI * 2;
      positions.push((rx + wall) * Math.cos(th), y, (rz + wall) * Math.sin(th));
      const c = heatmapRamp(clamp01(0.28 + t * 0.38 + stiffness * 0.22));
      colors.push(c.r, c.g, c.b);
    }
  }

  for (let iy = 0; iy < hSegs; iy++) {
    for (let ix = 0; ix < rSegs; ix++) {
      const oA = outerBase + iy * stride + ix;
      const oB = oA + 1;
      const oC = oA + stride;
      const oD = oC + 1;
      indices.push(oA, oC, oB, oB, oC, oD);

      const iA = innerBase + iy * stride + ix;
      const iB = iA + 1;
      const iC = iA + stride;
      const iD = iC + 1;
      indices.push(iA, iB, iC, iB, iD, iC);
    }
  }

  const topInner = innerBase + hSegs * stride;
  const topOuter = outerBase + hSegs * stride;
  for (let ix = 0; ix < rSegs; ix++) {
    indices.push(outerBase + ix, outerBase + ix + 1, innerBase + ix);
    indices.push(outerBase + ix + 1, innerBase + ix + 1, innerBase + ix);

    indices.push(topOuter + ix, topInner + ix, topOuter + ix + 1);
    indices.push(topOuter + ix + 1, topInner + ix, topInner + ix + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildFlatTabGeometry(width, length, thickness, stiffness) {
  const geo = new THREE.BoxGeometry(width, thickness, length, 4, 1, 6);
  geo.translate(0, thickness / 2, 0);
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const c = heatmapRamp(clamp01(0.32 + stiffness * 0.25));
  for (let i = 0; i < count; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function buildPlaDorsalStayGeometry({
  sampleSleeveInnerSection,
  sampleSpine,
  wallThickness,
  stayThick,
  stayClearance,
  flatMode,
}) {
  const stayLenVStart = 0.10;
  const stayLenVEnd = 0.80;
  const segs = 28;
  const stayWidth = 20;

  const positions = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const v = lerp(stayLenVStart, stayLenVEnd, t);
    const halfW = (stayWidth * 0.5) * (0.72 + 0.28 * Math.sin(t * Math.PI));
    const sp = sampleSpine(v);
    const sec = sampleSleeveInnerSection(v);

    if (flatMode) {
      const z = -sp.y;
      const yInner = wallThickness + 3.5;
      const yOuter = yInner + stayThick;
      positions.push(
        -halfW, yInner, z,
         halfW, yInner, z,
         halfW, yOuter, z,
        -halfW, yOuter, z
      );
    } else {
      const zInner = sp.z - sec.rz - wallThickness - stayClearance;
      const zOuter = zInner - stayThick;
      positions.push(
        -halfW, sp.y, zInner,
         halfW, sp.y, zInner,
         halfW, sp.y, zOuter,
        -halfW, sp.y, zOuter
      );
    }
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sNext = (s + 1) % 4;
      indices.push(a + s, b + s, a + sNext, a + sNext, b + s, b + sNext);
    }
  }
  indices.push(0, 1, 2, 0, 2, 3);
  const last = segs * 4;
  indices.push(last, last + 2, last + 1, last, last + 3, last + 2);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Soft matte Velcro closure strap wrapping cleanly OVER the dorsal PLA stay (zero clipping!).
 */
function buildVelcroStrapGeometry(rx, rz, dorsalStayBump, bandHeight, spine) {
  const segs = 56;
  const strapThick = 1.5;
  const positions = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const th = (i / segs) * Math.PI * 2;
    const cosT = Math.cos(th);
    const sinT = Math.sin(th);

    // Smoothly bridge over the dorsal PLA stay centered at theta = -PI/2 (sinT = -1)
    const dorsalFactor = Math.exp(-Math.pow((cosT) / 0.42, 2)) * Math.max(0, -sinT);
    const localRz = rz + dorsalFactor * dorsalStayBump;

    const xIn = spine.x + rx * cosT;
    const zIn = spine.z + localRz * sinT;
    const xOut = spine.x + (rx + strapThick) * cosT;
    const zOut = spine.z + (localRz + strapThick) * sinT;

    const yBot = spine.y - bandHeight / 2;
    const yTop = spine.y + bandHeight / 2;
    positions.push(xOut, yBot, zOut, xOut, yTop, zOut, xIn, yTop, zIn, xIn, yBot, zIn);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sNext = (s + 1) % 4;
      indices.push(a + s, b + s, a + sNext, a + sNext, b + s, b + sNext);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function quadBezier(p0, p1, p2, t) {
  const u = 1 - t;
  return new THREE.Vector3(
    u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    u * u * p0.z + 2 * u * t * p1.z + t * t * p2.z
  );
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function clamp01(v) {
  return clamp(v, 0, 1);
}

function heatmapRamp(v) {
  const c0 = new THREE.Color('#00E5A3');
  const c1 = new THREE.Color('#38BDF8');
  const c2 = new THREE.Color('#FBBF24');
  const c3 = new THREE.Color('#F87171');
  if (v < 0.35) return c0.lerp(c1, v / 0.35);
  if (v < 0.7) return c1.lerp(c2, (v - 0.35) / 0.35);
  return c2.lerp(c3, (v - 0.7) / 0.3);
}
