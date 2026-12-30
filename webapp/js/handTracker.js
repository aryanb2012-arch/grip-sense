import { computeHandAngles } from './geometry.js';


const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [0, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [0, 13], [13, 14], [14, 15], [15, 16],// Ring
  [0, 17], [17, 18], [18, 19], [19, 20],// Pinky
  [5, 9], [9, 13], [13, 17],            // Palm arch
];

export class LiveHandTracker {
  constructor({ videoEl, canvasEl, onStatus, onAngles }) {
    this.videoEl = videoEl;
    this.canvasEl = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.onStatus = onStatus;
    this.onAngles = onAngles;

    this.running = false;
    this.handLandmarker = null;
    this.stream = null;
    this.lastVideoTime = -1;
    this.rafId = null;

    // Smoothed angle readings
    this.smoothed = { mcp: 55, pip: 62, dip: 42 };
  }

  async start() {
    if (this.running) return;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.onStatus('Webcam API unavailable in this browser or context (requires HTTPS or localhost).');
      return;
    }

    try {
      this.onStatus('Loading MediaPipe Hand Landmarker model...');
      if (!this.handLandmarker) {
        const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14');
        const { FilesetResolver, HandLandmarker } = vision;
        const fileset = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        );
        this.handLandmarker = await HandLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
        });
      }

      this.onStatus('Requesting webcam access...');
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });

      this.videoEl.srcObject = this.stream;
      await this.videoEl.play();

      this.canvasEl.width = this.videoEl.videoWidth || 640;
      this.canvasEl.height = this.videoEl.videoHeight || 480;

      this.running = true;
      this.onStatus('Tracking active — hold your hand sideways in view & comfortably curl your fingers.');
      this._loop();
    } catch (err) {
      console.error(err);
      this.onStatus(`Camera / MediaPipe error: ${err.message || 'Permission denied'}`);
      this.stop();
    }
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.videoEl.srcObject = null;
    this.ctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
  }

  _loop() {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(() => this._loop());

    if (this.videoEl.readyState < 2) return;
    if (this.videoEl.currentTime === this.lastVideoTime) return;
    this.lastVideoTime = this.videoEl.currentTime;

    const nowMs = performance.now();
    const result = this.handLandmarker.detectForVideo(this.videoEl, nowMs);

    this.ctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);

    if (result.landmarks && result.landmarks.length > 0) {
      const lm = result.landmarks[0];
      const angles = computeHandAngles(lm, this.canvasEl.width, this.canvasEl.height);

      this._drawHand(lm);

      // Compute flexion angles (degrees bent from straight 180°) using ported angle2D()
      // Average Index (5,6,7,8) & Middle (9,10,11,12) for stable clinical readout
      const idxMCP = 180 - angles.fingers.index.mcp;
      const idxPIP = 180 - angles.fingers.index.pip;
      const idxDIP = 180 - angles.fingers.index.dip;

      const midMCP = 180 - angles.fingers.middle.mcp;
      const midPIP = 180 - angles.fingers.middle.pip;
      const midDIP = 180 - angles.fingers.middle.dip;

            if (
        angles.fingers.index.mcp === null ||
        angles.fingers.index.pip === null ||
        angles.fingers.index.dip === null ||
        angles.fingers.middle.mcp === null ||
        angles.fingers.middle.pip === null ||
        angles.fingers.middle.dip === null
      ) {
        return;
      }

      const rawMCP = clamp((idxMCP + midMCP) / 2, 20, 90);
      const rawPIP = clamp((idxPIP + midPIP) / 2, 25, 100);
      const rawDIP = clamp((idxDIP + midDIP) / 2, 15, 75);

      // Exponential smoothing
      const alpha = 0.22;
      this.smoothed.mcp = Math.round(this.smoothed.mcp * (1 - alpha) + rawMCP * alpha);
      this.smoothed.pip = Math.round(this.smoothed.pip * (1 - alpha) + rawPIP * alpha);
      this.smoothed.dip = Math.round(this.smoothed.dip * (1 - alpha) + rawDIP * alpha);

      this.onAngles({ ...this.smoothed });
    }
  }

  _drawHand(landmarks) {
    const w = this.canvasEl.width;
    const h = this.canvasEl.height;

    // Draw bones
    this.ctx.lineWidth = 2.5;
    this.ctx.strokeStyle = 'rgba(0, 229, 163, 0.85)';
    for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
      const a = landmarks[startIdx];
      const b = landmarks[endIdx];
      this.ctx.beginPath();
      this.ctx.moveTo(a.x * w, a.y * h);
      this.ctx.lineTo(b.x * w, b.y * h);
      this.ctx.stroke();
    }

    // Draw joints (highlight MCP=5,9; PIP=6,10; DIP=7,11)
    const keyJoints = new Set([5, 6, 7, 9, 10, 11]);
    for (let i = 0; i < landmarks.length; i++) {
      const pt = landmarks[i];
      const isKey = keyJoints.has(i);
      this.ctx.beginPath();
      this.ctx.arc(pt.x * w, pt.y * h, isKey ? 5.5 : 3.2, 0, Math.PI * 2);
      this.ctx.fillStyle = isKey ? '#00E5A3' : '#F1F5F9';
      this.ctx.fill();
      if (isKey) {
        this.ctx.lineWidth = 2;
        this.ctx.strokeStyle = '#0B0F14';
        this.ctx.stroke();
      }
    }
  }
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
