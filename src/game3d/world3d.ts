import * as THREE from "three";
import { syncBiome3D, type BiomeId } from "../biomes";
import { CONTINENT_ORDER, CONTINENTS } from "./continents";
import type { TrackSample, TrackSpline } from "./trackSpline";
import {
  CAR_HALF_W,
  ROOF_Y,
  TRAIN_TOTAL_LEN,
  simToWorldX,
  type CameraMode,
  type LightingMood,
  type SceneSnapshot,
  type WorldGraphicsSettings,
} from "./types3d";
import {
  createStructureMaterials,
  makeDetailedBridgePylon,
  makeDetailedCatenaryPylon,
  makeDetailedFrozenRuin,
  makeDetailedSignalGantry,
  makeDetailedTunnelArch,
  makeLandmarkPromontory,
  makeSculptedHorizonRange,
  type ApocAssetId,
  type StructureMaterials,
} from "./worldStructures";
import { createWorldTextures, type WorldTextureBundle } from "./worldTextures";

interface SceneryChunk {
  group: THREE.Group;
  baseX: number;
  biomeGroups: Record<BiomeId, THREE.Group>;
}

interface MidRuinSlot {
  group: THREE.Group;
  baseX: number;
  side: -1 | 1;
  distZ: number;
  assetId: ApocAssetId;
  scale: number;
  rotY: number;
  spindriftMesh?: THREE.Mesh;
}

interface PortalSlot {
  group: THREE.Group;
  phase: number;
}

export interface WorldLightingState {
  sunDir: THREE.Vector3;
  keyColor: THREE.Color;
  keyIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  rimColor: THREE.Color;
  rimIntensity: number;
}

const APOC_MID_ASSETS: readonly ApocAssetId[] = [
  "apoc_ruined_skyscraper",
  "apoc_broken_overpass",
  "apoc_volcanic_crag",
  "apoc_wrecked_ship",
  "crane",
  "tower",
];

const SPAN_X = 480;
const CHUNK_COUNT = 20;
const CHUNK_SPACING = SPAN_X / CHUNK_COUNT;
const FAR_SNOW_COUNT = 1200;
const STREAK_COUNT = 780;
const SPINDRIFT_BILLBOARD_COUNT = 48;
const BOGIE_SNOW_COUNT = 520;
const RIBBON_SEGS = 190;
const RIBBON_U_MIN = -200;
const RIBBON_U_MAX = 330;
const TERRAIN_SEGS_U = 124;
const TERRAIN_SEGS_Z = 16;
const MID_SLOT_COUNT = 26;
const MID_SPAN_X = 540;
const BRIDGE_PYLON_COUNT = 5;
const TUNNEL_ARCH_COUNT = 14;
const CATENARY_COUNT = 28;
const GANTRY_COUNT = 6;
const RETAINING_WALL_COUNT = 34;

