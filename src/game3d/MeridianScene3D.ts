import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CharactersManager3D } from "./characters3d";
import { getLocoObjectWorldPos } from "./locoInterior3d";
import { TrackSpline } from "./trackSpline";
import { Train3D } from "./train3d";
import {
  CAR_HALF_W,
  CAR_LEN,
  DECK_HEIGHT,
  DOOR_HALF_Z,
  LADDER_Z,
  LOWER_Y,
  TRAIN_TOTAL_LEN,
  UPPER_Y,
  deckBaseY,
  ladderWorldX,
  simToWorldX,
  type CameraMode,
  type ClickTarget3D,
  type CrowdSpec,
  type PromptAnchor3D,
  type SceneSnapshot,
  type WorldGraphicsSettings,
} from "./types3d";
import { World3D } from "./world3d";

export interface MeridianSceneCallbacks {
  onSceneClick: (target: ClickTarget3D) => void;
  onCameraModeChange?: (mode: CameraMode) => void;
  onDoorEvent?: (open: boolean) => void;
}

export const DEFAULT_WORLD_GRAPHICS: WorldGraphicsSettings = {
  lightingMood: "polar_twilight",
  shadowsEnabled: true,
  volumetricBeams: true,
  auroraBoost: false,
  snowIntensity: 1.0,
};

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class MeridianScene3D {
  readonly isSoftwareGl: boolean;
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private world: World3D;
  private train: Train3D;
  private chars: CharactersManager3D;
  private track = new TrackSpline();
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  // 3-point continent-reactive exterior lighting rig
  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;

  private graphics: WorldGraphicsSettings = { ...DEFAULT_WORLD_GRAPHICS };
  private tunnelDim = 0;
  private tmpTunnelSample: ReturnType<TrackSpline["sample"]> | null = null;
  private callbacks: MeridianSceneCallbacks;

  private mode: CameraMode = "follow";
  private camYaw = Math.PI;
  private camPitch = 0.18;
  private camDist = 3.2;
  private targetCamDist = 3.2;
  private camInitialized = false;
  private manualOrbitCooldown = 0;
  private smoothTarget = new THREE.Vector3(152, 1.8, 0);
  private smoothCamPos = new THREE.Vector3(155, 2.5, 0.3);

  private raycaster = new THREE.Raycaster();
  private pointerDown = false;
  private downX = 0;
  private downY = 0;
  private lastX = 0;
  private lastY = 0;
  private dragged = false;
  private resizeObs: ResizeObserver;
  private lastSnap: SceneSnapshot | null = null;
  private contextLost = false;

  // Reusable scratch vectors (zero per-frame GC allocations)
  private tmpLantern = new THREE.Vector3();
  private tmpAnchor = new THREE.Vector3();
  private tmpLadder = new THREE.Vector3();
  private tmpFloorLocal = new THREE.Vector3();
  private tmpPlayerWorld = new THREE.Vector3();
  private tmpWorldTarget = new THREE.Vector3();
  private tmpWorldCam = new THREE.Vector3();
  private tmpNdc = new THREE.Vector2();
  private tmpDesiredTarget = new THREE.Vector3();
  private tmpDesiredCam = new THREE.Vector3();
  private tmpLocoWorld = new THREE.Vector3();
  private tmpProj = new THREE.Vector3();
  private tmpSunPos = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    initial: SceneSnapshot,
    carOrder: readonly string[],
    crowdByCar: Record<string, CrowdSpec[]>,
    callbacks: MeridianSceneCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.lastSnap = initial;
    this.isSoftwareGl = detectSoftwareGl();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x283848);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(56, w / h, 0.12, 1300);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(2, window.devicePixelRatio || 1)
    );
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.graphics.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Procedural Studio IBL Environment Map for metallic rails, train armor & glacial reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.65;
    pmremGenerator.dispose();

    const canvas = this.renderer.domElement;
    canvas.style.display = "block";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.cursor = "grab";
    container.innerHTML = "";
    container.appendChild(canvas);

    // 3-point continent-reactive exterior lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x8db2d6, 0x283848, 0.94);

    this.dirLight = new THREE.DirectionalLight(0xffebd2, 1.68);
    this.dirLight.position.set(140, 72, -110);
    this.dirLight.castShadow = !this.isSoftwareGl && this.graphics.shadowsEnabled;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 10;
    this.dirLight.shadow.camera.far = 360;
    const d = 115;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.03;

    this.rimLight = new THREE.DirectionalLight(0x82b4e2, 0.62);
    this.rimLight.position.set(-90, 48, 120);

    this.scene.add(this.hemiLight, this.dirLight, this.dirLight.target, this.rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.world = new World3D(this.scene, maxAniso);
    this.train = new Train3D(this.scene, initial.carriages, callbacks.onDoorEvent);
    this.chars = new CharactersManager3D(initial.npcs, carOrder, crowdByCar);

    // Enable crisp exterior shadows on train meshes (on GPU)
    if (!this.isSoftwareGl) {
      this.train.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });
    }

    this.scene.add(this.world.group, this.train.group, this.chars.group);

    this.bindEvents(canvas);
    this.resizeObs = new ResizeObserver(() => this.handleResize());
    this.resizeObs.observe(container);
  }

  getWorldGraphics(): WorldGraphicsSettings {
    return { ...this.graphics };
  }

  setWorldGraphics(patch: Partial<WorldGraphicsSettings>): void {
    this.graphics = { ...this.graphics, ...patch };
    const allowShadows = !this.isSoftwareGl && this.graphics.shadowsEnabled;
    this.renderer.shadowMap.enabled = allowShadows;
    this.dirLight.castShadow = allowShadows;
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Wait for GPU/software-WebGL command completion before scheduling next tick on software GL. */
  afterDraw(cb: () => void): number {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== "function") {
      return window.setTimeout(cb, 80);
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (!sync) {
        window.setTimeout(cb, 80);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        window.setTimeout(cb, 80);
      }
    };
    return window.setTimeout(poll, 5);
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private bindEvents(canvas: HTMLCanvasElement): void {
    const onContextLost = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
    };
    const onContextRestored = () => {
      this.contextLost = false;
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      this.pointerDown = true;
      this.dragged = false;
      this.downX = e.clientX;
      this.downY = e.clientY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      canvas.style.cursor = "grabbing";
    };
    const onMove = (e: PointerEvent) => {
      if (!this.pointerDown) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      if (!this.dragged && Math.hypot(e.clientX - this.downX, e.clientY - this.downY) > 6) {
        this.dragged = true;
      }
      if (!this.dragged) return;
      if (this.mode === "cutaway" && Math.abs(e.clientX - this.downX) > 18) {
        this.mode = "exterior";
        this.camDist = 12.0;
        this.targetCamDist = 12.0;
        this.camPitch = 0.28;
        this.callbacks.onCameraModeChange?.("exterior");
      }
      this.camYaw = wrapAngle(this.camYaw + dx * 0.0048);
      if (this.mode === "follow") {
        this.manualOrbitCooldown = 1.8;
      }
      if (this.mode === "fulltrain") {
        this.camPitch = Math.max(0.04, Math.min(0.95, this.camPitch + dy * 0.0038));
      } else {
        this.camPitch = Math.max(-0.18, Math.min(0.72, this.camPitch + dy * 0.0038));
      }
    };
    const onUp = (e: PointerEvent) => {
      if (!this.pointerDown) return;
      this.pointerDown = false;
      canvas.style.cursor = "grab";
      if (!this.dragged) {
        this.handleClick(e.clientX, e.clientY);
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (this.mode === "fulltrain") {
        this.targetCamDist = Math.max(24.0, Math.min(185.0, this.targetCamDist + e.deltaY * 0.065));
        return;
      }
      if (this.mode === "cutaway") {
        this.targetCamDist = Math.max(6.0, Math.min(32.0, this.targetCamDist + e.deltaY * 0.012));
        return;
      }
      this.targetCamDist = Math.max(1.9, Math.min(24.0, this.targetCamDist + e.deltaY * 0.006));
      if (this.targetCamDist > 5.0 && this.mode === "follow") {
        this.mode = "exterior";
        this.callbacks.onCameraModeChange?.("exterior");
      } else if (this.targetCamDist <= 4.4 && this.mode === "exterior") {
        this.mode = "follow";
        this.manualOrbitCooldown = 0;
        this.callbacks.onCameraModeChange?.("follow");
      }
    };
    canvas.addEventListener("webglcontextlost", onContextLost);
    canvas.addEventListener("webglcontextrestored", onContextRestored);
    canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    this.cleanupListeners = () => {
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("wheel", onWheel);
    };
  }

  private cleanupListeners: () => void = () => {};

  private handleClick(clientX: number, clientY: number): void {
    const s = this.lastSnap;
    if (!s || !s.started || s.over || this.mode === "fulltrain") return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.tmpNdc.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.tmpNdc, this.camera);
    const targets = [...this.chars.pickMeshes, ...this.train.pickMeshes];
    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length === 0) return;

    const topSpecial = hits.find(
      (h) =>
        h.object.userData?.clickKind === "npc" ||
        h.object.userData?.clickKind === "ladder" ||
        h.object.userData?.clickKind === "action" ||
        h.object.userData?.clickKind === "locoObj"
    );
    if (topSpecial && topSpecial.distance < hits[0].distance + 1.8) {
      const ud = topSpecial.object.userData;
      if (ud.clickKind === "npc") {
        this.callbacks.onSceneClick({ kind: "npc", npcId: ud.npcId });
        return;
      }
      if (ud.clickKind === "ladder") {
        this.callbacks.onSceneClick({ kind: "ladder", carIdx: ud.carIdx });
        return;
      }
      if (ud.clickKind === "action") {
        this.callbacks.onSceneClick({ kind: "action", carIdx: ud.carIdx });
        return;
      }
      if (ud.clickKind === "locoObj") {
        this.callbacks.onSceneClick({
          kind: "locoObj",
          objId: ud.objId,
          floor: ud.floor as 0 | 1,
          worldX: ud.worldX as number,
          worldZ: ud.worldZ as number,
        });
        return;
      }
    }

    const floorHit = hits.find((h) => h.object.userData?.clickKind === "floor");
    if (floorHit) {
      this.tmpFloorLocal.copy(floorHit.point);
      if (floorHit.object.parent) {
        floorHit.object.parent.worldToLocal(this.tmpFloorLocal);
      }
      const carIdx = (floorHit.object.userData.carIdx as number) ?? 0;
      const worldX = carIdx * CAR_LEN + this.tmpFloorLocal.x;
      this.callbacks.onSceneClick({
        kind: "floor",
        worldX,
        worldZ: this.tmpFloorLocal.z,
        floor: (floorHit.object.userData.floor as 0 | 1) ?? s.floor,
      });
    }
  }

  getCameraMode(): CameraMode {
    return this.mode;
  }

  getCameraYaw(): number {
    return this.camYaw;
  }

  clearManualOrbit(): void {
    this.manualOrbitCooldown = 0;
  }

  isManualOrbitActive(): boolean {
    return this.pointerDown || this.manualOrbitCooldown > 0.05;
  }

  zoomBy(direction: -1 | 1): void {
    if (this.mode === "fulltrain") {
      this.targetCamDist = Math.max(24.0, Math.min(185.0, this.targetCamDist + direction * 20));
      return;
    }
    if (this.mode === "cutaway") {
      this.targetCamDist = Math.max(6.0, Math.min(32.0, this.targetCamDist + direction * 3.2));
      return;
    }
    const step = this.targetCamDist < 5.2 ? 1.15 : 2.6;
    this.targetCamDist = Math.max(1.9, Math.min(24.0, this.targetCamDist + direction * step));
    if (this.targetCamDist > 5.0 && this.mode === "follow") {
      this.mode = "exterior";
      this.callbacks.onCameraModeChange?.("exterior");
    } else if (this.targetCamDist <= 4.4 && this.mode === "exterior") {
      this.mode = "follow";
      this.manualOrbitCooldown = 0;
      this.callbacks.onCameraModeChange?.("follow");
    }
  }

  zoomIn(): void {
    this.zoomBy(-1);
  }

  zoomOut(): void {
    this.zoomBy(1);
  }

  setCameraMode(mode: CameraMode): void {
    this.mode = mode;
    if (mode === "follow") {
      this.targetCamDist = 3.2;
      this.camPitch = 0.18;
      this.manualOrbitCooldown = 0;
      if (this.lastSnap) {
        this.camYaw = this.lastSnap.playerYaw;
      }
    } else if (mode === "exterior") {
      this.targetCamDist = 13.5;
      this.camPitch = 0.28;
    } else if (mode === "fulltrain") {
      this.targetCamDist = 82.0;
      this.camPitch = 0.24;
      this.camYaw = -Math.PI * 0.66;
    } else {
      this.targetCamDist = 14.8;
      this.camYaw = -Math.PI / 2;
      this.camPitch = 0.16;
    }
    this.callbacks.onCameraModeChange?.(mode);
  }

  cycleCameraMode(): CameraMode {
    const order: CameraMode[] = ["follow", "exterior", "cutaway", "fulltrain"];
    const next = order[(order.indexOf(this.mode) + 1) % order.length];
    this.setCameraMode(next);
    return next;
  }

  snapBehindPlayer(yaw: number): void {
    this.camYaw = yaw;
    this.manualOrbitCooldown = 0;
  }

  private updateCamera(s: SceneSnapshot, dt: number, t: number): void {
    this.camDist = THREE.MathUtils.damp(this.camDist, this.targetCamDist, 7.5, dt);

    // Subtle speed-based FOV cue in exterior/fulltrain modes
    const targetFov =
      !s.started || this.mode === "fulltrain"
        ? 52 + s.throttleCur * 4
        : this.mode === "exterior"
        ? 55 + s.throttleCur * 4
        : 56;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 4, dt);
      this.camera.updateProjectionMatrix();
    }

    if (!s.started) {
      // Sweeping hero cinematic view showcasing the full train curving through the upgraded 3D world & landmarks
      const ang = -Math.PI * 0.64 + Math.sin(t * 0.11) * 0.3;
      const dist = 74 + Math.sin(t * 0.08) * 14;
      const focusU = TRAIN_TOTAL_LEN * 0.56 + Math.sin(t * 0.09) * 18;
      this.track.localToWorld(focusU, 4.4, 0, this.tmpWorldTarget);
      this.tmpWorldCam.set(
        this.tmpWorldTarget.x - Math.cos(ang) * dist,
        this.tmpWorldTarget.y + 15.5 + Math.sin(t * 0.13) * 3.8,
        this.tmpWorldTarget.z - Math.sin(ang) * dist
      );
      if (!this.camInitialized) {
        this.smoothTarget.copy(this.tmpWorldTarget);
        this.smoothCamPos.copy(this.tmpWorldCam);
        this.camInitialized = true;
      } else {
        const k = 1 - Math.exp(-dt * 4.5);
        this.smoothTarget.lerp(this.tmpWorldTarget, k);
        this.smoothCamPos.lerp(this.tmpWorldCam, k);
      }
      this.camera.position.copy(this.smoothCamPos);
      this.camera.lookAt(this.smoothTarget);
      return;
    }

    if (this.mode === "fulltrain") {
      this.track.localToWorld(TRAIN_TOTAL_LEN * 0.5, 4.6, 0, this.tmpWorldTarget);
      const horDist = Math.cos(this.camPitch) * this.camDist;
      this.tmpWorldCam.set(
        this.tmpWorldTarget.x - Math.cos(this.camYaw) * horDist,
        this.tmpWorldTarget.y + Math.sin(this.camPitch) * this.camDist + 3.0,
        this.tmpWorldTarget.z - Math.sin(this.camYaw) * horDist
      );
      if (!this.camInitialized) {
        this.smoothTarget.copy(this.tmpWorldTarget);
        this.smoothCamPos.copy(this.tmpWorldCam);
        this.camInitialized = true;
      } else {
        const k = 1 - Math.exp(-dt * 7);
        this.smoothTarget.lerp(this.tmpWorldTarget, k);
        this.smoothCamPos.lerp(this.tmpWorldCam, k);
      }
      this.camera.position.copy(this.smoothCamPos);
      this.camera.lookAt(this.smoothTarget);
      this.applyTurbulenceShake(s, t, "fulltrain");
      return;
    }

    const px = simToWorldX(s.playerX);
    const pz = s.playerZ;
    let deckY = deckBaseY(s.floor);
    if (s.climb) {
      const e = s.climb.t * s.climb.t * (3 - 2 * s.climb.t);
      deckY = deckBaseY(s.climb.from) + (deckBaseY(s.climb.to) - deckBaseY(s.climb.from)) * e;
    }

    if (this.pointerDown && this.dragged) {
      this.manualOrbitCooldown = 1.8;
    } else if (this.manualOrbitCooldown > 0) {
      this.manualOrbitCooldown = Math.max(0, this.manualOrbitCooldown - dt * (s.walking ? 1.5 : 1.0));
    }

    if (this.mode === "follow" && !this.pointerDown && !s.climb && this.manualOrbitCooldown <= 0) {
      const yawDiff = wrapAngle(s.playerYaw - this.camYaw);
      if (s.turning) {
        this.camYaw = wrapAngle(this.camYaw + yawDiff * (1 - Math.exp(-dt * 11)));
      } else if (s.walking) {
        this.camYaw = wrapAngle(this.camYaw + yawDiff * (1 - Math.exp(-dt * 5.8)));
      }
      if (s.walking || s.turning) {
        this.camPitch += (0.18 - this.camPitch) * (1 - Math.exp(-dt * 2.5));
      }
    }

    const fwdX = Math.cos(this.camYaw);
    const fwdZ = Math.sin(this.camYaw);
    const rightX = -fwdZ;
    const rightZ = fwdX;
    if (this.mode === "cutaway") {
      this.camYaw = -Math.PI / 2;
    }

    this.tmpDesiredTarget.set(px, deckY + (this.mode === "follow" ? 1.38 : 2.35), pz);
    const shoulder = this.mode === "follow" ? 0.3 : 0;
    const horDist = Math.cos(this.camPitch) * this.camDist;
    this.tmpDesiredCam.set(
      this.tmpDesiredTarget.x - fwdX * horDist + rightX * shoulder,
      this.tmpDesiredTarget.y +
        Math.sin(this.camPitch) * this.camDist +
        (this.mode === "follow" ? 0.3 : 1.5),
      this.tmpDesiredTarget.z - fwdZ * horDist + rightZ * shoulder
    );

    if (this.mode === "follow" && this.camDist <= 4.7) {
      this.tmpDesiredCam.y = Math.max(
        deckY + 0.52,
        Math.min(deckY + DECK_HEIGHT - 0.35, this.tmpDesiredCam.y)
      );
      this.tmpDesiredCam.z = Math.max(
        -CAR_HALF_W + 0.38,
        Math.min(CAR_HALF_W - 0.38, this.tmpDesiredCam.z)
      );
      const dx = this.tmpDesiredCam.x - this.tmpDesiredTarget.x;
      if (Math.abs(dx) > 0.01) {
        const minCar = Math.floor(Math.min(this.tmpDesiredTarget.x, this.tmpDesiredCam.x) / CAR_LEN);
        const maxCar = Math.floor(Math.max(this.tmpDesiredTarget.x, this.tmpDesiredCam.x) / CAR_LEN);
        for (let k = Math.max(0, minCar); k <= Math.min(10, maxCar + 1); k++) {
          const bx = k * CAR_LEN;
          const u = (bx - this.tmpDesiredTarget.x) / dx;
          if (u > 0.02 && u < 1.0) {
            const zHit =
              this.tmpDesiredTarget.z + (this.tmpDesiredCam.z - this.tmpDesiredTarget.z) * u;
            const isSolid = k === 0 || k === 10 || Math.abs(zHit) > DOOR_HALF_Z - 0.1;
            if (isSolid) {
              const safeU = Math.max(0.08, u - 0.12);
              this.tmpDesiredCam.lerpVectors(this.tmpDesiredTarget, this.tmpDesiredCam, safeU);
              break;
            }
          }
        }
      }
      this.tmpDesiredCam.x = Math.max(0.45, Math.min(CAR_LEN * 10 - 2.9, this.tmpDesiredCam.x));
    }

    this.track.localToWorld(
      this.tmpDesiredTarget.x,
      this.tmpDesiredTarget.y,
      this.tmpDesiredTarget.z,
      this.tmpWorldTarget
    );
    this.track.localToWorld(
      this.tmpDesiredCam.x,
      this.tmpDesiredCam.y,
      this.tmpDesiredCam.z,
      this.tmpWorldCam
    );

    if (!this.camInitialized) {
      this.smoothTarget.copy(this.tmpWorldTarget);
      this.smoothCamPos.copy(this.tmpWorldCam);
      this.camInitialized = true;
    } else {
      const k = 1 - Math.exp(-dt * 10);
      this.smoothTarget.lerp(this.tmpWorldTarget, k);
      this.smoothCamPos.lerp(this.tmpWorldCam, k);
    }

    this.camera.position.copy(this.smoothCamPos);
    this.camera.lookAt(this.smoothTarget);
    this.applyTurbulenceShake(s, t, this.mode);
  }

  private applyTurbulenceShake(s: SceneSnapshot, t: number, mode: CameraMode): void {
    const turb = s.started ? Math.max(0, Math.min(1, s.turbulenceIntensity ?? 0)) : 0;
    if (turb <= 0.004) return;
    const isSevere = s.turbulenceSeverity === "severe";
    const ampPos =
      mode === "follow"
        ? isSevere
          ? 0.072
          : 0.026
        : mode === "fulltrain"
        ? isSevere
          ? 0.46
          : 0.17
        : isSevere
        ? 0.18
        : 0.068;
    const ampRoll =
      mode === "follow"
        ? isSevere
          ? 0.013
          : 0.005
        : mode === "fulltrain"
        ? isSevere
          ? 0.016
          : 0.006
        : isSevere
        ? 0.02
        : 0.008;
    const sx = (Math.sin(t * 11.4) * 0.65 + Math.sin(t * 21.8 + 1.2) * 0.35) * ampPos * turb;
    const sy = (Math.sin(t * 14.2 + 0.7) * 0.6 + Math.cos(t * 24.5) * 0.4) * ampPos * turb;
    const sr = Math.sin(t * 8.1 + 0.4) * ampRoll * turb;
    this.camera.translateX(sx);
    this.camera.translateY(sy);
    this.camera.rotateZ(sr);
  }

  private projectPoint(v: THREE.Vector3): { x: number; y: number; visible: boolean } {
    this.tmpProj.copy(v).project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (this.tmpProj.z < -1 || this.tmpProj.z > 1) return { x: 0, y: 0, visible: false };
    return {
      x: (this.tmpProj.x * 0.5 + 0.5) * w,
      y: (-this.tmpProj.y * 0.5 + 0.5) * h,
      visible: true,
    };
  }

  renderFrame(s: SceneSnapshot, dt: number): PromptAnchor3D {
    this.lastSnap = s;
    if (this.contextLost) {
      return { x: 0, y: 0, visible: false, ladderX: 0, ladderY: 0, ladderVisible: false };
    }

    const t = performance.now() / 1000;
    const scrollM = s.distance * 48 + (s.started ? 0 : t * 4.2);
    this.track.update(scrollM);

    const sampleU = s.started ? simToWorldX(s.playerX) : TRAIN_TOTAL_LEN * 0.5;
    const tSample = this.track.sample(
      Math.max(0, Math.min(TRAIN_TOTAL_LEN, sampleU)),
      this.tmpTunnelSample ?? undefined
    );
    const targetDim = tSample.tunnelW > 0.2 ? Math.min(1, (tSample.tunnelW - 0.15) / 0.55) : 0;
    this.tunnelDim += (targetDim - this.tunnelDim) * Math.min(1, dt * 3.5);
    const lightScale = 1 - this.tunnelDim * 0.84;

    const hideInterior = this.mode === "fulltrain" || !s.started;
    this.chars.group.visible = !hideInterior;
    if (!hideInterior) {
      this.chars.update(s, dt, t, this.track);
    }

    this.updateCamera(s, dt, t);
    this.chars.getHeroLanternWorldPos(this.tmpLantern);
    this.train.update(s, dt, t, this.camera.position, this.tmpLantern, this.mode, this.track);
    this.world.update(s, dt, t, this.camera.position, this.mode, this.track, this.graphics);

    // Sync 3-point exterior lighting rig smoothly with active world continent, weather & mood
    const ls = this.world.lightingState;
    this.hemiLight.color.copy(ls.hemiSky);
    this.hemiLight.groundColor.copy(ls.hemiGround);
    this.hemiLight.intensity = ls.hemiIntensity * lightScale;

    this.dirLight.color.copy(ls.keyColor);
    this.dirLight.intensity = ls.keyIntensity * lightScale;
    this.tmpSunPos
      .copy(ls.sunDir)
      .multiplyScalar(170)
      .add(this.smoothTarget);
    this.dirLight.position.copy(this.tmpSunPos);
    this.dirLight.target.position.copy(this.smoothTarget);
    this.dirLight.target.updateMatrixWorld();

    this.rimLight.color.copy(ls.rimColor);
    this.rimLight.intensity = ls.rimIntensity * lightScale;
    this.rimLight.position.set(
      this.smoothTarget.x - ls.sunDir.x * 130,
      this.smoothTarget.y + 62,
      this.smoothTarget.z - ls.sunDir.z * 130
    );

    this.renderer.render(this.scene, this.camera);

    if (!s.started || s.over || this.mode === "fulltrain") {
      return { x: 0, y: 0, visible: false, ladderX: 0, ladderY: 0, ladderVisible: false };
    }

    const npcPos = s.nearNpcId ? this.chars.getNpcWorldPos(s.nearNpcId) : null;
    const locoLocalPos = s.nearLocoObjId ? getLocoObjectWorldPos(s.nearLocoObjId, 9) : null;
    const pwx = simToWorldX(s.playerX);
    this.track.localToWorld(pwx, deckBaseY(s.floor), s.playerZ, this.tmpPlayerWorld);
    const locoWorldPos = locoLocalPos
      ? this.track.localToWorld(locoLocalPos.x, locoLocalPos.y, locoLocalPos.z, this.tmpLocoWorld)
      : null;
    const dNpc = npcPos ? npcPos.distanceTo(this.tmpPlayerWorld) : Infinity;
    const dLoco = locoWorldPos ? locoWorldPos.distanceTo(this.tmpPlayerWorld) : Infinity;

    if (locoWorldPos && dLoco <= dNpc) {
      this.tmpAnchor.copy(locoWorldPos);
    } else if (npcPos) {
      this.tmpAnchor.set(npcPos.x, npcPos.y + 2.12, npcPos.z);
    } else {
      this.track.localToWorld(pwx, deckBaseY(s.floor) + 2.08, s.playerZ, this.tmpAnchor);
    }
    const main = this.projectPoint(this.tmpAnchor);

    const lwx = ladderWorldX(s.nearCarIdx);
    const nearLadder =
      !s.climb &&
      Math.abs(simToWorldX(s.playerX) - lwx) < 1.65 &&
      Math.abs(s.playerZ - LADDER_Z) < 1.6;
    let ladder = { x: 0, y: 0, visible: false };
    if (nearLadder) {
      this.track.localToWorld(
        lwx,
        (s.floor === 0 ? LOWER_Y : UPPER_Y) + 1.85,
        LADDER_Z + 0.15,
        this.tmpLadder
      );
      ladder = this.projectPoint(this.tmpLadder);
    }

    return {
      x: main.x,
      y: main.y,
      visible: main.visible,
      ladderX: ladder.x,
      ladderY: ladder.y,
      ladderVisible: ladder.visible,
    };
  }

  dispose(): void {
    this.resizeObs.disconnect();
    this.cleanupListeners();
    this.world.dispose();
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
