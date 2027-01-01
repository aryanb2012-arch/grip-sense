import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { buildOptionASleeve, buildAnatomicalHandGroup } from './gripGeometry.js';

const MATERIAL_PRESETS = {
  tpu: {
    color: 0x1e2c36,
    roughness: 0.62,
    metalness: 0.04,
    clearcoat: 0.18,
  },
  pla: {
    color: 0x2a3748,
    roughness: 0.42,
    metalness: 0.08,
    clearcoat: 0.1,
  },
  silicone: {
    color: 0x163832,
    roughness: 0.54,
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

    this.viewMode = 'solid';     // 'solid' | 'xray' | 'heatmap'
    this.materialKey = 'tpu';    // Option A is TPU-first!
    this.showHotspots = true;
    this.showPlaStay = true;
    this.showModelHand = true;
    this.flatPrintMode = false;
    this.isCustomModel = false;
    this.selectedHotspotId = null;

    this.hotspotsData = [];
    this.hotspotElements = new Map();
    this.tpuMeshes = [];
    this.plaStayMesh = null;
    this.modelHandGroup = null;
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
    this.camera = new THREE.PerspectiveCamera(38, width / height, 1, 1800);
    this.camera.position.set(175, 105, 315);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 95;
    this.controls.maxDistance = 640;
    this.controls.autoRotate = false;
    this.controls.autoRotateSpeed = 1.25;
    this.controls.target.set(0, 34, 0);

    this.controls.addEventListener('start', () => {
      this.camAnim = null;
    });

    // Cross-section clipping plane along X axis
    this.clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 60);

    this.modelRoot = new THREE.Group();
    this.scene.add(this.modelRoot);

    this.parametricGroup = new THREE.Group();
    this.modelRoot.add(this.parametricGroup);

    this.customGroup = new THREE.Group();
    this.customGroup.visible = false;
    this.scene.add(this.customGroup);
  }

  _initLighting() {
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(140, 220, 160);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x8bb8e8, 0.58);
    fillLight.position.set(-160, 70, -100);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x00e5a3, 0.65);
    rimLight.position.set(-70, -80, -180);
    this.scene.add(rimLight);
  }

  _initStage() {
    this.grid = new THREE.GridHelper(340, 24, 0x26303d, 0x161d26);
    this.grid.position.y = -108;
    this.grid.material.opacity = 0.65;
    this.grid.material.transparent = true;
    this.scene.add(this.grid);

    const ringGeo = new THREE.RingGeometry(82, 84, 72);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00e5a3,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.2,
    });
    this.pedestalRing = new THREE.Mesh(ringGeo, ringMat);
    this.pedestalRing.rotation.x = -Math.PI / 2;
    this.pedestalRing.position.y = -107.6;
    this.scene.add(this.pedestalRing);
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

  updateParametricGrip(cad) {
    this.currentCad = cad;

    // Dispose previous meshes
    while (this.parametricGroup.children.length > 0) {
      const child = this.parametricGroup.children.pop();
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }
    this.tpuMeshes = [];
    this.plaStayMesh = null;
    this.modelHandGroup = null;

    const { wrapGeometry, cuffGeometries, stayGeometry, strapGeometries, hotspots } =
      buildOptionASleeve(cad, { flatMode: this.flatPrintMode });
    this.hotspotsData = hotspots;

    // Position stage grid directly beneath the model (build plate in flat mode!)
    const floorY = this.flatPrintMode ? -1 : -(cad.forearmLen + 8);
    this.grid.position.y = floorY;
    this.pedestalRing.position.y = floorY + 0.4;

    // 1. Main TPU wrap + 4 open-tip PIP finger cuffs
    const tpuGroup = new THREE.Group();
    tpuGroup.name = 'GripSense_OptionA_TPU_Wrap';

    const wrapMesh = new THREE.Mesh(wrapGeometry, this._createTpuMaterial());
    tpuGroup.add(wrapMesh);
    this.tpuMeshes.push(wrapMesh);

    for (const cuffGeo of cuffGeometries) {
      const cuffMesh = new THREE.Mesh(cuffGeo, this._createTpuMaterial());
      tpuGroup.add(cuffMesh);
      this.tpuMeshes.push(cuffMesh);
    }
    this.tpuExportGroup = tpuGroup;
    this.parametricGroup.add(tpuGroup);

    // 2. Optional Slide-In Rigid PLA Dorsal Stay (distinct crisp slate-mint finish)
    const stayMat = new THREE.MeshPhysicalMaterial({
      color: 0x00e5a3,
      roughness: 0.32,
      metalness: 0.12,
      clearcoat: 0.25,
      transparent: this.viewMode === 'xray',
      opacity: this.viewMode === 'xray' ? 0.55 : 0.92,
      side: THREE.DoubleSide,
      clippingPlanes: this.viewMode === 'xray' ? [this.clipPlane] : [],
    });
    this.plaStayMesh = new THREE.Mesh(stayGeometry, stayMat);
    this.plaStayMesh.name = 'GripSense_OptionA_PLA_Dorsal_Stay';
    this.plaStayMesh.visible = this.showPlaStay;
    this.parametricGroup.add(this.plaStayMesh);

    // 3. Soft Velcro Closure Straps (Worn Mode only)
    const strapMat = new THREE.MeshStandardMaterial({
      color: 0x0f161f,
      roughness: 0.88,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    for (const sGeo of strapGeometries) {
      const strapMesh = new THREE.Mesh(sGeo, strapMat);
      this.parametricGroup.add(strapMesh);
    }

    // 4. Anatomical Model Hand inside the wrap (Worn Mode only; excluded from STL export)
    if (!this.flatPrintMode) {
      this.modelHandGroup = buildAnatomicalHandGroup(cad);
      this.modelHandGroup.visible = this.showModelHand;
      this.parametricGroup.add(this.modelHandGroup);
    }

    this._rebuildHotspotDOM();
  }

  _createTpuMaterial() {
    const isHeatmap = this.viewMode === 'heatmap';
    const isXray = this.viewMode === 'xray';
    const preset = MATERIAL_PRESETS[this.materialKey] || MATERIAL_PRESETS.tpu;

    if (isHeatmap) {
      return new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.45,
        metalness: 0.04,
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

  setShowPlaStay(enabled) {
    this.showPlaStay = enabled;
    if (this.plaStayMesh) this.plaStayMesh.visible = enabled;
  }

  setShowModelHand(enabled) {
    this.showModelHand = enabled;
    if (this.modelHandGroup) this.modelHandGroup.visible = enabled && !this.flatPrintMode;
  }

  setFlatPrintMode(enabled) {
    this.flatPrintMode = enabled;
    if (this.currentCad) {
      this.updateParametricGrip(this.currentCad);
    }
    this.setCameraPreset(enabled ? 'top' : 'iso');
  }

  _refreshMaterials() {
    for (const m of this.tpuMeshes) {
      m.material.dispose();
      m.material = this._createTpuMaterial();
    }
    if (this.plaStayMesh) {
      this.plaStayMesh.material.transparent = this.viewMode === 'xray';
      this.plaStayMesh.material.opacity = this.viewMode === 'xray' ? 0.55 : 0.92;
      this.plaStayMesh.material.clippingPlanes = this.viewMode === 'xray' ? [this.clipPlane] : [];
      this.plaStayMesh.material.needsUpdate = true;
    }
    if (this.isCustomModel) {
      this.customGroup.traverse((obj) => {
        if (obj.isMesh && obj.userData.isCustomUpload) {
          const mat = this._createTpuMaterial();
          if (this.viewMode === 'heatmap') {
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
    const wornPresets = {
      iso:    { pos: new THREE.Vector3(175, 105, 315), target: new THREE.Vector3(0, 34, 0) },
      side:   { pos: new THREE.Vector3(345, 42, 18),   target: new THREE.Vector3(0, 34, 0) },
      dorsal: { pos: new THREE.Vector3(-40, 68, -320), target: new THREE.Vector3(0, 34, 0) },
      top:    { pos: new THREE.Vector3(0, 340, 95),    target: new THREE.Vector3(0, 36, 0) },
    };
    const flatPresets = {
      iso:    { pos: new THREE.Vector3(165, 195, 195), target: new THREE.Vector3(0, 0, -5) },
      side:   { pos: new THREE.Vector3(260, 55, 0),    target: new THREE.Vector3(0, 0, -5) },
      dorsal: { pos: new THREE.Vector3(-140, 160, -180), target: new THREE.Vector3(0, 0, -5) },
      top:    { pos: new THREE.Vector3(0, 315, 20),    target: new THREE.Vector3(0, 0, -5) },
    };
    const table = this.flatPrintMode ? flatPresets : wornPresets;
    const p = table[preset] || table.iso;
    this.camAnim = {
      startPos: this.camera.position.clone(),
      endPos: p.pos,
      startTarget: this.controls.target.clone(),
      endTarget: p.target,
      t: 0,
    };
  }

  async loadCustomFile(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    const arrayBuffer = await file.arrayBuffer();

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
      const mesh = new THREE.Mesh(geometry, this._createTpuMaterial());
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

    const box = new THREE.Box3().setFromObject(loadedObject);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 1);
    const scale = 170 / maxDim;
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
    this.setCameraPreset(this.flatPrintMode ? 'top' : 'iso');
  }

  exportSTLBlob() {
    if (!this.tpuExportGroup) return null;
    const exporter = new STLExporter();
    const binarySTL = exporter.parse(this.tpuExportGroup, { binary: true });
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