function seeded(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function setRgbColor(target: THREE.Color, c: [number, number, number]): THREE.Color {
  return target.setRGB(c[0] / 255, c[1] / 255, c[2] / 255);
}

function createRibbonStripGeometry(segs: number): THREE.BufferGeometry {
  const vCount = (segs + 1) * 2;
  const positions = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const indices: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    uvs[i * 4 + 0] = t * 44;
    uvs[i * 4 + 1] = 0;
    uvs[i * 4 + 2] = t * 44;
    uvs[i * 4 + 3] = 1;
    if (i < segs) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function createBoxRibbonGeometry(segs: number): THREE.BufferGeometry {
  const vCount = (segs + 1) * 4;
  const positions = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const indices: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const o = i * 8;
    uvs[o + 0] = t * 52;
    uvs[o + 1] = 0;
    uvs[o + 2] = t * 52;
    uvs[o + 3] = 0.35;
    uvs[o + 4] = t * 52;
    uvs[o + 5] = 1;
    uvs[o + 6] = t * 52;
    uvs[o + 7] = 0.65;
    if (i < segs) {
      const a = i * 4;
      const n = (i + 1) * 4;
      indices.push(a + 0, n + 0, a + 1, a + 1, n + 0, n + 1);
      indices.push(a + 1, n + 1, a + 2, a + 2, n + 1, n + 2);
      indices.push(a + 3, n + 3, a + 0, a + 0, n + 3, n + 0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function createTerrainRibbonGeometry(): THREE.BufferGeometry {
  const cols = TERRAIN_SEGS_U + 1;
  const rows = TERRAIN_SEGS_Z;
  const positions = new Float32Array(cols * rows * 3);
  const colors = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices: number[] = [];
  for (let i = 0; i < TERRAIN_SEGS_U; i++) {
    for (let j = 0; j < rows - 1; j++) {
      const a = i * rows + j;
      const b = a + 1;
      const c = (i + 1) * rows + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function createAuroraCurtainMaterial(phaseOffset: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 0.25 },
      uPhase: { value: phaseOffset },
      uColorA: { value: new THREE.Color(0x28e2b2) },
      uColorB: { value: new THREE.Color(0x3a9cff) },
      uColorC: { value: new THREE.Color(0x9854e8) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uPhase;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float sway = sin(uv.x * 12.0 + uTime * 0.42 + uPhase) * 14.0
                   + cos(uv.x * 23.0 - uTime * 0.28 + uPhase * 1.7) * 6.5;
        p.z += sway;
        p.y += sin(uv.x * 7.5 + uTime * 0.31 + uPhase) * 7.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uStrength;
      uniform float uPhase;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform vec3 uColorC;
      varying vec2 vUv;
      void main() {
        // Fine vertical curtain filaments drifting horizontally
        float r1 = sin(vUv.x * 58.0 + uTime * 0.65 + uPhase) * 0.5 + 0.5;
        float r2 = sin(vUv.x * 116.0 - uTime * 0.92 + uPhase * 2.1) * 0.5 + 0.5;
        float r3 = sin(vUv.x * 26.0 + uTime * 0.25 - vUv.y * 2.4) * 0.5 + 0.5;
        float rays = pow(r1 * 0.52 + r2 * 0.28 + r3 * 0.20, 1.45);
        // Bright sharp lower curtain edge fading smoothly upward into stratosphere
        float vert = smoothstep(0.0, 0.22, vUv.y) * pow(1.0 - vUv.y, 1.65);
        float edgeX = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
        vec3 col = mix(uColorA, uColorB, smoothstep(0.15, 0.62, vUv.y));
        col = mix(col, uColorC, smoothstep(0.52, 0.95, vUv.y) * 0.72);
        float alpha = rays * vert * edgeX * uStrength * 0.52;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col * (1.15 + rays * 0.5), alpha);
      }
    `,
  });
}

function createSkyShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x0d1722) },
      uMid: { value: new THREE.Color(0x2c3e50) },
      uHorizon: { value: new THREE.Color(0x6c8094) },
      uSunColor: { value: new THREE.Color(0xffe1b8) },
      uSunDir: { value: new THREE.Vector3(0.55, 0.24, -0.78).normalize() },
      uTime: { value: 0 },
      uAurora: { value: 0.15 },
      uCloudCover: { value: 0.65 },
      uStarStrength: { value: 0.55 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uAurora;
      uniform float uCloudCover;
      uniform float uStarStrength;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += a * vnoise(p);
          p = rot * p * 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.15, 1.0);
        float hc = max(0.0, h);

        // Multi-stop atmospheric scattering sky gradient
        vec3 col = hc < 0.24
          ? mix(uHorizon, uMid, pow(hc / 0.24, 0.78))
          : mix(uMid, uTop, pow((hc - 0.24) / 0.76, 0.92));

        // Mie forward scattering + polar sun corona + 22-degree ice-crystal halo (parhelion)
        float sunDot = max(0.0, dot(d, normalize(uSunDir)));
        float mieWide = pow(sunDot, 5.0) * 0.42;
        float mieCore = pow(sunDot, 42.0) * 0.72;
        float sunDisc = smoothstep(0.9968, 0.9986, sunDot) * 1.45;
        // 22-degree ice halo ring (~cos(22 deg) = 0.927)
        float haloRing = exp(-pow((sunDot - 0.925) * 34.0, 2.0)) * 0.14 * smoothstep(0.0, 0.18, hc);
        col += uSunColor * (mieWide + mieCore + sunDisc + haloRing) * (1.0 - uCloudCover * 0.35);

        // Two-layer parallax storm clouds with silver/golden backlit rims
        float invH = 1.0 / (hc + 0.18);
        vec2 cUv = d.xz * invH * 0.42 + vec2(uTime * 0.0085, -uTime * 0.0032);
        float n1 = fbm(cUv * 2.2);
        float n2 = fbm(cUv * 4.8 + vec2(3.1, -uTime * 0.007));
        float density = smoothstep(0.30, 0.76, n1 * 0.64 + n2 * 0.36);
        float cloudMask = smoothstep(0.01, 0.16, hc) * (1.0 - smoothstep(0.76, 0.99, hc));
        vec3 cloudDark = mix(uTop * 0.95, uMid * 0.68, 1.0 - hc);
        vec3 cloudLit = mix(uHorizon * 1.06, uSunColor * 1.18, pow(sunDot, 2.5) * 0.78);
        float rim = smoothstep(0.32, 0.68, n1) * (1.0 - smoothstep(0.55, 0.88, n2));
        vec3 cloudCol = mix(cloudDark, cloudLit, clamp(0.28 + rim * 0.65 + mieWide * 0.8, 0.0, 1.0));
        col = mix(col, cloudCol, density * cloudMask * uCloudCover * 0.84);

        // High-altitude polar aurora veil in the upper sky dome
        float aurBand = smoothstep(0.10, 0.38, hc) * (1.0 - smoothstep(0.46, 0.84, hc));
        float aurWave = fbm(vec2(atan(d.z, d.x) * 2.4 + uTime * 0.03, hc * 4.5));
        vec3 aurCol = mix(vec3(0.12, 0.82, 0.62), vec3(0.42, 0.32, 0.86), smoothstep(0.32, 0.68, hc));
        col += aurCol * aurBand * uAurora * (0.34 * (0.4 + 0.6 * aurWave));

        // Subtle crisp star twinkle in upper clear patches
        float starCell = hash(floor(d.xz * 260.0 / (hc + 0.35)));
        float star = step(0.9965, starCell) * smoothstep(0.22, 0.65, hc) * (1.0 - density * uCloudCover * 0.85);
        col += vec3(0.86, 0.92, 1.0) * star * uStarStrength * (0.65 + 0.35 * sin(uTime * 2.4 + starCell * 90.0));

        // Soft horizon atmospheric mist blend
        float horMist = exp(-abs(h) * 10.5);
        col = mix(col, uHorizon, horMist * 0.62);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export class World3D {
  readonly group = new THREE.Group();
  readonly fog: THREE.FogExp2;
  readonly lightingState: WorldLightingState = {
    sunDir: new THREE.Vector3(0.55, 0.32, -0.76).normalize(),
    keyColor: new THREE.Color(0xffe0b8),
    keyIntensity: 1.55,
    hemiSky: new THREE.Color(0x88b0d4),
    hemiGround: new THREE.Color(0x283848),
    hemiIntensity: 0.9,
    rimColor: new THREE.Color(0x98c4eb),
    rimIntensity: 0.55,
  };

  private textures: WorldTextureBundle;
  private mats: StructureMaterials;
  private scene: THREE.Scene;

  // Sky, celestial bodies, aurora & 3D horizon mountain ranges
  private skyGroup = new THREE.Group();
  private skyMat: THREE.ShaderMaterial;
  private stars: THREE.Points;
  private celestialDisc: THREE.Mesh;
  private celestialHalo: THREE.Sprite;
  private auroraGroup = new THREE.Group();
  private auroraMats: THREE.ShaderMaterial[] = [];
  private horizonMountainMat: THREE.MeshStandardMaterial;
  private horizonSpireMat: THREE.MeshStandardMaterial;

  // Dynamic curved/pitched/banked track geometry + overhead catenary wire
  private railLeftMesh: THREE.Mesh;
  private railRightMesh: THREE.Mesh;
  private ballastMesh: THREE.Mesh;
  private girderLeftMesh: THREE.Mesh;
  private girderRightMesh: THREE.Mesh;
  private catenaryWireMesh: THREE.Mesh;
  private sleepers: THREE.InstancedMesh;
  private sleeperCount = 270;
  private piers: THREE.InstancedMesh;
  private pierCount = 36;
  private bridgePylons: PortalSlot[] = [];
  private tunnelArches: PortalSlot[] = [];
  private catenaryPylons: THREE.Group[] = [];
  private signalGantries: THREE.Group[] = [];
  private retainingWalls: THREE.InstancedMesh;

  // Volumetric locomotive headlight cones
  private headlightGroup = new THREE.Group();
  private headlightBeamLeft: THREE.Mesh;
  private headlightBeamRight: THREE.Mesh;
  private headlightMat: THREE.MeshBasicMaterial;

  // High-res PBR sculpted terrain ribbons + polar abyss + chasm mist deck
  private terrainLeft: THREE.Mesh;
  private terrainRight: THREE.Mesh;
  private abyssMesh: THREE.Mesh;
  private valleyMistMesh: THREE.Mesh;
  private valleyMistMat: THREE.MeshBasicMaterial;

  // Multi-layer scenery
  private chunks: SceneryChunk[] = [];
  private midRuins: MidRuinSlot[] = [];
  private landmarks = new Map<BiomeId, THREE.Group>();

  // 4-layer upgraded Snowpiercer blizzard + plow spray
  private farSnow: THREE.Points;
  private farSnowMat: THREE.PointsMaterial;
  private farSnowPos: Float32Array;
  private farSnowSeeds: Float32Array;
  private snowStreaks: THREE.LineSegments;
  private snowStreakMat: THREE.LineBasicMaterial;
  private streakPos: Float32Array;
  private streakSeeds: Float32Array;
  private spindriftBillboards: THREE.Mesh[] = [];
  private spindriftSeeds: Float32Array;
  private bogieSnow: THREE.Points;
  private bogieSnowMat: THREE.PointsMaterial;
  private bogieSnowPos: Float32Array;
  private bogieSnowSeeds: Float32Array;

  // Turbulence VFX
  private turbGroup = new THREE.Group();
  private turbBoulders: Array<{
    mesh: THREE.Mesh;
    phase: number;
    ratio: number;
    side: -1 | 1;
    size: number;
    speed: number;
    spin: THREE.Vector3;
  }> = [];
  private turbBoulderMat: THREE.MeshStandardMaterial;
  private turbPlumes: Array<{
    mesh: THREE.Mesh;
    phase: number;
    ratio: number;
    side: -1 | 1;
    speed: number;
    baseScale: number;
  }> = [];
  private turbPlumeMat: THREE.MeshBasicMaterial;

  // Reusable zero-GC scratch objects
  private groundBaseColor = new THREE.Color(0x94a8bc);
  private groundMidColor = new THREE.Color(0x52667a);
  private groundDeepColor = new THREE.Color(0x263442);
  private tmpTopC = new THREE.Color();
  private tmpMidC = new THREE.Color();
  private tmpHorC = new THREE.Color();
  private tmpHazeC = new THREE.Color();
  private tmpSunC = new THREE.Color();
  private tmpBlendC = new THREE.Color();
  private tmpColor = new THREE.Color();
  private tmpColorRock = new THREE.Color(0x25303c);
  private tmpColorIce = new THREE.Color(0x5894be);
  private tmpColorSnow = new THREE.Color(0xd2e2f0);
  private tmpMat = new THREE.Matrix4();
  private tmpPos = new THREE.Vector3();
  private tmpScale = new THREE.Vector3(1, 1, 1);
  private tmpYawQuat = new THREE.Quaternion();
  private upAxis = new THREE.Vector3(0, 1, 0);
  private tmpSample: TrackSample = {
    u: 0,
    pos: new THREE.Vector3(),
    tangent: new THREE.Vector3(1, 0, 0),
    right: new THREE.Vector3(0, 0, 1),
    up: new THREE.Vector3(0, 1, 0),
    quat: new THREE.Quaternion(),
    yaw: 0,
    pitch: 0,
    bank: 0,
    curvature: 0,
    bridgeW: 0,
    trestleW: 0,
    tunnelW: 0,
    cliffSide: 0,
    cliffHeight: 0,
    valleyDepth: 0,
    worldS: 0,
  };

  constructor(scene: THREE.Scene, maxAnisotropy = 4) {
    this.scene = scene;
    this.fog = new THREE.FogExp2(0x465a6e, 0.0072);
    scene.fog = this.fog;

    this.textures = createWorldTextures(maxAnisotropy);
    this.mats = createStructureMaterials(this.textures);

    this.skyGroup.position.set(TRAIN_TOTAL_LEN * 0.5, 0, 0);
    this.group.add(this.skyGroup);

    // 1. Atmospheric Scattering Polar Sky Dome
    this.skyMat = createSkyShaderMaterial();
    const sky = new THREE.Mesh(new THREE.SphereGeometry(620, 36, 24), this.skyMat);
    this.skyGroup.add(sky);

    // 2. Crisp star field + glowing celestial disc & corona halo
    const starPos = new Float32Array(420 * 3);
    for (let i = 0; i < 420; i++) {
      const th = seeded(i * 3) * Math.PI * 2;
      const phi = seeded(i * 3 + 1) * Math.PI * 0.44 + 0.14;
      const r = 540;
      starPos[i * 3] = Math.cos(th) * Math.cos(phi) * r;
      starPos[i * 3 + 1] = Math.sin(phi) * r;
      starPos[i * 3 + 2] = Math.sin(th) * Math.cos(phi) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: 0xe6f2ff,
        size: 1.8,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      })
    );
    this.skyGroup.add(this.stars);

    this.celestialDisc = new THREE.Mesh(
      new THREE.SphereGeometry(14, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff0d4, fog: false })
    );
    this.celestialHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.glowHaloTex,
        color: 0xffd9a4,
        transparent: true,
        opacity: 0.72,
        fog: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.celestialHalo.scale.set(145, 145, 1);
    this.skyGroup.add(this.celestialDisc, this.celestialHalo);

    // 3. Animated Volumetric GLSL Aurora Curtains
    for (let i = 0; i < 3; i++) {
      const ribbonGeo = new THREE.PlaneGeometry(540, 68, 48, 4);
      const auroraMat = createAuroraCurtainMaterial(i * 2.15);
      this.auroraMats.push(auroraMat);
      const ribbon = new THREE.Mesh(ribbonGeo, auroraMat);
      ribbon.position.set(0, 118 + i * 22, -230 - i * 42);
      ribbon.rotation.y = (i - 1) * 0.24;
      this.auroraGroup.add(ribbon);
    }
    this.skyGroup.add(this.auroraGroup);

    // 4. True 3D Sculpted Horizon Alpine Mountain Ranges & Megacity Spires
    const horizon = makeSculptedHorizonRange();
    this.horizonMountainMat = horizon.mountainMat;
    this.horizonSpireMat = horizon.spireMat;
    this.skyGroup.add(horizon.group);

    // 5. High-Resolution Textured PBR Glacial Terrain Ribbons + Polar Abyss + Valley Mist
    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.terrainAlbedo,
      normalMap: this.textures.terrainNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: this.textures.terrainRoughness,
      roughness: 0.86,
      metalness: 0.06,
    });
    this.terrainLeft = new THREE.Mesh(createTerrainRibbonGeometry(), terrainMat);
    this.terrainRight = new THREE.Mesh(createTerrainRibbonGeometry(), terrainMat);
    this.terrainLeft.frustumCulled = false;
    this.terrainRight.frustumCulled = false;
    this.terrainLeft.receiveShadow = true;
    this.terrainRight.receiveShadow = true;
    this.group.add(this.terrainLeft, this.terrainRight);

    this.abyssMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1180, 960),
      new THREE.MeshStandardMaterial({
        map: this.textures.abyssAlbedo,
        roughnessMap: this.textures.abyssRoughness,
        roughness: 0.64,
        metalness: 0.16,
      })
    );
    this.abyssMesh.rotation.x = -Math.PI / 2;
    this.abyssMesh.position.set(TRAIN_TOTAL_LEN * 0.5, -62, 0);
    this.group.add(this.abyssMesh);

    // Swirling translucent chasm mist deck hovering inside gorges beneath viaduct bridges
    this.valleyMistMat = new THREE.MeshBasicMaterial({
      map: this.textures.spindriftTex,
      color: 0xa4bed6,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.valleyMistMesh = new THREE.Mesh(new THREE.PlaneGeometry(920, 740), this.valleyMistMat);
    this.valleyMistMesh.rotation.x = -Math.PI / 2;
    this.valleyMistMesh.position.set(TRAIN_TOTAL_LEN * 0.5, -24, 0);
    this.group.add(this.valleyMistMesh);

    // 6. Upgraded PBR Track Rails, Frosted Ballast, Viaduct Girders & Catenary Wire
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xb0c2d4,
      roughness: 0.17,
      metalness: 0.94,
    });
    const ballastMat = new THREE.MeshStandardMaterial({
      color: 0x9aa8b6,
      map: this.textures.ballastAlbedo,
      normalMap: this.textures.ballastNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.94,
      metalness: 0.05,
    });
    const girderMat = new THREE.MeshStandardMaterial({
      color: 0x7a8d9f,
      map: this.textures.steelAlbedo,
      normalMap: this.textures.steelNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: this.textures.steelRoughness,
      roughness: 0.52,
      metalness: 0.82,
    });
    const wireMat = new THREE.MeshStandardMaterial({
      color: 0x98aec4,
      roughness: 0.35,
      metalness: 0.88,
    });

    this.ballastMesh = new THREE.Mesh(createRibbonStripGeometry(RIBBON_SEGS), ballastMat);
    this.ballastMesh.receiveShadow = true;
    this.railLeftMesh = new THREE.Mesh(createBoxRibbonGeometry(RIBBON_SEGS), railMat);
    this.railRightMesh = new THREE.Mesh(createBoxRibbonGeometry(RIBBON_SEGS), railMat);
    this.girderLeftMesh = new THREE.Mesh(createBoxRibbonGeometry(RIBBON_SEGS), girderMat);
    this.girderRightMesh = new THREE.Mesh(createBoxRibbonGeometry(RIBBON_SEGS), girderMat);
    this.girderLeftMesh.castShadow = true;
    this.girderRightMesh.castShadow = true;
    this.girderLeftMesh.receiveShadow = true;
    this.girderRightMesh.receiveShadow = true;
    this.catenaryWireMesh = new THREE.Mesh(createBoxRibbonGeometry(RIBBON_SEGS), wireMat);

    for (const m of [
      this.ballastMesh,
      this.railLeftMesh,
      this.railRightMesh,
      this.girderLeftMesh,
      this.girderRightMesh,
      this.catenaryWireMesh,
    ]) {
      m.frustumCulled = false;
      this.group.add(m);
    }

    this.sleepers = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.38, 0.16, 4.95),
      new THREE.MeshStandardMaterial({
        map: this.textures.sleeperAlbedo,
        roughness: 0.88,
        metalness: 0.14,
      }),
      this.sleeperCount
    );
    this.sleepers.frustumCulled = false;
    this.sleepers.receiveShadow = true;
    this.group.add(this.sleepers);

    this.piers = new THREE.InstancedMesh(
      new THREE.BoxGeometry(3.2, 66, 9.2),
      this.mats.concrete,
      this.pierCount
    );
    this.piers.frustumCulled = false;
    this.piers.receiveShadow = true;
    this.group.add(this.piers);

    for (let i = 0; i < BRIDGE_PYLON_COUNT; i++) {
      const grp = makeDetailedBridgePylon(this.mats);
      grp.visible = false;
      this.group.add(grp);
      this.bridgePylons.push({ group: grp, phase: i });
    }
    for (let i = 0; i < TUNNEL_ARCH_COUNT; i++) {
      const grp = makeDetailedTunnelArch(this.mats);
      grp.visible = false;
      this.group.add(grp);
      this.tunnelArches.push({ group: grp, phase: i });
    }

    // 7. Detailed Foreground Parallax Trackside Structures
    for (let i = 0; i < CATENARY_COUNT; i++) {
      const p = makeDetailedCatenaryPylon(this.mats);
      this.group.add(p);
      this.catenaryPylons.push(p);
    }
    for (let i = 0; i < GANTRY_COUNT; i++) {
      const g = makeDetailedSignalGantry(this.mats);
      this.group.add(g);
      this.signalGantries.push(g);
    }
    this.retainingWalls = new THREE.InstancedMesh(
      new THREE.BoxGeometry(11.6, 5.0, 2.0),
      this.mats.concrete,
      RETAINING_WALL_COUNT
    );
    this.retainingWalls.frustumCulled = false;
    this.retainingWalls.receiveShadow = true;
    this.group.add(this.retainingWalls);

    // 8. Volumetric Locomotive Headlight Cones slicing through snowstorm & tunnels
    this.headlightMat = new THREE.MeshBasicMaterial({
      color: 0xffe2ae,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const beamGeo = new THREE.ConeGeometry(4.8, 46, 18, 1, true);
    beamGeo.translate(0, -23, 0);
    beamGeo.rotateZ(Math.PI / 2);
    this.headlightBeamLeft = new THREE.Mesh(beamGeo, this.headlightMat);
    this.headlightBeamRight = new THREE.Mesh(beamGeo, this.headlightMat);
    this.headlightBeamLeft.position.set(0, 3.6, -1.35);
    this.headlightBeamRight.position.set(0, 3.6, 1.35);
    this.headlightGroup.add(this.headlightBeamLeft, this.headlightBeamRight);
    this.group.add(this.headlightGroup);

    // 9. Multi-layer continent chunks, detailed frozen ruins & monumental landmarks
    this.buildChunks();
    this.buildMidRuins();
    this.buildLandmarks();

    // 10. 4-Layer Relentless Blizzard & Snowplow Spray System (with soft crystal sprites!)
    this.farSnowPos = new Float32Array(FAR_SNOW_COUNT * 3);
    this.farSnowSeeds = new Float32Array(FAR_SNOW_COUNT * 3);
    for (let i = 0; i < FAR_SNOW_COUNT; i++) {
      this.farSnowSeeds[i * 3] = seeded(i * 11 + 1);
      this.farSnowSeeds[i * 3 + 1] = seeded(i * 11 + 2);
      this.farSnowSeeds[i * 3 + 2] = seeded(i * 11 + 3);
      this.farSnowPos[i * 3] = (this.farSnowSeeds[i * 3] - 0.5) * 180 + TRAIN_TOTAL_LEN * 0.5;
      this.farSnowPos[i * 3 + 1] = this.farSnowSeeds[i * 3 + 1] * 42 - 4;
      this.farSnowPos[i * 3 + 2] = (this.farSnowSeeds[i * 3 + 2] - 0.5) * 120;
    }
    const farSnowGeo = new THREE.BufferGeometry();
    farSnowGeo.setAttribute("position", new THREE.BufferAttribute(this.farSnowPos, 3));
    this.farSnowMat = new THREE.PointsMaterial({
      color: 0xeaf4ff,
      map: this.textures.snowflakeTex,
      size: 0.42,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.farSnow = new THREE.Points(farSnowGeo, this.farSnowMat);
    this.farSnow.frustumCulled = false;
    this.group.add(this.farSnow);

    this.streakPos = new Float32Array(STREAK_COUNT * 2 * 3);
    this.streakSeeds = new Float32Array(STREAK_COUNT * 3);
    for (let i = 0; i < STREAK_COUNT; i++) {
      this.streakSeeds[i * 3] = seeded(i * 13 + 7);
      this.streakSeeds[i * 3 + 1] = seeded(i * 13 + 11);
      this.streakSeeds[i * 3 + 2] = seeded(i * 13 + 17);
      const sx = (this.streakSeeds[i * 3] - 0.5) * 160 + TRAIN_TOTAL_LEN * 0.5;
      const sy = this.streakSeeds[i * 3 + 1] * 30 - 1;
      const sz = (this.streakSeeds[i * 3 + 2] - 0.5) * 90;
      const o = i * 6;
      this.streakPos[o] = sx;
      this.streakPos[o + 1] = sy;
      this.streakPos[o + 2] = sz;
      this.streakPos[o + 3] = sx - 2.4;
      this.streakPos[o + 4] = sy - 0.18;
      this.streakPos[o + 5] = sz;
    }
    const streakGeo = new THREE.BufferGeometry();
    streakGeo.setAttribute("position", new THREE.BufferAttribute(this.streakPos, 3));
    this.snowStreakMat = new THREE.LineBasicMaterial({
      color: 0xeaf4fc,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.snowStreaks = new THREE.LineSegments(streakGeo, this.snowStreakMat);
    this.snowStreaks.frustumCulled = false;
    this.group.add(this.snowStreaks);

    this.spindriftSeeds = new Float32Array(SPINDRIFT_BILLBOARD_COUNT * 3);
    const spinGeo = new THREE.PlaneGeometry(16, 6.2);
    for (let i = 0; i < SPINDRIFT_BILLBOARD_COUNT; i++) {
      this.spindriftSeeds[i * 3] = seeded(i * 23 + 1);
      this.spindriftSeeds[i * 3 + 1] = seeded(i * 23 + 2);
      this.spindriftSeeds[i * 3 + 2] = seeded(i * 23 + 3);
      const mat = new THREE.MeshBasicMaterial({
        map: this.textures.spindriftTex,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(spinGeo, mat);
      m.position.set(
        (this.spindriftSeeds[i * 3] - 0.5) * 180 + TRAIN_TOTAL_LEN * 0.5,
        this.spindriftSeeds[i * 3 + 1] * 22 + 0.5,
        (i % 2 === 0 ? 1 : -1) * (6.2 + this.spindriftSeeds[i * 3 + 2] * 38)
      );
      this.group.add(m);
      this.spindriftBillboards.push(m);
    }

    this.bogieSnowPos = new Float32Array(BOGIE_SNOW_COUNT * 3);
    this.bogieSnowSeeds = new Float32Array(BOGIE_SNOW_COUNT * 3);
    for (let i = 0; i < BOGIE_SNOW_COUNT; i++) {
      this.bogieSnowSeeds[i * 3] = seeded(i * 29 + 3);
      this.bogieSnowSeeds[i * 3 + 1] = seeded(i * 29 + 5);
      this.bogieSnowSeeds[i * 3 + 2] = seeded(i * 29 + 7);
    }
    const bogieGeo = new THREE.BufferGeometry();
    bogieGeo.setAttribute("position", new THREE.BufferAttribute(this.bogieSnowPos, 3));
    this.bogieSnowMat = new THREE.PointsMaterial({
      color: 0xeaf4fc,
      map: this.textures.spindriftTex,
      size: 1.45,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.bogieSnow = new THREE.Points(bogieGeo, this.bogieSnowMat);
    this.bogieSnow.frustumCulled = false;
    this.group.add(this.bogieSnow);

    // 11. Cause-specific outside & window-visible turbulence VFX pool
    this.turbBoulderMat = new THREE.MeshStandardMaterial({
      color: 0xc2d5e6,
      roughness: 0.86,
      metalness: 0.12,
      flatShading: true,
    });
    const boulderGeo = new THREE.DodecahedronGeometry(0.56, 0);
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(boulderGeo, this.turbBoulderMat);
      m.frustumCulled = false;
      this.turbGroup.add(m);
      this.turbBoulders.push({
        mesh: m,
        phase: seeded(i * 19 + 1),
        ratio: seeded(i * 19 + 5),
        side: i % 2 === 0 ? 1 : -1,
        size: 0.48 + seeded(i * 19 + 9) * 1.15,
        speed: 0.65 + seeded(i * 19 + 13) * 0.85,
        spin: new THREE.Vector3(
          1.2 + seeded(i * 19 + 2) * 2.8,
          1.0 + seeded(i * 19 + 4) * 2.4,
          0.9 + seeded(i * 19 + 7) * 2.2
        ),
      });
    }
    this.turbPlumeMat = new THREE.MeshBasicMaterial({
      map: this.textures.spindriftTex,
      color: 0xdce8f4,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const plumeGeo = new THREE.PlaneGeometry(11.5, 5.4);
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(plumeGeo, this.turbPlumeMat);
      m.frustumCulled = false;
      this.turbGroup.add(m);
      this.turbPlumes.push({
        mesh: m,
        phase: seeded(i * 41 + 2),
        ratio: seeded(i * 41 + 6),
        side: i % 2 === 0 ? 1 : -1,
        speed: 0.55 + seeded(i * 41 + 11) * 0.72,
        baseScale: 0.78 + seeded(i * 41 + 17) * 0.95,
      });
    }
    this.turbGroup.visible = false;
    this.group.add(this.turbGroup);
  }

  private buildChunks(): void {
    for (let i = 0; i < CHUNK_COUNT; i++) {
      const group = new THREE.Group();
      const baseX = i * CHUNK_SPACING - 80;
      const biomeGroups = {} as Record<BiomeId, THREE.Group>;
      for (const id of CONTINENT_ORDER) {
        const bg = new THREE.Group();
        const mod = CONTINENTS[id];
        for (const side of [-1, 1] as const) {
          bg.add(mod.buildSceneryChunk(i, side));
        }
        bg.visible = false;
        group.add(bg);
        biomeGroups[id] = bg;
      }
      this.group.add(group);
      this.chunks.push({ group, baseX, biomeGroups });
    }
  }

  private buildMidRuins(): void {
    for (let i = 0; i < MID_SLOT_COUNT; i++) {
      const assetId = APOC_MID_ASSETS[i % APOC_MID_ASSETS.length];
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const distZ = 34 + seeded(i * 19 + 3) * 68;
      const scale =
        assetId === "apoc_ruined_skyscraper"
          ? 0.95 + seeded(i * 7) * 0.65
          : assetId === "apoc_volcanic_crag"
          ? 1.05 + seeded(i * 11) * 0.72
          : 0.95 + seeded(i * 13) * 0.45;
      const rotY = seeded(i * 23) * Math.PI * 2;
      const group = new THREE.Group();
      const mesh = makeDetailedFrozenRuin(assetId, this.mats);
      mesh.scale.setScalar(scale);
      mesh.rotation.y = rotY;
      group.add(mesh);

      // Blowing spindrift veil skimming across the buried base of each ruin
      const spindriftMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(42, 14),
        new THREE.MeshBasicMaterial({
          map: this.textures.spindriftTex,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      spindriftMesh.position.set(0, 6.2, 0);
      group.add(spindriftMesh);
      this.group.add(group);
      this.midRuins.push({
        group,
        baseX: (i / MID_SLOT_COUNT) * MID_SPAN_X - 100,
        side,
        distZ,
        assetId,
        scale,
        rotY,
        spindriftMesh,
      });
    }
  }

  private buildLandmarks(): void {
    for (const id of CONTINENT_ORDER) {
      const mod = CONTINENTS[id];
      const cfg = mod.config;
      const wrapper = new THREE.Group();
      const mesh = mod.buildLandmark();
      mesh.scale.setScalar(cfg.landmarkScale);
      const box = new THREE.Box3().setFromObject(mesh);
      mesh.position.y = Number.isFinite(box.min.y) ? -box.min.y : 0;

      const promontory = makeLandmarkPromontory(id, this.mats);
      wrapper.add(promontory, mesh);
      wrapper.visible = false;
      this.group.add(wrapper);
      this.landmarks.set(id, wrapper);
    }
  }

  private terrainHeightAt(s: TrackSample, side: -1 | 1, absZ: number): number {
    const wBridge = Math.max(s.bridgeW, s.trestleW);
    const tZ = Math.min(1, Math.max(0, (absZ - 5.4) / 180));
    // Multi-octave ridged alpine/glacier noise for sculpted geological realism
    const r1 = Math.sin(s.worldS * 0.036 + side * 1.4 + absZ * 0.042);
    const r2 = Math.cos(s.worldS * 0.082 - absZ * 0.068);
    const r3 = Math.sin(s.worldS * 0.016 + side * 2.1);
    const crag = (1 - Math.abs(Math.sin(s.worldS * 0.055 + absZ * 0.05 + side))) * 5.8;
    const ridgeNoise = r1 * 8.6 + r2 * 4.5 + r3 * 12.2 + crag;

    const chasmH = -58 + ridgeNoise * 0.55 * tZ;
    const sideMatch = s.cliffSide * side;
    const cliffFactor = Math.max(0, sideMatch);
    const valleyFactor = Math.max(0, -sideMatch);
    const cliffH =
      Math.pow(tZ, 0.7) *
      s.cliffHeight *
      (0.68 + 0.52 * (0.5 + 0.5 * Math.sin(s.worldS * 0.029)));
    const valleyH = -Math.pow(tZ, 0.65) * s.valleyDepth;
    const normalH =
      -1.05 +
      cliffFactor * cliffH +
      valleyFactor * valleyH +
      Math.pow(tZ, 0.85) * ridgeNoise * 1.38 +
      (Math.abs(sideMatch) < 0.2 ? Math.pow(tZ, 1.2) * 18.0 : 0);
    const edgeDrop = Math.min(1, Math.max(0, (absZ - 5.0) / 18.0));
    return THREE.MathUtils.lerp(normalH, chasmH, wBridge * Math.pow(edgeDrop, 0.55));
  }

  private updateRibbons(track: TrackSpline): void {
    const ballPos = (this.ballastMesh.geometry.getAttribute("position") as THREE.BufferAttribute)
      .array as Float32Array;
    const ballUv = (this.ballastMesh.geometry.getAttribute("uv") as THREE.BufferAttribute)
      .array as Float32Array;
    const rlPos = (this.railLeftMesh.geometry.getAttribute("position") as THREE.BufferAttribute)
      .array as Float32Array;
    const rrPos = (this.railRightMesh.geometry.getAttribute("position") as THREE.BufferAttribute)
      .array as Float32Array;
    const glPos = (this.girderLeftMesh.geometry.getAttribute("position") as THREE.BufferAttribute)
      .array as Float32Array;
    const grPos = (this.girderRightMesh.geometry.getAttribute("position") as THREE.BufferAttribute)
      .array as Float32Array;
    const cwPos = (this.catenaryWireMesh.geometry.getAttribute("position") as THREE.BufferAttribute)
      .array as Float32Array;

    const writeBoxRing = (
      arr: Float32Array,
      idx: number,
      s: TrackSample,
      zCenter: number,
      halfW: number,
      yTop: number,
      yBot: number
    ) => {
      const o = idx * 12;
      const zl = zCenter - halfW;
      const zr = zCenter + halfW;
      arr[o + 0] = s.pos.x + s.right.x * zl + s.up.x * yTop;
      arr[o + 1] = s.pos.y + s.right.y * zl + s.up.y * yTop;
      arr[o + 2] = s.pos.z + s.right.z * zl + s.up.z * yTop;
      arr[o + 3] = s.pos.x + s.right.x * zr + s.up.x * yTop;
      arr[o + 4] = s.pos.y + s.right.y * zr + s.up.y * yTop;
      arr[o + 5] = s.pos.z + s.right.z * zr + s.up.z * yTop;
      arr[o + 6] = s.pos.x + s.right.x * zr + s.up.x * yBot;
      arr[o + 7] = s.pos.y + s.right.y * zr + s.up.y * yBot;
      arr[o + 8] = s.pos.z + s.right.z * zr + s.up.z * yBot;
      arr[o + 9] = s.pos.x + s.right.x * zl + s.up.x * yBot;
      arr[o + 10] = s.pos.y + s.right.y * zl + s.up.y * yBot;
      arr[o + 11] = s.pos.z + s.right.z * zl + s.up.z * yBot;
    };

    for (let i = 0; i <= RIBBON_SEGS; i++) {
      const u = RIBBON_U_MIN + ((RIBBON_U_MAX - RIBBON_U_MIN) * i) / RIBBON_SEGS;
      const s = track.sample(u, this.tmpSample);
      const wBridge = Math.max(s.bridgeW, s.trestleW);
      const bHalfW = THREE.MathUtils.lerp(4.7, 3.85, wBridge);
      const bY = -0.92;
      const bo = i * 6;
      ballPos[bo + 0] = s.pos.x - s.right.x * bHalfW + s.up.x * bY;
      ballPos[bo + 1] = s.pos.y - s.right.y * bHalfW + s.up.y * bY;
      ballPos[bo + 2] = s.pos.z - s.right.z * bHalfW + s.up.z * bY;
      ballPos[bo + 3] = s.pos.x + s.right.x * bHalfW + s.up.x * bY;
      ballPos[bo + 4] = s.pos.y + s.right.y * bHalfW + s.up.y * bY;
      ballPos[bo + 5] = s.pos.z + s.right.z * bHalfW + s.up.z * bY;
      // World-locked scrolling ballast UV
      const uvU = s.worldS * 0.14;
      ballUv[i * 4 + 0] = uvU;
      ballUv[i * 4 + 1] = 0;
      ballUv[i * 4 + 2] = uvU;
      ballUv[i * 4 + 3] = 1;

      writeBoxRing(rlPos, i, s, -1.62, 0.14, -0.66, -0.88);
      writeBoxRing(rrPos, i, s, 1.62, 0.14, -0.66, -0.88);
      const gTop = THREE.MathUtils.lerp(-0.98, -0.1, wBridge);
      const gBot = THREE.MathUtils.lerp(-1.35, -2.35, wBridge);
      writeBoxRing(glPos, i, s, -4.34, 0.46, gTop, gBot);
      writeBoxRing(grPos, i, s, 4.34, 0.46, gTop, gBot);

      // Sleek overhead catenary power contact wire
      const wireSag = Math.sin(s.worldS * 0.349) * 0.16;
      writeBoxRing(cwPos, i, s, 0, 0.045, 10.65 - wireSag, 10.55 - wireSag);
    }

    (this.ballastMesh.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.ballastMesh.geometry.getAttribute("uv") as THREE.BufferAttribute).needsUpdate = true;
    (this.railLeftMesh.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.railRightMesh.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.girderLeftMesh.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.girderRightMesh.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.catenaryWireMesh.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    this.ballastMesh.geometry.computeVertexNormals();
    this.railLeftMesh.geometry.computeVertexNormals();
    this.railRightMesh.geometry.computeVertexNormals();
    this.girderLeftMesh.geometry.computeVertexNormals();
    this.girderRightMesh.geometry.computeVertexNormals();

    // Sleepers
    const sleeperStep = 1.92;
    const sleeperOff = ((track.scrollS % sleeperStep) + sleeperStep) % sleeperStep;
    for (let i = 0; i < this.sleeperCount; i++) {
      const u = -185 + i * sleeperStep - sleeperOff;
      const s = track.sample(u, this.tmpSample);
      this.tmpPos.copy(s.pos).addScaledVector(s.up, -0.86);
      this.tmpMat.compose(this.tmpPos, s.quat, this.tmpScale.set(1, 1, 1));
      this.sleepers.setMatrixAt(i, this.tmpMat);
    }
    this.sleepers.instanceMatrix.needsUpdate = true;

    // Bridge/trestle piers
    const pierStep = 24;
    const pierOff = ((track.scrollS % pierStep) + pierStep) % pierStep;
    for (let i = 0; i < this.pierCount; i++) {
      const u = -190 + i * pierStep - pierOff;
      if (u > 320) {
        this.tmpMat.makeScale(0, 0, 0);
        this.piers.setMatrixAt(i, this.tmpMat);
        continue;
      }
      const s = track.sample(u, this.tmpSample);
      if (Math.max(s.bridgeW, s.trestleW) > 0.22) {
        this.tmpPos.set(s.pos.x, s.pos.y - 34.5, s.pos.z);
        this.tmpYawQuat.setFromAxisAngle(this.upAxis, -s.yaw);
        this.tmpMat.compose(this.tmpPos, this.tmpYawQuat, this.tmpScale.set(1, 1, 1));
      } else {
        this.tmpMat.makeScale(0, 0, 0);
      }
      this.piers.setMatrixAt(i, this.tmpMat);
    }
    this.piers.instanceMatrix.needsUpdate = true;

    // Suspension bridge pylons
    const pylonStep = 78;
    const pylonOff = ((track.scrollS % pylonStep) + pylonStep) % pylonStep;
    for (let i = 0; i < this.bridgePylons.length; i++) {
      const slot = this.bridgePylons[i];
      const u = -120 + i * pylonStep - pylonOff;
      const s = track.sample(u, this.tmpSample);
      if (s.bridgeW > 0.3 && u > -180 && u < 315) {
        slot.group.visible = true;
        slot.group.position.set(s.pos.x, s.pos.y - 1.0, s.pos.z);
        slot.group.rotation.set(0, -s.yaw, 0);
      } else {
        slot.group.visible = false;
      }
    }

    // Avalanche-shed / rock tunnel gallery
    const archStep = 14;
    const archOff = ((track.scrollS % archStep) + archStep) % archStep;
    for (let i = 0; i < this.tunnelArches.length; i++) {
      const slot = this.tunnelArches[i];
      const u = -110 + i * archStep - archOff;
      const s = track.sample(u, this.tmpSample);
      if (s.tunnelW > 0.22 && u > -170 && u < 305) {
        slot.group.visible = true;
        slot.group.position.copy(s.pos).addScaledVector(s.up, -0.8);
        slot.group.quaternion.copy(s.quat);
      } else {
        slot.group.visible = false;
      }
    }

    // Catenary pylons
    const catStep = 18;
    const catOff = ((track.scrollS % catStep) + catStep) % catStep;
    for (let i = 0; i < this.catenaryPylons.length; i++) {
      const p = this.catenaryPylons[i];
      const u = -190 + i * catStep - catOff;
      const s = track.sample(u, this.tmpSample);
      if (s.tunnelW > 0.3 || u > 315) {
        p.visible = false;
        continue;
      }
      p.visible = true;
      const side = i % 2 === 0 ? 1 : -1;
      p.position.copy(s.pos).addScaledVector(s.right, side * 5.9);
      p.rotation.set(0, -s.yaw + (side === -1 ? Math.PI : 0), 0);
    }

    // Overhead signal gantries
    const ganStep = 84;
    const ganOff = ((track.scrollS % ganStep) + ganStep) % ganStep;
    for (let i = 0; i < this.signalGantries.length; i++) {
      const g = this.signalGantries[i];
      const u = -160 + i * ganStep - ganOff;
      const s = track.sample(u, this.tmpSample);
      if (s.tunnelW > 0.25 || s.bridgeW > 0.4 || u > 310) {
        g.visible = false;
        continue;
      }
      g.visible = true;
      g.position.copy(s.pos);
      g.quaternion.copy(s.quat);
    }

    // Retaining walls on mountain ledges
    const wallStep = 15;
    const wallOff = ((track.scrollS % wallStep) + wallStep) % wallStep;
    for (let i = 0; i < RETAINING_WALL_COUNT; i++) {
      const u = -180 + i * wallStep - wallOff;
      const s = track.sample(u, this.tmpSample);
      if (Math.max(s.bridgeW, s.trestleW) > 0.32 || u > 310) {
        this.tmpMat.makeScale(0, 0, 0);
      } else {
        const side = s.cliffSide < -0.15 ? -1 : i % 2 === 0 ? -1 : 1;
        this.tmpPos.copy(s.pos).addScaledVector(s.right, side * 6.5).addScaledVector(s.up, 1.3);
        this.tmpYawQuat.setFromAxisAngle(this.upAxis, -s.yaw);
        this.tmpMat.compose(this.tmpPos, this.tmpYawQuat, this.tmpScale.set(1, 1, 1));
      }
      this.retainingWalls.setMatrixAt(i, this.tmpMat);
    }
    this.retainingWalls.instanceMatrix.needsUpdate = true;
  }

  private updateTerrainSide(mesh: THREE.Mesh, track: TrackSpline, side: -1 | 1): void {
    const pos = (mesh.geometry.getAttribute("position") as THREE.BufferAttribute).array as Float32Array;
    const col = (mesh.geometry.getAttribute("color") as THREE.BufferAttribute).array as Float32Array;
    const uv = (mesh.geometry.getAttribute("uv") as THREE.BufferAttribute).array as Float32Array;
    const rows = TERRAIN_SEGS_Z;

    for (let i = 0; i <= TERRAIN_SEGS_U; i++) {
      const u = RIBBON_U_MIN + ((RIBBON_U_MAX - RIBBON_U_MIN) * i) / TERRAIN_SEGS_U;
      const s = track.sample(u, this.tmpSample);
      const horizLen = Math.hypot(s.tangent.x, s.tangent.z) || 1;
      const rx = -s.tangent.z / horizLen;
      const rz = s.tangent.x / horizLen;
      let prevH = -1.0;

      for (let j = 0; j < rows; j++) {
        const tZ = j / (rows - 1);
        const absZ = 5.4 + Math.pow(tZ, 1.48) * 195;
        const h = this.terrainHeightAt(s, side, absZ);
        const idx = (i * rows + j) * 3;
        const uvIdx = (i * rows + j) * 2;
        pos[idx + 0] = s.pos.x + rx * side * absZ;
        pos[idx + 1] = s.pos.y + h;
        pos[idx + 2] = s.pos.z + rz * side * absZ;

        // World-space anchored scrolling UVs (prevents texture sliding at speed!)
        uv[uvIdx + 0] = s.worldS * 0.032;
        uv[uvIdx + 1] = absZ * 0.036;

        // Slope- & elevation-aware continent vertex shading
        const slope = j > 0 ? Math.abs(h - prevH) : 0;
        prevH = h;
        const iceBand = h < -14 ? Math.min(1, (-h - 14) / 34) : 0;
        const rockExpose = Math.min(1, Math.max(0, (slope - 2.1) / 5.5));
        const snowCrest = Math.max(0, Math.min(1, (h + 4) / 28));

        this.tmpColor.copy(this.groundBaseColor).lerp(this.tmpColorSnow, snowCrest * 0.58);
        if (rockExpose > 0.04) {
          this.tmpColor.lerp(this.groundDeepColor, rockExpose * 0.72);
        } else if (h > 6 && Math.sin(s.worldS * 0.11 + absZ * 0.08) > 0.32) {
          this.tmpColor.lerp(this.groundMidColor, 0.52);
        }
        if (iceBand > 0) {
          this.tmpColor.lerp(this.tmpColorIce, iceBand * 0.74);
        }
        col[idx + 0] = this.tmpColor.r;
        col[idx + 1] = this.tmpColor.g;
        col[idx + 2] = this.tmpColor.b;
      }
    }

    (mesh.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (mesh.geometry.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
    (mesh.geometry.getAttribute("uv") as THREE.BufferAttribute).needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  }

  private applyMoodAndWeatherPalette(
    mood: LightingMood,
    weather: string,
    auroraBase: number,
    auroraBoost: boolean
  ): { auroraStrength: number; cloudCover: number; starStrength: number } {
    // Base sun direction & color per lighting mood
    let sunX = 0.54;
    let sunY = 0.24;
    let sunZ = -0.8;
    let cloudCover = 0.64;
    let starStrength = 0.42;

    if (mood === "alpenglow") {
      sunX = 0.62;
      sunY = 0.14;
      sunZ = -0.77;
      this.tmpTopC.lerp(this.tmpBlendC.setHex(0x162238), 0.45);
      this.tmpMidC.lerp(this.tmpBlendC.setHex(0x523f58), 0.52);
      this.tmpHorC.lerp(this.tmpBlendC.setHex(0xd88c66), 0.68);
      this.tmpHazeC.lerp(this.tmpBlendC.setHex(0x886b72), 0.46);
      this.tmpSunC.setHex(0xffb472);
      this.lightingState.keyColor.setHex(0xffc994);
      this.lightingState.keyIntensity = 1.95;
      this.lightingState.hemiSky.setHex(0xa892b4);
      this.lightingState.hemiGround.setHex(0x3a2e38);
      this.lightingState.hemiIntensity = 0.96;
      this.lightingState.rimColor.setHex(0x7ca6d8);
      this.lightingState.rimIntensity = 0.68;
      cloudCover = 0.52;
      starStrength = 0.24;
    } else if (mood === "arctic_night") {
      sunX = 0.42;
      sunY = 0.34;
      sunZ = -0.84;
      this.tmpTopC.lerp(this.tmpBlendC.setHex(0x040914), 0.78);
      this.tmpMidC.lerp(this.tmpBlendC.setHex(0x0b1c2e), 0.74);
      this.tmpHorC.lerp(this.tmpBlendC.setHex(0x1e3c52), 0.72);
      this.tmpHazeC.lerp(this.tmpBlendC.setHex(0x14283a), 0.72);
      this.tmpSunC.setHex(0xc8e4ff);
      this.lightingState.keyColor.setHex(0x98c4ee);
      this.lightingState.keyIntensity = 1.05;
      this.lightingState.hemiSky.setHex(0x366088);
      this.lightingState.hemiGround.setHex(0x121c28);
      this.lightingState.hemiIntensity = 0.72;
      this.lightingState.rimColor.setHex(0x5ce0c4);
      this.lightingState.rimIntensity = 0.78;
      cloudCover = 0.42;
      starStrength = 0.95;
    } else if (mood === "storm_overcast") {
      sunX = 0.48;
      sunY = 0.32;
      sunZ = -0.81;
      this.tmpTopC.lerp(this.tmpBlendC.setHex(0x141d26), 0.55);
      this.tmpMidC.lerp(this.tmpBlendC.setHex(0x2c3b48), 0.55);
      this.tmpHorC.lerp(this.tmpBlendC.setHex(0x64788a), 0.58);
      this.tmpHazeC.lerp(this.tmpBlendC.setHex(0x56697a), 0.58);
      this.tmpSunC.setHex(0xc6d8ea);
      this.lightingState.keyColor.setHex(0xd4e6f6);
      this.lightingState.keyIntensity = 1.25;
      this.lightingState.hemiSky.setHex(0x88a2ba);
      this.lightingState.hemiGround.setHex(0x263442);
      this.lightingState.hemiIntensity = 0.92;
      this.lightingState.rimColor.setHex(0xa8c4dc);
      this.lightingState.rimIntensity = 0.48;
      cloudCover = 0.9;
      starStrength = 0.08;
    } else {
      // Polar Twilight (balanced cinematic default with warm/cool contrast)
      this.tmpSunC.setHex(0xffe2be);
      this.lightingState.keyColor.setHex(0xffebd2);
      this.lightingState.keyIntensity = 1.68;
      this.lightingState.hemiSky.setHex(0x8db2d6);
      this.lightingState.hemiGround.setHex(0x283848);
      this.lightingState.hemiIntensity = 0.94;
      this.lightingState.rimColor.setHex(0x82b4e2);
      this.lightingState.rimIntensity = 0.62;
      cloudCover = 0.62;
      starStrength = 0.46;
    }

    // Weather modulation layered cleanly over lighting mood
    if (weather === "whiteout") {
      this.tmpHazeC.lerp(this.tmpBlendC.setHex(0xa4b8ca), 0.68);
      this.tmpHorC.lerp(this.tmpBlendC.setHex(0xb8cadb), 0.62);
      cloudCover = Math.min(1, cloudCover + 0.3);
      starStrength *= 0.15;
    } else if (weather === "coldsnap") {
      this.tmpHazeC.lerp(this.tmpBlendC.setHex(0x3a5a78), 0.44);
      this.lightingState.rimColor.lerp(this.tmpBlendC.setHex(0x74c6ff), 0.45);
    } else if (weather === "duststorm") {
      this.tmpHazeC.lerp(this.tmpBlendC.setHex(0x7d6e60), 0.56);
      this.tmpHorC.lerp(this.tmpBlendC.setHex(0xa48e78), 0.52);
      this.lightingState.keyColor.lerp(this.tmpBlendC.setHex(0xffcf94), 0.55);
      cloudCover = Math.min(1, cloudCover + 0.2);
    } else if (weather === "icestorm") {
      this.tmpHazeC.lerp(this.tmpBlendC.setHex(0x4b6884), 0.56);
      this.tmpHorC.lerp(this.tmpBlendC.setHex(0x7694b0), 0.52);
      cloudCover = Math.min(1, cloudCover + 0.25);
    } else if (weather === "aurora_storm") {
      this.tmpMidC.lerp(this.tmpBlendC.setHex(0x124e58), 0.54);
      this.tmpHorC.lerp(this.tmpBlendC.setHex(0x329892), 0.38);
      this.lightingState.rimColor.setHex(0x52eab8);
      this.lightingState.rimIntensity = 0.85;
      starStrength = Math.max(starStrength, 0.72);
    }

    this.lightingState.sunDir.set(sunX, sunY, sunZ).normalize();
    const auroraStrength = Math.min(
      1.0,
      Math.max(
        auroraBase,
        weather === "aurora_storm" ? 1.0 : weather === "clear" ? 0.32 : 0.08,
        mood === "arctic_night" ? 0.88 : 0,
        auroraBoost ? 0.92 : 0
      )
    );

    return { auroraStrength, cloudCover, starStrength };
  }

  update(
    s: SceneSnapshot,
    dt: number,
    t: number,
    camPos: THREE.Vector3,
    cameraMode: CameraMode = "follow",
    track: TrackSpline,
    graphics: WorldGraphicsSettings
  ): void {
    const running = s.started && !s.paused && !s.over;
    const b = syncBiome3D(s.distance, running);

    setRgbColor(this.tmpTopC, b.top);
    setRgbColor(this.tmpMidC, b.mid);
    setRgbColor(this.tmpHorC, b.horizon);
    setRgbColor(this.tmpHazeC, b.haze);
    setRgbColor(this.groundBaseColor, b.ground[0]);
    setRgbColor(this.groundMidColor, b.ground[1]);
    setRgbColor(this.groundDeepColor, b.ground[2]);

    const { auroraStrength, cloudCover, starStrength } = this.applyMoodAndWeatherPalette(
      graphics.lightingMood,
      s.weather,
      b.auroraBase,
      graphics.auroraBoost
    );

    // Sync sky dome shader & celestial disc/halo with sun direction
    this.skyMat.uniforms.uTop.value.copy(this.tmpTopC);
    this.skyMat.uniforms.uMid.value.copy(this.tmpMidC);
    this.skyMat.uniforms.uHorizon.value.copy(this.tmpHorC);
    this.skyMat.uniforms.uSunColor.value.copy(this.tmpSunC);
    this.skyMat.uniforms.uSunDir.value.copy(this.lightingState.sunDir);
    this.skyMat.uniforms.uTime.value = t;
    this.skyMat.uniforms.uAurora.value = auroraStrength;
    this.skyMat.uniforms.uCloudCover.value = cloudCover;
    this.skyMat.uniforms.uStarStrength.value = starStrength;

    const sunDist = 470;
    this.celestialDisc.position.copy(this.lightingState.sunDir).multiplyScalar(sunDist);
    (this.celestialDisc.material as THREE.MeshBasicMaterial).color.copy(this.tmpSunC);
    this.celestialHalo.position.copy(this.celestialDisc.position);
    (this.celestialHalo.material as THREE.SpriteMaterial).color.copy(this.tmpSunC);
    (this.celestialHalo.material as THREE.SpriteMaterial).opacity =
      graphics.lightingMood === "storm_overcast" ? 0.34 : 0.76;
    (this.stars.material as THREE.PointsMaterial).opacity = starStrength * 0.72;

    // Tint distant 3D mountain range subtly toward continent & mood palette
    this.horizonMountainMat.color.copy(this.tmpHorC).lerp(this.tmpBlendC.setHex(0xffffff), 0.35);
    this.horizonSpireMat.color.copy(this.tmpMidC).lerp(this.tmpBlendC.setHex(0x283440), 0.55);

    // Atmospheric fog matched smoothly to horizon & tunnel interior
    const activeTunnelW = track.sample(TRAIN_TOTAL_LEN * 0.5, this.tmpSample).tunnelW;
    if (!(this.scene.background instanceof THREE.Color)) {
      this.scene.background = this.tmpHazeC.clone();
    } else {
      this.scene.background.copy(this.tmpHazeC);
    }
    this.fog.color.copy(this.tmpHazeC).lerp(this.tmpBlendC.setHex(0x0b121c), activeTunnelW * 0.68);
    const baseDensity =
      s.weather === "whiteout"
        ? 0.0155
        : s.weather === "icestorm"
        ? 0.0124
        : s.weather === "coldsnap"
        ? 0.0094
        : s.weather === "duststorm"
        ? 0.0112
        : 0.0074;
    const fogScale = cameraMode === "fulltrain" ? 0.54 : 0.88;
    const targetDensity = Math.min(
      cameraMode === "fulltrain" ? 0.0092 : 0.0185,
      baseDensity * fogScale + activeTunnelW * 0.0048
    );
    this.fog.density += (targetDensity - this.fog.density) * Math.min(1, dt * 2.4);

    // Rotate distant sky & 3D horizon mountain rings with curved track heading
    this.skyGroup.rotation.y = -track.worldHeadingRad;

    // Animated GLSL volumetric aurora curtains
    this.auroraGroup.visible = auroraStrength > 0.14;
    for (let i = 0; i < this.auroraMats.length; i++) {
      this.auroraMats[i].uniforms.uTime.value = t;
      this.auroraMats[i].uniforms.uStrength.value = auroraStrength;
    }

    // Update track infrastructure, sculpted terrain & scrolling abyss/valley mist
    this.updateRibbons(track);
    this.updateTerrainSide(this.terrainLeft, track, -1);
    this.updateTerrainSide(this.terrainRight, track, 1);

    const scrollM = s.distance * 48 + (s.started ? 0 : t * 4.2);
    this.textures.abyssAlbedo.offset.x = (scrollM * 0.0065) % 1;
    this.textures.abyssRoughness.offset.x = (scrollM * 0.0065) % 1;
    this.abyssMesh.position.set(TRAIN_TOTAL_LEN * 0.5, -62, 0);
    this.valleyMistMesh.position.set(
      TRAIN_TOTAL_LEN * 0.5 + Math.sin(t * 0.18) * 18,
      -24 + Math.sin(t * 0.35) * 1.8,
      Math.cos(t * 0.14) * 14
    );
    this.valleyMistMat.color.copy(this.tmpHorC);
    this.valleyMistMat.opacity =
      graphics.lightingMood === "arctic_night" ? 0.14 : 0.24;

    // Volumetric locomotive headlight beams following nose spline tangent
    const showBeams = graphics.volumetricBeams && s.headlightMode > 0;
    this.headlightGroup.visible = showBeams;
    if (showBeams) {
      const noseSample = track.sample(TRAIN_TOTAL_LEN + 1.4, this.tmpSample);
      this.headlightGroup.position.copy(noseSample.pos);
      this.headlightGroup.quaternion.copy(noseSample.quat);
      const beamScale = s.headlightMode === 2 ? 1.45 : 0.92;
      this.headlightBeamLeft.scale.set(beamScale, beamScale * 0.85, beamScale * 0.85);
      this.headlightBeamRight.scale.set(beamScale, beamScale * 0.85, beamScale * 0.85);
      const nightBoost = graphics.lightingMood === "arctic_night" ? 1.45 : 1.0;
      const tunnelBoost = 1 + activeTunnelW * 1.15;
      this.headlightMat.opacity = Math.min(
        0.32,
        (s.headlightMode === 2 ? 0.16 : 0.1) * nightBoost * tunnelBoost
      );
    }

    // Continent scenery chunks grounded cleanly along the curved track
    for (const ch of this.chunks) {
      let wx = (ch.baseX - scrollM) % SPAN_X;
      if (wx < -120) wx += SPAN_X;
      const u = Math.max(RIBBON_U_MIN + 5, Math.min(RIBBON_U_MAX - 5, wx));
      const ts = track.sample(u, this.tmpSample);
      const overChasm = Math.max(ts.bridgeW, ts.trestleW) > 0.35;
      ch.group.visible = !overChasm;
      if (!overChasm) {
        ch.group.position.copy(ts.pos);
        ch.group.rotation.set(0, -ts.yaw, 0);
        for (const id of CONTINENT_ORDER) {
          ch.biomeGroups[id].visible = b.weights[id] > 0.2;
        }
      }
    }

    // Detailed mid-ground frozen ruins seated into sculpted terrain
    for (const slot of this.midRuins) {
      let wx = (slot.baseX - scrollM) % MID_SPAN_X;
      if (wx < -140) wx += MID_SPAN_X;
      const u = Math.max(RIBBON_U_MIN + 8, Math.min(RIBBON_U_MAX - 8, wx));
      const ts = track.sample(u, this.tmpSample);
      const hLen = Math.hypot(ts.tangent.x, ts.tangent.z) || 1;
      const rx = -ts.tangent.z / hLen;
      const rz = ts.tangent.x / hLen;
      const groundY = ts.pos.y + this.terrainHeightAt(ts, slot.side, slot.distZ);
      slot.group.position.set(
        ts.pos.x + rx * slot.side * slot.distZ,
        groundY - 4.2,
        ts.pos.z + rz * slot.side * slot.distZ
      );
      if (slot.spindriftMesh) {
        slot.spindriftMesh.lookAt(camPos);
      }
    }

    // Monumental 7-continent landmarks seated on sculpted rocky promontories
    const landmarkU = Math.max(-60, Math.min(280, 235 - b.localProgress * 280));
    for (const id of CONTINENT_ORDER) {
      const lm = this.landmarks.get(id);
      if (!lm) continue;
      const isCurrent = id === b.id;
      lm.visible = isCurrent;
      if (isCurrent) {
        const ts = track.sample(landmarkU, this.tmpSample);
        const hLen = Math.hypot(ts.tangent.x, ts.tangent.z) || 1;
        const rx = -ts.tangent.z / hLen;
        const rz = ts.tangent.x / hLen;
        const dist = Math.abs(CONTINENTS[id].config.landmarkZ) + 24;
        const groundY = Math.max(-22, ts.pos.y + this.terrainHeightAt(ts, -1, dist));
        lm.position.set(ts.pos.x - rx * dist, groundY - 1.5, ts.pos.z - rz * dist);
        lm.rotation.set(0, -ts.yaw, 0);
      }
    }

    // 4-Layer Blizzard Physics + Snowplow Spray
    const turb = s.started ? Math.max(0, Math.min(1, s.turbulenceIntensity ?? 0)) : 0;
    const isSevereTurb = s.turbulenceSeverity === "severe";
    const turbCause = s.turbulenceCause;
    const isGustTurb = turbCause === "storm_gust" || turbCause === "bridge_resonance";
    const isAvalancheTurb = turbCause === "avalanche" || turbCause === "icefall";
    const isSeismicTurb = turbCause === "seismic";
    const isTrackTurb =
      turbCause === "broken_track" || turbCause === "rail_snap" || turbCause === "debris_strike";

    const snowScale = Math.max(0.25, Math.min(1.6, graphics.snowIntensity));
    const intensity =
      Math.min(
        1.35,
        (s.weather === "whiteout"
          ? 1.0
          : s.weather === "icestorm"
          ? 0.92
          : s.weather === "coldsnap"
          ? 0.68
          : s.weather === "clear"
          ? 0.32
          : 0.78) +
          turb * (isGustTurb ? 0.45 : 0.2)
      ) * snowScale;

    const windSpeed =
      28 +
      intensity * 32 +
      s.throttleCur * 28 +
      turb * (isGustTurb ? (isSevereTurb ? 74 : 42) : 22);
    const isWide = cameraMode === "fulltrain";
    const halfX = isWide ? 148 : 62;
    const halfZ = isWide ? 94 : 40;
    const maxY = isWide ? 44 : 24;
    const cx = isWide ? TRAIN_TOTAL_LEN * 0.5 : camPos.x;
    const cy = isWide ? 6 : camPos.y;
    const cz = isWide ? 0 : camPos.z;

    const activeCarSample = track.sample(simToWorldX(s.playerX), this.tmpSample);
    const acPosX = activeCarSample.pos.x;
    const acPosY = activeCarSample.pos.y;
    const acPosZ = activeCarSample.pos.z;
    const acTx = activeCarSample.tangent.x;
    const acTy = activeCarSample.tangent.y;
    const acTz = activeCarSample.tangent.z;
    const acRx = activeCarSample.right.x;
    const acRy = activeCarSample.right.y;
    const acRz = activeCarSample.right.z;
    const acUx = activeCarSample.up.x;
    const acUy = activeCarSample.up.y;
    const acUz = activeCarSample.up.z;

    // Layer 1: Soft crystalline snowflakes (tinted subtly in duststorm)
    this.farSnowMat.color.setHex(s.weather === "duststorm" ? 0xe0c8a8 : 0xeaf4ff);
    this.farSnowMat.opacity = Math.min(0.88, 0.28 + intensity * 0.42);
    for (let i = 0; i < FAR_SNOW_COUNT; i++) {
      const ix = i * 3;
      let sx = this.farSnowPos[ix] - windSpeed * 0.45 * dt;
      let sy = this.farSnowPos[ix + 1] - (3.2 + intensity * 3.8) * dt;
      let sz = this.farSnowPos[ix + 2];
      if (sx - cx < -halfX) sx += halfX * 2;
      else if (sx - cx > halfX) sx -= halfX * 2;
      if (sy - cy < -20) sy += maxY + 20;
      else if (sy - cy > maxY) sy -= maxY + 20;
      if (sz - cz < -halfZ) sz += halfZ * 2;
      else if (sz - cz > halfZ) sz -= halfZ * 2;

      const dx = sx - acPosX;
      const dy = sy - acPosY;
      const dz = sz - acPosZ;
      const locX = dx * acTx + dy * acTy + dz * acTz;
      const locY = dx * acUx + dy * acUy + dz * acUz;
      const locZ = dx * acRx + dy * acRy + dz * acRz;
      if (
        Math.abs(locX) < 30 &&
        locY > -0.6 &&
        locY < ROOF_Y + 1.5 &&
        Math.abs(locZ) < CAR_HALF_W + 1.4
      ) {
        const push = (locZ >= 0 ? 1 : -1) * (CAR_HALF_W + 2.2 - Math.abs(locZ));
        sx += acRx * push;
        sy += acRy * push;
        sz += acRz * push;
      }
      this.farSnowPos[ix] = sx;
      this.farSnowPos[ix + 1] = sy;
      this.farSnowPos[ix + 2] = sz;
    }
    this.farSnow.geometry.attributes.position.needsUpdate = true;

    // Layer 2: Fast horizontal wind-whipped snow streaks
    this.snowStreakMat.opacity = Math.min(0.62, 0.16 + intensity * 0.32);
    const streakLen = 1.6 + intensity * 2.2 + s.throttleCur * 1.4;
    for (let i = 0; i < STREAK_COUNT; i++) {
      const o = i * 6;
      let sx = this.streakPos[o] - windSpeed * 1.35 * dt;
      let sy = this.streakPos[o + 1] - (2.4 + intensity * 2.8) * dt;
      let sz = this.streakPos[o + 2];
      if (sx - cx < -halfX) sx += halfX * 2;
      else if (sx - cx > halfX) sx -= halfX * 2;
      if (sy - cy < -18) sy += maxY + 18;
      else if (sy - cy > maxY) sy -= maxY + 18;
      if (sz - cz < -halfZ) sz += halfZ * 2;
      else if (sz - cz > halfZ) sz -= halfZ * 2;

      const dx2 = sx - acPosX;
      const dy2 = sy - acPosY;
      const dz2 = sz - acPosZ;
      const locX2 = dx2 * acTx + dy2 * acTy + dz2 * acTz;
      const locY2 = dx2 * acUx + dy2 * acUy + dz2 * acUz;
      const locZ2 = dx2 * acRx + dy2 * acRy + dz2 * acRz;
      if (
        Math.abs(locX2) < 30 &&
        locY2 > -0.6 &&
        locY2 < ROOF_Y + 1.5 &&
        Math.abs(locZ2) < CAR_HALF_W + 1.4
      ) {
        const push = (locZ2 >= 0 ? 1 : -1) * (CAR_HALF_W + 2.2 - Math.abs(locZ2));
        sx += acRx * push;
        sy += acRy * push;
        sz += acRz * push;
      }
      this.streakPos[o] = sx;
      this.streakPos[o + 1] = sy;
      this.streakPos[o + 2] = sz;
      this.streakPos[o + 3] = sx - acTx * streakLen;
      this.streakPos[o + 4] = sy - acTy * streakLen - 0.14;
      this.streakPos[o + 5] = sz - acTz * streakLen;
    }
    this.snowStreaks.geometry.attributes.position.needsUpdate = true;

    // Layer 3: Multi-lobe spindrift mist sheets
    for (let i = 0; i < this.spindriftBillboards.length; i++) {
      const m = this.spindriftBillboards[i];
      m.position.x -= windSpeed * 1.15 * dt;
      if (m.position.x < -30) m.position.x += TRAIN_TOTAL_LEN + 90;
      const dx3 = m.position.x - acPosX;
      const dy3 = m.position.y - acPosY;
      const dz3 = m.position.z - acPosZ;
      const locX3 = dx3 * acTx + dy3 * acTy + dz3 * acTz;
      const locZ3 = dx3 * acRx + dy3 * acRy + dz3 * acRz;
      if (Math.abs(locX3) < 28 && Math.abs(locZ3) < CAR_HALF_W + 3.2) {
        const push = (locZ3 >= 0 ? 1 : -1) * (CAR_HALF_W + 4.0 - Math.abs(locZ3));
        m.position.x += acRx * push;
        m.position.y += acRy * push;
        m.position.z += acRz * push;
      }
      m.lookAt(camPos);
      (m.material as THREE.MeshBasicMaterial).opacity = Math.min(0.28, 0.07 + intensity * 0.14);
    }

    // Layer 4: Billowing undercarriage & snowplow spray plumes
    this.bogieSnowMat.opacity = Math.min(0.56, 0.2 + intensity * 0.26);
    for (let i = 0; i < BOGIE_SNOW_COUNT; i++) {
      const ph = (t * (1.2 + s.throttleCur * 1.4) + this.bogieSnowSeeds[i * 3] * 10) % 1;
      const isPlow = i < 90;
      const u = isPlow
        ? TRAIN_TOTAL_LEN + 2.5 - ph * 22
        : this.bogieSnowSeeds[i * 3 + 1] * (TRAIN_TOTAL_LEN + 18) - 4;
      const side = i % 2 === 0 ? 1 : -1;
      const ts = track.sample(u - (isPlow ? 0 : ph * 14), this.tmpSample);
      const offZ = side * (isPlow ? 2.4 + ph * 6.8 : 3.65 + ph * 2.9 + this.bogieSnowSeeds[i * 3 + 2] * 0.9);
      const offY = isPlow
        ? -0.25 + Math.sin(ph * Math.PI) * 4.4 + this.bogieSnowSeeds[i * 3 + 2] * 0.8
        : -0.45 + ph * 2.4 + Math.sin(t * 7 + i) * 0.25;
      const ix = i * 3;
      this.bogieSnowPos[ix] = ts.pos.x + ts.right.x * offZ + ts.up.x * offY;
      this.bogieSnowPos[ix + 1] = ts.pos.y + ts.right.y * offZ + ts.up.y * offY;
      this.bogieSnowPos[ix + 2] = ts.pos.z + ts.right.z * offZ + ts.up.z * offY;
    }
    this.bogieSnow.geometry.attributes.position.needsUpdate = true;

    // 5. Cause-specific outside & window-visible turbulence VFX
    const showTurbVfx = turb > 0.02 && turbCause !== null;
    this.turbGroup.visible = showTurbVfx;
    if (showTurbVfx) {
      const playerWorldX = simToWorldX(s.playerX);
      const focusWindow = !isWide;
      const spreadScale = isSevereTurb ? 1.25 : 0.85;
      if (isAvalancheTurb) {
        this.turbBoulderMat.color.setHex(turbCause === "icefall" ? 0x9ec8e6 : 0xd4e2ee);
        this.turbPlumeMat.color.setHex(0xe2edf6);
      } else if (isSeismicTurb) {
        this.turbBoulderMat.color.setHex(0x4b5866);
        this.turbPlumeMat.color.setHex(0x9fb0be);
      } else if (isTrackTurb) {
        this.turbBoulderMat.color.setHex(turbCause === "debris_strike" ? 0x5c6874 : 0x3b4652);
        this.turbPlumeMat.color.setHex(0xc2ced8);
      } else {
        this.turbBoulderMat.color.setHex(0xc0d4e6);
        this.turbPlumeMat.color.setHex(0xdce8f4);
      }

      const showBoulders = isAvalancheTurb || isSeismicTurb || isTrackTurb;
      for (let i = 0; i < this.turbBoulders.length; i++) {
        const bItem = this.turbBoulders[i];
        bItem.mesh.visible = showBoulders;
        if (!showBoulders) continue;
        const ph = (t * bItem.speed * (isSevereTurb ? 1.18 : 0.82) + bItem.phase) % 1;
        const uBase =
          focusWindow && i % 3 !== 0
            ? Math.max(2, Math.min(TRAIN_TOTAL_LEN - 2, playerWorldX + (bItem.ratio - 0.5) * 24))
            : 4 + bItem.ratio * (TRAIN_TOTAL_LEN - 8);
        let u = uBase;
        let offZ = bItem.side * (CAR_HALF_W + 1.05);
        let offY = 4.0;
        let sMult = 1.0;
        if (isAvalancheTurb) {
          u = uBase - ph * 11.0;
          offZ = bItem.side * (CAR_HALF_W + 1.0 + (1 - ph) * 1.6 + (i % 4) * 0.72);
          offY = 10.6 - ph * 11.8;
          sMult = turbCause === "icefall" ? 1.25 : 1.02;
        } else if (isSeismicTurb) {
          u = uBase - ph * 6.5;
          offZ = bItem.side * (CAR_HALF_W + 1.15 + ph * 2.6 + (i % 3) * 0.85);
          offY = -1.6 + Math.sin(ph * Math.PI) * (8.8 + (i % 3) * 1.4);
          sMult = 0.96;
        } else {
          u = uBase - ph * 14.0;
          offZ = bItem.side * (CAR_HALF_W + 0.95 + ph * 1.6 + (i % 3) * 0.55);
          offY = -0.3 + Math.sin(ph * Math.PI) * (5.8 + (i % 4) * 0.85);
          sMult = turbCause === "debris_strike" ? 0.96 : 0.72;
        }
        const ts = track.sample(u, this.tmpSample);
        bItem.mesh.position
          .copy(ts.pos)
          .addScaledVector(ts.right, offZ)
          .addScaledVector(ts.up, offY);
        bItem.mesh.rotation.set(t * bItem.spin.x, t * bItem.spin.y, t * bItem.spin.z);
        bItem.mesh.scale.setScalar(bItem.size * sMult * (0.45 + turb * 0.65) * spreadScale);
      }

      this.turbPlumeMat.opacity = Math.min(
        0.62,
        (isAvalancheTurb ? 0.48 : isGustTurb ? 0.44 : isSeismicTurb ? 0.42 : 0.28) *
          turb *
          (isSevereTurb ? 1.15 : 0.78)
      );
      for (let i = 0; i < this.turbPlumes.length; i++) {
        const pItem = this.turbPlumes[i];
        const ph = (t * pItem.speed * (isGustTurb ? 1.45 : isSevereTurb ? 1.1 : 0.78) + pItem.phase) % 1;
        const uBase =
          focusWindow && i % 4 !== 0
            ? Math.max(2, Math.min(TRAIN_TOTAL_LEN - 2, playerWorldX + (pItem.ratio - 0.5) * 38))
            : 2 + pItem.ratio * (TRAIN_TOTAL_LEN - 4);
        let u = uBase;
        let offZ = pItem.side * (CAR_HALF_W + 1.4);
        let offY = 3.5;
        if (isAvalancheTurb) {
          u = uBase - ph * 16;
          offZ = pItem.side * (CAR_HALF_W + 1.05 + (i % 3) * 1.45);
          offY = 10.6 - ph * 10.4;
        } else if (isSeismicTurb) {
          u = uBase - ph * 8;
          offZ = pItem.side * (CAR_HALF_W + 1.6 + ph * 3.2);
          offY = -2.2 + ph * 10.6;
        } else if (isGustTurb) {
          u = uBase - ph * 34;
          offZ = pItem.side * (CAR_HALF_W + 1.1 + (i % 3) * 1.55);
          offY = 1.6 + (i % 4) * 1.85 + Math.sin(t * 4.2 + i) * 0.75;
        } else {
          u = uBase - ph * 22;
          offZ = pItem.side * (CAR_HALF_W + 1.0 + ph * 2.2);
          offY = -0.3 + ph * 4.1;
        }
        const ts = track.sample(u, this.tmpSample);
        pItem.mesh.position
          .copy(ts.pos)
          .addScaledVector(ts.right, offZ)
          .addScaledVector(ts.up, offY);
        pItem.mesh.lookAt(camPos);
        pItem.mesh.scale.setScalar(
          pItem.baseScale * (0.75 + ph * 0.95) * (isSevereTurb ? 1.18 : 0.88)
        );
      }
    }
  }

  dispose(): void {
    this.textures.dispose();
    this.mats.dispose();
  }
}
