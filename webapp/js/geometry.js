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

/**
 * Return interior angle ABC in degrees [0, 180], or null if a vector has zero length.
 * Points can be objects `{ x, y }` or 2-element arrays `[x, y]`.
 *
 * TODO (your turn!):
 *  1. Read x, y from each point (helper: `const x = Array.isArray(p) ? p[0] : p.x`).
 *  2. Compute ba and bc vectors, and their lengths with `Math.hypot`.
 *  3. If either length < 1e-9, return `null` (do NOT return 180!).
 *  4. Compute dot product, divide by (lenBA * lenBC), clamp to [-1, 1], return degrees.
 */
export function angle2D(a, b, c) {
  throw new Error('TODO: implement angle2D in webapp/js/geometry.js');
}

/**
 * Compute interior angle ABC from MediaPipe normalized [0, 1] landmarks,
 * correcting for non-square image aspect ratio.
 *
 * TODO (your turn!):
 *  1. Throw Error if imageWidth <= 0 || imageHeight <= 0.
 *  2. Scale each point's (x, y) by (imageWidth, imageHeight).
 *  3. Delegate to `angle2D(...)`.
 */
export function angleFromNormalized(a, b, c, imageWidth, imageHeight) {
  throw new Error('TODO: implement angleFromNormalized in webapp/js/geometry.js');
}

/**
 * Compute all finger (MCP/PIP/DIP) and thumb (CMC/MCP/IP) interior angles
 * from 21 MediaPipe normalized landmarks.
 *
 * TODO (your turn!):
 *  1. Throw Error if !Array.isArray(landmarks) || landmarks.length !== 21.
 *  2. Loop over FINGER_JOINT_TRIPLETS and THUMB_JOINT_TRIPLETS using `angleFromNormalized`.
 *  3. Return `{ fingers, thumb }`.
 */
export function computeHandAngles(landmarks, imageWidth, imageHeight) {
  throw new Error('TODO: implement computeHandAngles in webapp/js/geometry.js');
}
