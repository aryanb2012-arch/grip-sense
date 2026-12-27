import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { buildErgonomicGripGeometry } from './gripGeometry.js';

const MATERIAL_PRESETS = {
  pla: {
    color: 0x2a3748,
    roughness: 0.42,
    metalness: 0.08,
    clearcoat: 0.1,
  },
  tpu: {
    color: 0x1e2c36,
    roughness: 0.68,
    metalness: 0.02,
    clearcoat: 0.22,
  },
  silicone: {
    color: 0x163832,
    roughness: 0.55,
    metalness: 0.0,
    clearcoat: 0.35,
  },
  wireframe: {
    color: 0x00e5a3,
    roughness: 0.3,
    metalness: 0.1,
    wireframe: true,
  },
};

export class GripStudioViewer {
  constructor({ canvas, hotspotsLayer, onHotspotSelect }) {
    this.canvas = canvas;
    this.hotspotsLayer = hotspotsLayer;
    this.onHotspotSelect = onHotspotSelect;

    this.viewMode = 'solid'; // 'solid' | 'xray' | 'heatmap'
    this.materialKey = 'pla'; // 'pla' | 'tpu' | 'silicone' | 'wireframe'
    this.showHotspots = true;
    this.showPenReference = true;
    this.isCustomModel = false;
    this.selectedHotspotId = null;

    this.hotspotsData = [];
    this.hotspotElements = new Map();

    // Camera transition state
    this.camAnim = null;

    this._initScene();
    this._initLighting();
    this._initStage();
    this._initResize();
    this._animate();
  }

