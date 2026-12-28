/**
 * Pure 2D hand geometry for the Grip Sense web app (JavaScript port of src/geometry.py).
 *
 * Stage 4 exercise: implement `angle2D`, `angleFromNormalized`, and `computeHandAngles`
 * so both Python and JavaScript pass the exact same `tests/shared_angle_cases.json` fixture.
 */

export const FINGER_JOINT_TRIPLETS = {
  index: { mcp: [0, 5, 6], pip: [5, 6, 7], dip: [6, 7, 8] },
  middle: { mcp: [0, 9, 10], pip: [9, 10, 11], dip: [10, 11, 12] },
  ring: { mcp: [0, 13, 14], pip: [13, 14, 15], dip: [14, 15, 16] },
  pinky: { mcp: [0, 17, 18], pip: [17, 18, 19], dip: [18, 19, 20] },
};

export const THUMB_JOINT_TRIPLETS = {
  cmc: [0, 1, 2],
  mcp: [1, 2, 3],
  ip: [2, 3, 4],
};

function getXY(pt) {
  if (Array.isArray(pt)) {
    return [pt[0], pt[1]];
  }
  return [pt.x, pt.y];
}

export function angle2D(a, b, c) {
  const [ax, ay] = getXY(a);
  const [bx, by] = getXY(b);
  const [cx, cy] = getXY(c);

  const ba = [ax - bx, ay - by];
  const bc = [cx - bx, cy - by];

  const lenBa = Math.sqrt(ba[0] * ba[0] + ba[1] * ba[1]);
  const lenBc = Math.sqrt(bc[0] * bc[0] + bc[1] * bc[1]);

  if (lenBa < 1e-9 || lenBc < 1e-9) {
    return null;
  }

  const dotProduct = ba[0] * bc[0] + ba[1] * bc[1];
  let cosAng = dotProduct / (lenBa * lenBc);
  cosAng = Math.max(-1, Math.min(1, cosAng));

  return Math.acos(cosAng) * (180 / Math.PI);
}

/**
 * Compute interior angle ABC from MediaPipe normalized [0, 1] landmarks,
 * correcting for non-square image aspect ratio.
 */
export function angleFromNormalized(a, b, c, imageWidth, imageHeight) {
  if (imageWidth <= 0 || imageHeight <= 0) {
    throw new Error('imageWidth and imageHeight must be positive');
  }

  const [ax, ay] = getXY(a);
  const [bx, by] = getXY(b);
  const [cx, cy] = getXY(c);

  const aPx = [ax * imageWidth, ay * imageHeight];
  const bPx = [bx * imageWidth, by * imageHeight];
  const cPx = [cx * imageWidth, cy * imageHeight];

  return angle2D(aPx, bPx, cPx);
}

/**
 * Compute all finger (MCP/PIP/DIP) and thumb (CMC/MCP/IP) interior angles
 * from 21 MediaPipe normalized landmarks.
 */
export function computeHandAngles(landmarks, imageWidth, imageHeight) {
  if (!Array.isArray(landmarks) || landmarks.length !== 21) {
    throw new Error('Expected 21 hand landmarks');
  }

  const fingers = {};
  for (const [fingerName, joints] of Object.entries(FINGER_JOINT_TRIPLETS)) {
    fingers[fingerName] = {};
    for (const [jointName, [i, j, k]] of Object.entries(joints)) {
      fingers[fingerName][jointName] = angleFromNormalized(
        landmarks[i],
        landmarks[j],
        landmarks[k],
        imageWidth,
        imageHeight
      );
    }
  }

  const thumb = {};
  for (const [jointName, [i, j, k]] of Object.entries(THUMB_JOINT_TRIPLETS)) {
    thumb[jointName] = angleFromNormalized(
      landmarks[i],
      landmarks[j],
      landmarks[k],
      imageWidth,
      imageHeight
    );
  }

  return { fingers, thumb };
}