  _initScene() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.localClippingEnabled = true;

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const width = this.canvas.clientWidth || 800;
    const height = this.canvas.clientHeight || 560;
    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.5, 1200);
    this.camera.position.set(105, 58, 125);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 42;
    this.controls.maxDistance = 320;
    this.controls.autoRotate = false;
    this.controls.autoRotateSpeed = 1.4;
    this.controls.target.set(0, 0, 0);

    // Cancel camera tween if user grabs viewport
    this.controls.addEventListener('start', () => {
      this.camAnim = null;
    });

    // Clipping plane for cross-section / X-ray inspection (slices along X axis)
    this.clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 30);

    // Model root group (tilted slightly like an ergonomic pen at rest)
    this.modelRoot = new THREE.Group();
    this.modelRoot.rotation.z = -0.32;
    this.scene.add(this.modelRoot);

    this.parametricGroup = new THREE.Group();
    this.modelRoot.add(this.parametricGroup);

    this.customGroup = new THREE.Group();
    this.customGroup.visible = false;
    this.scene.add(this.customGroup);
  }

  _initLighting() {
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(90, 140, 100);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x8bb8e8, 0.55);
    fillLight.position.set(-100, 40, -60);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x00e5a3, 0.65);
    rimLight.position.set(-40, -60, -110);
    this.scene.add(rimLight);
  }

  _initStage() {
    // Subtle CAD floor grid
    const grid = new THREE.GridHelper(220, 22, 0x26303d, 0x161d26);
    grid.position.y = -58;
    grid.material.opacity = 0.65;
    grid.material.transparent = true;
    this.scene.add(grid);

    // Subtle circular studio pedestal ring
    const ringGeo = new THREE.RingGeometry(46, 47.2, 72);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00e5a3,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.22,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -57.8;
    this.scene.add(ring);
  }

  _initResize() {
    const onResize = () => {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      if (w === 0 || h === 0) return;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    };
    this._resizeObserver = new ResizeObserver(onResize);
    this._resizeObserver.observe(this.canvas.parentElement);
    onResize();
  }

  /**
   * Rebuilds the parametric 3D grip mesh & reference utensil shaft from CAD params.
   */
  updateParametricGrip(cad) {
    this.currentCad = cad;

    // Clear previous meshes cleanly
    while (this.parametricGroup.children.length > 0) {
      const child = this.parametricGroup.children.pop();
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    }

    const { geometry, hotspots } = buildErgonomicGripGeometry(cad);
    this.hotspotsData = hotspots;

    const material = this._createGripMaterial();
    this.gripMesh = new THREE.Mesh(geometry, material);
    this.gripMesh.name = 'GripSense_Ergonomic_Aid';
    this.parametricGroup.add(this.gripMesh);

    // Reference pen / utensil shaft passing through the inner bore
    this._buildPenReference(cad);
    this._rebuildHotspotDOM();
  }

  _buildPenReference(cad) {
    const shaftGroup = new THREE.Group();
    const r = cad.shaftDiameter / 2;
    const totalLen = cad.gripLength + 54;

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.65,
      roughness: 0.3,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });

    const shaftGeo = new THREE.CylinderGeometry(r, r, totalLen, 32);
    const shaftMesh = new THREE.Mesh(shaftGeo, bodyMat);
    shaftMesh.position.y = 8;
    shaftGroup.add(shaftMesh);

    // Tapered pen nib at bottom
    const tipGeo = new THREE.ConeGeometry(r, 18, 32);
    const tipMesh = new THREE.Mesh(tipGeo, bodyMat);
    tipMesh.rotation.x = Math.PI;
    tipMesh.position.y = -totalLen / 2 - 1;
    shaftGroup.add(tipMesh);

    shaftGroup.visible = this.showPenReference;
    this.penReference = shaftGroup;
    this.parametricGroup.add(shaftGroup);
  }

  _createGripMaterial() {
    const isHeatmap = this.viewMode === 'heatmap';
    const isXray = this.viewMode === 'xray';
    const preset = MATERIAL_PRESETS[this.materialKey] || MATERIAL_PRESETS.pla;

    if (isHeatmap) {
      return new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.42,
        metalness: 0.05,
        side: THREE.DoubleSide,
        clippingPlanes: [],
      });
    }

    if (preset.wireframe) {
      return new THREE.MeshBasicMaterial({
        color: preset.color,
        wireframe: true,
        transparent: true,
        opacity: 0.72,
        clippingPlanes: isXray ? [this.clipPlane] : [],
      });
    }

    return new THREE.MeshPhysicalMaterial({
      color: isXray ? 0x00e5a3 : preset.color,
      roughness: isXray ? 0.25 : preset.roughness,
      metalness: preset.metalness,
      clearcoat: preset.clearcoat || 0,
      transparent: isXray,
      opacity: isXray ? 0.52 : 1.0,
      side: THREE.DoubleSide,
      clippingPlanes: isXray ? [this.clipPlane] : [],
      clipShadows: true,
    });
  }

  setViewMode(mode) {
    this.viewMode = mode;
    this._refreshMaterials();
  }

  setMaterial(materialKey) {
    this.materialKey = materialKey;
    if (this.viewMode === 'heatmap') {
      this.viewMode = 'solid';
    }
    this._refreshMaterials();
  }

  setClipOffset(valMm) {
    this.clipPlane.constant = valMm;
  }

  setAutoRotate(enabled) {
    this.controls.autoRotate = enabled;
  }

  setShowHotspots(enabled) {
    this.showHotspots = enabled;
    this.hotspotsLayer.style.display = enabled && !this.isCustomModel ? 'block' : 'none';
  }

  setShowPenReference(enabled) {
    this.showPenReference = enabled;
    if (this.penReference) this.penReference.visible = enabled;
  }

  _refreshMaterials() {
    if (this.gripMesh) {
      this.gripMesh.material.dispose();
      this.gripMesh.material = this._createGripMaterial();
    }
    // Also apply view/material updates to custom uploaded meshes
    if (this.isCustomModel) {
      this.customGroup.traverse((obj) => {
        if (obj.isMesh && obj.userData.isCustomUpload) {
          const mat = this._createGripMaterial();
          if (this.viewMode === 'heatmap') {
            // Custom uploads may not have vertex colors; fall back gracefully
            mat.vertexColors = Boolean(obj.geometry.attributes.color);
            if (!mat.vertexColors) mat.color.setHex(0x00e5a3);
          }
          obj.material.dispose();
          obj.material = mat;
        }
      });
    }
  }

  setCameraPreset(preset) {
    const presets = {
      iso: { pos: new THREE.Vector3(105, 58, 125), target: new THREE.Vector3(0, 0, 0) },
      side: { pos: new THREE.Vector3(155, 8, 0), target: new THREE.Vector3(0, 0, 0) },
      top: { pos: new THREE.Vector3(0, 165, 18), target: new THREE.Vector3(0, 0, 0) },
      bore: { pos: new THREE.Vector3(-42, 118, 65), target: new THREE.Vector3(0, 10, 0) },
    };
    const p = presets[preset] || presets.iso;
    this.camAnim = {
      startPos: this.camera.position.clone(),
      endPos: p.pos,
      startTarget: this.controls.target.clone(),
      endTarget: p.target,
      t: 0,
    };
  }

  /**
   * Loads a user's Fusion 360 exported .STL or .GLB/.GLTF file into the studio viewport.
   */
  async loadCustomFile(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    const arrayBuffer = await file.arrayBuffer();

    // Clear previous custom model
    while (this.customGroup.children.length > 0) {
      const c = this.customGroup.children.pop();
      c.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }

    let loadedObject;

    if (ext === 'stl') {
      const loader = new STLLoader();
      const geometry = loader.parse(arrayBuffer);
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, this._createGripMaterial());
      mesh.userData.isCustomUpload = true;
      loadedObject = mesh;
    } else if (ext === 'glb' || ext === 'gltf') {
      const loader = new GLTFLoader();
      const gltf = await new Promise((resolve, reject) => {
        loader.parse(arrayBuffer, '', resolve, reject);
      });
      loadedObject = gltf.scene;
    } else {
      throw new Error('Unsupported file format. Please upload an .STL, .GLB, or .GLTF file.');
    }

    // Center & fit custom model nicely onto the studio stage (~95mm bounding size)
    const box = new THREE.Box3().setFromObject(loadedObject);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 1);
    const scale = 95 / maxDim;
    loadedObject.position.sub(center);

    const wrapper = new THREE.Group();
    wrapper.add(loadedObject);
    wrapper.scale.setScalar(scale);

    this.customGroup.add(wrapper);
    this.customGroup.visible = true;
    this.modelRoot.visible = false;
    this.isCustomModel = true;
    this.hotspotsLayer.style.display = 'none';
    this.setCameraPreset('iso');
  }

  returnToParametric() {
    this.isCustomModel = false;
    this.customGroup.visible = false;
    this.modelRoot.visible = true;
    this.hotspotsLayer.style.display = this.showHotspots ? 'block' : 'none';
    this.setCameraPreset('iso');
  }

  /**
   * Exports the generated parametric grip mesh as a binary 3D-printable .STL Blob.
   */
  exportSTLBlob() {
    if (!this.gripMesh) return null;
    const exporter = new STLExporter();
    // Export upright (un-tilted) for clean 3D printer build-plate orientation
    const exportMesh = new THREE.Mesh(this.gripMesh.geometry);
    const binarySTL = exporter.parse(exportMesh, { binary: true });
    return new Blob([binarySTL], { type: 'application/octet-stream' });
  }

  _rebuildHotspotDOM() {
    this.hotspotsLayer.innerHTML = '';
    this.hotspotElements.clear();

    for (const h of this.hotspotsData) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hotspot-pin';
      btn.textContent = h.badge;
      btn.setAttribute('aria-label', h.title);
      btn.title = h.title;
      if (this.selectedHotspotId === h.id) {
        btn.classList.add('selected');
      }
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectedHotspotId = h.id;
        for (const [id, el] of this.hotspotElements.entries()) {
          el.classList.toggle('selected', id === h.id);
        }
        if (this.onHotspotSelect) this.onHotspotSelect(h);
      });
      this.hotspotsLayer.appendChild(btn);
      this.hotspotElements.set(h.id, btn);
    }
  }

  clearSelectedHotspot() {
    this.selectedHotspotId = null;
    for (const el of this.hotspotElements.values()) {
      el.classList.remove('selected');
    }
  }

  _updateHotspotPositions() {
    if (!this.showHotspots || this.isCustomModel) return;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    const tempV = new THREE.Vector3();

    this.modelRoot.updateMatrixWorld();

    for (const h of this.hotspotsData) {
      const el = this.hotspotElements.get(h.id);
      if (!el) continue;

      tempV.copy(h.position).applyMatrix4(this.modelRoot.matrixWorld);
      tempV.project(this.camera);

      // Hide if behind camera
      if (tempV.z > 1) {
        el.style.display = 'none';
        continue;
      }
      el.style.display = 'grid';
      const x = (tempV.x * 0.5 + 0.5) * width;
      const y = (-tempV.y * 0.5 + 0.5) * height;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
    }
  }

  _animate() {
    requestAnimationFrame(() => this._animate());

    if (this.camAnim) {
      this.camAnim.t = Math.min(1, this.camAnim.t + 0.06);
      const ease = 1 - Math.pow(1 - this.camAnim.t, 3);
      this.camera.position.lerpVectors(this.camAnim.startPos, this.camAnim.endPos, ease);
      this.controls.target.lerpVectors(this.camAnim.startTarget, this.camAnim.endTarget, ease);
      if (this.camAnim.t >= 1) this.camAnim = null;
    }

    this.controls.update();
    this._updateHotspotPositions();
    this.renderer.render(this.scene, this.camera);
  }
}
