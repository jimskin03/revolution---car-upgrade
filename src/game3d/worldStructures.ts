import * as THREE from "three";
import type { BiomeId } from "../biomes";
import type { WorldTextureBundle } from "./worldTextures";

export type ApocAssetId =
  | "apoc_ruined_skyscraper"
  | "apoc_broken_overpass"
  | "apoc_volcanic_crag"
  | "apoc_wrecked_ship"
  | "crane"
  | "tower";

export interface StructureMaterials {
  concrete: THREE.MeshStandardMaterial;
  concreteDark: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  steelDark: THREE.MeshStandardMaterial;
  snow: THREE.MeshStandardMaterial;
  ice: THREE.MeshPhysicalMaterial;
  ruinFacade: THREE.MeshStandardMaterial;
  shipHull: THREE.MeshStandardMaterial;
  tunnelConcrete: THREE.MeshStandardMaterial;
  beaconAmber: THREE.MeshBasicMaterial;
  beaconRed: THREE.MeshBasicMaterial;
  beaconGreen: THREE.MeshBasicMaterial;
  lampWarm: THREE.MeshBasicMaterial;
  lampCool: THREE.MeshBasicMaterial;
  beamWarmMat: THREE.MeshBasicMaterial;
  haloAmberMat: THREE.SpriteMaterial;
  haloRedMat: THREE.SpriteMaterial;
  haloCyanMat: THREE.SpriteMaterial;
  dispose: () => void;
}

export function createStructureMaterials(tex: WorldTextureBundle): StructureMaterials {
  const concrete = new THREE.MeshStandardMaterial({
    color: 0x4b5866,
    map: tex.concreteAlbedo,
    normalMap: tex.concreteNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.9,
    metalness: 0.08,
  });
  const concreteDark = new THREE.MeshStandardMaterial({
    color: 0x2c3641,
    map: tex.concreteAlbedo,
    normalMap: tex.concreteNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.92,
    metalness: 0.14,
  });
  const steel = new THREE.MeshStandardMaterial({
    color: 0x627486,
    map: tex.steelAlbedo,
    normalMap: tex.steelNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: tex.steelRoughness,
    roughness: 0.56,
    metalness: 0.78,
  });
  const steelDark = new THREE.MeshStandardMaterial({
    color: 0x354250,
    map: tex.steelAlbedo,
    normalMap: tex.steelNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.52,
    metalness: 0.82,
  });
  const snow = new THREE.MeshStandardMaterial({
    color: 0xd0e1f0,
    map: tex.terrainAlbedo,
    normalMap: tex.terrainNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.82,
    metalness: 0.04,
  });
  const ice = new THREE.MeshPhysicalMaterial({
    color: 0x7cb6dc,
    roughness: 0.18,
    metalness: 0.08,
    clearcoat: 0.85,
    clearcoatRoughness: 0.15,
    reflectivity: 0.9,
  });
  const ruinFacade = new THREE.MeshStandardMaterial({
    color: 0x9aa9b8,
    map: tex.ruinAlbedo,
    normalMap: tex.ruinNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    emissive: new THREE.Color(0xffb866),
    emissiveMap: tex.ruinEmissive,
    emissiveIntensity: 1.35,
    roughness: 0.72,
    metalness: 0.24,
  });
  const shipHull = new THREE.MeshStandardMaterial({
    color: 0xb0bcc6,
    map: tex.shipHullAlbedo,
    normalMap: tex.steelNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.68,
    metalness: 0.58,
  });
  const tunnelConcrete = new THREE.MeshStandardMaterial({
    color: 0x768594,
    map: tex.concreteAlbedo,
    normalMap: tex.concreteNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.88,
    metalness: 0.12,
  });
  const beaconAmber = new THREE.MeshBasicMaterial({ color: 0xffc864 });
  const beaconRed = new THREE.MeshBasicMaterial({ color: 0xff5a42 });
  const beaconGreen = new THREE.MeshBasicMaterial({ color: 0x62e89c });
  const lampWarm = new THREE.MeshBasicMaterial({ color: 0xffcf7a });
  const lampCool = new THREE.MeshBasicMaterial({ color: 0xa4dcfa });
  const beamWarmMat = new THREE.MeshBasicMaterial({
    color: 0xffc876,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const haloAmberMat = new THREE.SpriteMaterial({
    map: tex.glowHaloTex,
    color: 0xffb84d,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const haloRedMat = new THREE.SpriteMaterial({
    map: tex.glowHaloTex,
    color: 0xff5238,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const haloCyanMat = new THREE.SpriteMaterial({
    map: tex.glowHaloTex,
    color: 0x76d6ff,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const all: THREE.Material[] = [
    concrete,
    concreteDark,
    steel,
    steelDark,
    snow,
    ice,
    ruinFacade,
    shipHull,
    tunnelConcrete,
    beaconAmber,
    beaconRed,
    beaconGreen,
    lampWarm,
    lampCool,
    beamWarmMat,
    haloAmberMat,
    haloRedMat,
    haloCyanMat,
  ];

  return {
    concrete,
    concreteDark,
    steel,
    steelDark,
    snow,
    ice,
    ruinFacade,
    shipHull,
    tunnelConcrete,
    beaconAmber,
    beaconRed,
    beaconGreen,
    lampWarm,
    lampCool,
    beamWarmMat,
    haloAmberMat,
    haloRedMat,
    haloCyanMat,
    dispose: () => {
      for (const m of all) m.dispose();
    },
  };
}

function addIcicleRow(
  parent: THREE.Group,
  count: number,
  x: number,
  y: number,
  zStart: number,
  zEnd: number,
  mat: THREE.Material
): void {
  const geo = new THREE.ConeGeometry(0.16, 1.35, 5);
  for (let i = 0; i < count; i++) {
    const t = count <= 1 ? 0.5 : i / (count - 1);
    const ic = new THREE.Mesh(geo, mat);
    const lenScale = 0.65 + ((i * 37) % 10) * 0.08;
    ic.position.set(x, y - 0.55 * lenScale, THREE.MathUtils.lerp(zStart, zEnd, t));
    ic.rotation.x = Math.PI;
    ic.scale.set(0.8 + (i % 3) * 0.25, lenScale, 0.8 + (i % 2) * 0.25);
    parent.add(ic);
  }
}

export function makeDetailedFrozenRuin(
  assetId: ApocAssetId,
  mats: StructureMaterials
): THREE.Group {
  const g = new THREE.Group();

  if (assetId === "apoc_ruined_skyscraper") {
    // Stepped brutalist tower with setback upper crown, exposed skeletal steel, snowdrifts & aviation strobe
    const podium = new THREE.Mesh(new THREE.BoxGeometry(13.2, 12, 11.4), mats.concreteDark);
    podium.position.y = 6;
    const mainShaft = new THREE.Mesh(new THREE.BoxGeometry(10.6, 36, 9.6), mats.ruinFacade);
    mainShaft.position.y = 22;
    const setback = new THREE.Mesh(new THREE.BoxGeometry(7.2, 11, 6.8), mats.ruinFacade);
    setback.position.set(-1.1, 44, 0.7);
    setback.rotation.z = 0.05;

    // Snow ledges & cornice caps
    const cap1 = new THREE.Mesh(new THREE.BoxGeometry(11.1, 1.1, 10.1), mats.snow);
    cap1.position.y = 40.3;
    const cap2 = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.85, 7.1), mats.snow);
    cap2.position.set(-1.1, 49.6, 0.7);
    cap2.rotation.z = 0.05;

    // Exposed skeletal steel columns & girders at collapsed upper deck
    for (const sx of [-2.8, 0.4, 2.2]) {
      for (const sz of [-2.4, 2.4]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 6.5, 0.42), mats.steelDark);
        col.position.set(sx - 0.6, 51.8, sz + 0.5);
        col.rotation.z = 0.08 * (sx > 0 ? 1 : -1);
        g.add(col);
      }
    }
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.45, 11, 6), mats.steel);
    antenna.position.set(-1.2, 55.2, 0.6);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 8), mats.beaconRed);
    beacon.position.set(-1.2, 60.8, 0.6);
    const halo = new THREE.Sprite(mats.haloRedMat);
    halo.position.copy(beacon.position);
    halo.scale.set(5.5, 5.5, 1);

    // Base snowbank & rubble collar
    const drift = new THREE.Mesh(new THREE.ConeGeometry(12.5, 5.6, 8), mats.snow);
    drift.position.set(1.2, 2.4, 1.5);
    drift.scale.set(1.2, 1.0, 0.95);
    g.add(podium, mainShaft, setback, cap1, cap2, antenna, beacon, halo, drift);
  } else if (assetId === "apoc_broken_overpass") {
    // Twin fluted piers, box-girder deck, jersey barriers, collapsed span & frozen icefall
    for (const px of [-6.8, 5.8]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.6, 12.5, 5.4), mats.concrete);
      pier.position.set(px, 5.8, 0);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.4, 8.2), mats.concreteDark);
      cap.position.set(px, 11.4, 0);
      g.add(pier, cap);
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(21, 1.5, 8.6), mats.concrete);
    deck.position.set(0.6, 11.6, 0);
    deck.rotation.z = -0.18;
    const deckSnow = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.58, 8.2), mats.snow);
    deckSnow.position.set(0.6, 12.6, 0);
    deckSnow.rotation.z = -0.18;
    // Jersey barriers
    for (const sz of [-3.9, 3.9]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(20.5, 1.05, 0.55), mats.concreteDark);
      bar.position.set(0.6, 12.6, sz);
      bar.rotation.z = -0.18;
      g.add(bar);
    }
    // Collapsed steel truss & broken roadway slab plunging into snow
    const fallen = new THREE.Mesh(new THREE.BoxGeometry(11.5, 1.25, 8.2), mats.concrete);
    fallen.position.set(13.2, 5.4, 0.3);
    fallen.rotation.z = -0.78;
    const iceCurtain = new THREE.Mesh(new THREE.ConeGeometry(2.4, 9.5, 6), mats.ice);
    iceCurtain.position.set(-2.5, 6.2, 3.8);
    iceCurtain.rotation.x = Math.PI;
    const drift = new THREE.Mesh(new THREE.ConeGeometry(9.5, 4.4, 7), mats.snow);
    drift.position.set(10.5, 2.0, 0);
    g.add(deck, deckSnow, fallen, iceCurtain, drift);
  } else if (assetId === "apoc_volcanic_crag") {
    // Layered fractured basalt spire with glacial ice veins & windswept snow ledges
    const main = new THREE.Mesh(new THREE.ConeGeometry(12.5, 34, 7), mats.concreteDark);
    main.position.y = 16;
    const shoulder = new THREE.Mesh(new THREE.ConeGeometry(9.2, 22, 6), mats.concrete);
    shoulder.position.set(-6.5, 10, 3.2);
    shoulder.rotation.z = 0.14;
    const glacier = new THREE.Mesh(new THREE.ConeGeometry(6.4, 24, 5), mats.ice);
    glacier.position.set(4.2, 11.5, 2.8);
    glacier.rotation.z = -0.22;
    const snowCap = new THREE.Mesh(new THREE.ConeGeometry(5.8, 12, 7), mats.snow);
    snowCap.position.set(0, 28, 0);
    const iceOutcrop = new THREE.Mesh(new THREE.OctahedronGeometry(5.2, 0), mats.ice);
    iceOutcrop.position.set(-3.2, 4.2, -5.2);
    iceOutcrop.scale.set(1.4, 0.9, 1.1);
    g.add(main, shoulder, glacier, snowCap, iceOutcrop);
  } else if (assetId === "apoc_wrecked_ship") {
    // Icebound polar cargo/icebreaker ship with curved prow, bridge deck, funnel, deck crane & pressure-ice ridges
    const hullShape = new THREE.Shape();
    hullShape.moveTo(-13, -3.5);
    hullShape.lineTo(10.5, -3.5);
    hullShape.quadraticCurveTo(15.5, -2.2, 16.2, 3.8);
    hullShape.lineTo(-13.5, 3.4);
    hullShape.closePath();
    const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
      depth: 7.4,
      bevelEnabled: true,
      bevelThickness: 0.45,
      bevelSize: 0.35,
      bevelSegments: 2,
    });
    hullGeo.translate(0, 0, -3.7);
    const hull = new THREE.Mesh(hullGeo, mats.shipHull);
    hull.position.y = 3.8;
    hull.rotation.x = 0.24;
    hull.rotation.z = -0.09;

    const superGroup = new THREE.Group();
    superGroup.position.set(0, 3.8, 0);
    superGroup.rotation.x = 0.24;
    superGroup.rotation.z = -0.09;

    const deckSnow = new THREE.Mesh(new THREE.BoxGeometry(24, 0.6, 6.8), mats.snow);
    deckSnow.position.set(-0.5, 3.7, 0);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(6.2, 7.6, 6.2), mats.ruinFacade);
    bridge.position.set(-7.6, 7.2, 0);
    const wheelhouse = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.4, 7.6), mats.concrete);
    wheelhouse.position.set(-7.2, 11.4, 0);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 5.2, 10), mats.steelDark);
    funnel.position.set(-10.4, 10.6, 0);
    funnel.rotation.z = 0.16;
    const cranePost = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 8.2, 8), mats.steel);
    cranePost.position.set(3.2, 7.5, 0);
    const craneJib = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.65, 0.65), mats.steel);
    craneJib.position.set(7.6, 11.8, 0);
    craneJib.rotation.z = 0.28;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.28, 10, 6), mats.steel);
    mast.position.set(-7.2, 16.5, 0);
    const shipBeacon = new THREE.Sprite(mats.haloAmberMat);
    shipBeacon.position.set(-7.2, 21.4, 0);
    shipBeacon.scale.set(3.8, 3.8, 1);

    superGroup.add(deckSnow, bridge, wheelhouse, funnel, cranePost, craneJib, mast, shipBeacon);

    // Jagged pressure-ice slabs locking the hull
    for (let k = 0; k < 4; k++) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(3.8 + k * 0.6, 0), mats.ice);
      shard.position.set(-10 + k * 7.8, 1.5, k % 2 === 0 ? 4.8 : -4.6);
      shard.scale.set(1.5, 0.75, 0.9);
      shard.rotation.set(0.3, k * 1.1, 0.25);
      g.add(shard);
    }
    g.add(hull, superGroup);
  } else if (assetId === "crane") {
    // Frozen industrial dock/construction tower crane with counterweights & cab
    const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.6, 5.6), mats.concreteDark);
    base.position.y = 1.8;
    const mast = new THREE.Mesh(new THREE.BoxGeometry(2.4, 30, 2.4), mats.steel);
    mast.position.y = 16;
    mast.rotation.z = 0.11;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 2.2), mats.concrete);
    cab.position.set(2.4, 26.5, 1.5);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(28, 1.6, 1.6), mats.steel);
    boom.position.set(9.2, 29.5, 0);
    boom.rotation.z = -0.18;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.4, 2.4), mats.concreteDark);
    counter.position.set(-4.6, 31.8, 0);
    counter.rotation.z = -0.18;
    const apex = new THREE.Mesh(new THREE.ConeGeometry(1.4, 5.2, 4), mats.steelDark);
    apex.position.set(1.8, 33.4, 0);
    const strobe = new THREE.Sprite(mats.haloRedMat);
    strobe.position.set(1.8, 36.2, 0);
    strobe.scale.set(4.0, 4.0, 1);
    const drift = new THREE.Mesh(new THREE.ConeGeometry(8.2, 4.8, 7), mats.snow);
    drift.position.y = 2.0;
    g.add(base, mast, cab, boom, counter, apex, strobe, drift);
  } else {
    // Snowed-in high-voltage steel transmission tower with cross-arms & insulators
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 4.6, 34, 4), mats.steel);
    base.position.y = 17;
    base.rotation.y = Math.PI * 0.25;
    base.rotation.z = -0.08;
    const arm1 = new THREE.Mesh(new THREE.BoxGeometry(16, 0.95, 0.95), mats.steel);
    arm1.position.set(0.9, 23.5, 0);
    arm1.rotation.z = -0.08;
    const arm2 = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.85, 0.85), mats.steel);
    arm2.position.set(1.4, 29.2, 0);
    arm2.rotation.z = -0.08;
    for (const ax of [-7.2, 7.2]) {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 2.1, 6), mats.ice);
      ins.position.set(0.9 + ax, 22.1, 0);
      g.add(ins);
    }
    const drift = new THREE.Mesh(new THREE.ConeGeometry(7.2, 4.6, 7), mats.snow);
    drift.position.y = 2.0;
    g.add(base, arm1, arm2, drift);
  }

  return g;
}

export function makeDetailedBridgePylon(mats: StructureMaterials): THREE.Group {
  const g = new THREE.Group();

  for (const sz of [-7.8, 7.8]) {
    // Tapered twin-leg steel suspension tower
    const lowerLeg = new THREE.Mesh(new THREE.BoxGeometry(3.6, 22, 2.8), mats.steel);
    lowerLeg.position.set(0, 10, sz);
    const upperLeg = new THREE.Mesh(new THREE.BoxGeometry(2.8, 17, 2.2), mats.steel);
    upperLeg.position.set(0, 29.5, sz);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.1, 3.0), mats.steelDark);
    saddle.position.set(0, 38.6, sz);
    const saddleSnow = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.55, 3.1), mats.snow);
    saddleSnow.position.set(0, 39.8, sz);

    // Sweeping cable stays fanning down toward the viaduct deck
    for (const dir of [-1, 1] as const) {
      for (let c = 0; c < 3; c++) {
        const reach = 14 + c * 11;
        const topY = 36.8 - c * 2.2;
        const botY = 0.2;
        const len = Math.hypot(reach, topY - botY);
        const cable = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, len, 6),
          mats.steelDark
        );
        cable.position.set(dir * reach * 0.5, (topY + botY) * 0.5, sz * 0.92);
        cable.rotation.z = dir * Math.atan2(reach, topY - botY);
        g.add(cable);
      }
    }

    // Glowing amber aviation warning strobe + halo
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), mats.beaconAmber);
    tip.position.set(0, 40.8, sz);
    const halo = new THREE.Sprite(mats.haloAmberMat);
    halo.position.copy(tip.position);
    halo.scale.set(6.4, 6.4, 1);

    g.add(lowerLeg, upperLeg, saddle, saddleSnow, tip, halo);
  }

  // Horizontal portal beams + X-bracing trusses
  for (const by of [15.5, 25.5, 35.8]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.1, 16.6), mats.steelDark);
    beam.position.set(0, by, 0);
    const snowCap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.42, 16.4), mats.snow);
    snowCap.position.set(0, by + 1.2, 0);
    g.add(beam, snowCap);
  }
  for (const by of [20.5, 30.6]) {
    for (const sign of [-1, 1] as const) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 17.8), mats.steel);
      brace.position.set(0, by, 0);
      brace.rotation.x = sign * 0.52;
      g.add(brace);
    }
  }

  // Heavy stepped concrete caisson pier plunging into the glacial abyss
  const caissonTop = new THREE.Mesh(new THREE.BoxGeometry(6.6, 5.5, 21.8), mats.concrete);
  caissonTop.position.set(0, -3.5, 0);
  const footing = new THREE.Mesh(new THREE.BoxGeometry(5.8, 66, 20.2), mats.concreteDark);
  footing.position.set(0, -39.0, 0);
  g.add(caissonTop, footing);

  return g;
}

export function makeDetailedTunnelArch(mats: StructureMaterials): THREE.Group {
  const g = new THREE.Group();

  for (const sz of [-7.6, 7.6]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(13.6, 10.6, 2.4), mats.tunnelConcrete);
    wall.position.set(0, 4.6, sz);
    // Heavy external structural buttresses
    for (const bx of [-4.6, 0, 4.6]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(1.3, 11.4, 3.2), mats.concreteDark);
      rib.position.set(bx, 5.0, sz);
      g.add(rib);
    }
    // Interior warm sodium work lamps + soft volumetric light cone
    const innerZ = sz > 0 ? sz - 1.35 : sz + 1.35;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.42, 0.45), mats.steelDark);
    housing.position.set(0, 8.2, innerZ);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.28, 0.34), mats.lampWarm);
    bulb.position.set(0, 8.05, innerZ);
    const halo = new THREE.Sprite(mats.haloAmberMat);
    halo.position.set(0, 7.9, innerZ + (sz > 0 ? -0.3 : 0.3));
    halo.scale.set(4.2, 4.2, 1);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.8, 6.2, 10, 1, true), mats.beamWarmMat);
    cone.position.set(0, 4.9, innerZ + (sz > 0 ? -0.9 : 0.9));
    g.add(wall, housing, bulb, halo, cone);
  }

  // Chamfered reinforced concrete avalanche-shed roof & heavy snowpack crust
  const roof = new THREE.Mesh(new THREE.BoxGeometry(13.8, 2.1, 17.6), mats.tunnelConcrete);
  roof.position.set(0, 11.8, 0);
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(13.9, 1.1, 18.2), mats.concreteDark);
  parapet.position.set(0, 13.1, 0);
  const crust = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.95, 18.6), mats.snow);
  crust.position.set(0, 14.0, 0);
  addIcicleRow(g, 5, 6.9, 11.0, -5.8, 5.8, mats.ice);

  const pierBase = new THREE.Mesh(new THREE.BoxGeometry(13.6, 68, 19.2), mats.concreteDark);
  pierBase.position.set(0, -35.2, 0);

  g.add(roof, parapet, crust, pierBase);
  return g;
}

export function makeDetailedCatenaryPylon(mats: StructureMaterials): THREE.Group {
  const g = new THREE.Group();
  const footing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.4, 0.95), mats.concreteDark);
  footing.position.y = -0.35;
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.38, 12.6, 0.44), mats.steel);
  mast.position.y = 5.6;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 4.5), mats.steel);
  arm.position.set(0, 11.1, -2.1);
  const strut = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 4.6), mats.steelDark);
  strut.position.set(0, 9.7, -2.0);
  strut.rotation.x = 0.56;
  const insulator = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.72, 6), mats.ice);
  insulator.position.set(0, 10.65, -4.15);
  const frost = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 4.4), mats.snow);
  frost.position.set(0, 11.3, -2.1);
  const reflector = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.55, 0.12), mats.beaconAmber);
  reflector.position.set(0, 3.2, -0.26);

  g.add(footing, mast, arm, strut, insulator, frost, reflector);
  return g;
}

export function makeDetailedSignalGantry(mats: StructureMaterials): THREE.Group {
  const g = new THREE.Group();
  for (const sz of [-6.1, 6.1]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.6, 1.1), mats.concreteDark);
    base.position.set(0, -0.2, sz);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 12.8, 0.5), mats.steel);
    post.position.set(0, 5.8, sz);
    g.add(base, post);
  }
  // Overhead steel truss bridge
  const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.5, 13.0), mats.steelDark);
  lowerBeam.position.set(0, 11.4, 0);
  const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.5, 13.0), mats.steel);
  upperBeam.position.set(0, 12.6, 0);
  const frost = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.3, 13.2), mats.snow);
  frost.position.set(0, 13.0, 0);
  for (let z = -5.2; z <= 5.2; z += 2.6) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.2, 0.22), mats.steel);
    strut.position.set(0, 12.0, z);
    g.add(strut);
  }
  // Dual hooded railway signal aspects
  for (const [sz, lampMat, haloMat] of [
    [-2.4, mats.beaconGreen, mats.haloCyanMat],
    [2.4, mats.beaconAmber, mats.haloAmberMat],
  ] as const) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.85, 0.72), mats.steelDark);
    box.position.set(0, 10.6, sz);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), lampMat);
    lens.position.set(-0.42, 10.65, sz);
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(-0.6, 10.65, sz);
    halo.scale.set(2.8, 2.8, 1);
    g.add(box, lens, halo);
  }

  g.add(lowerBeam, upperBeam, frost);
  return g;
}

/**
 * True 3D sculpted horizon alpine mountain ring + distant megacity spire silhouettes
 * with elevation-based snowline vertex colors so the 360-degree horizon has real depth
 * and never suffers from flat cylinder seams or external PNG 404s.
 */
export function makeSculptedHorizonRange(): {
  group: THREE.Group;
  mountainMat: THREE.MeshStandardMaterial;
  spireMat: THREE.MeshStandardMaterial;
  cityGlowMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();

  const buildMountainRing = (
    radius: number,
    segments: number,
    baseY: number,
    maxHeight: number,
    seedOff: number
  ): THREE.BufferGeometry => {
    const rows = 5;
    const cols = segments + 1;
    const positions = new Float32Array(cols * rows * 3);
    const colors = new Float32Array(cols * rows * 3);
    const indices: number[] = [];

    const cBase = new THREE.Color(0x1f2d3b);
    const cRock = new THREE.Color(0x364758);
    const cSnow = new THREE.Color(0xc2d5e6);
    const cTmp = new THREE.Color();

    for (let i = 0; i < cols; i++) {
      const angle = (i / segments) * Math.PI * 2;
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      // Multi-octave ridged alpine silhouette
      const ridge1 = Math.abs(Math.sin(angle * 5.0 + seedOff));
      const ridge2 = Math.abs(Math.cos(angle * 11.0 - seedOff * 1.7));
      const ridge3 = Math.abs(Math.sin(angle * 23.0 + seedOff * 2.9));
      const peakH =
        maxHeight * (0.34 + 0.42 * (1 - ridge1) + 0.16 * (1 - ridge2) + 0.08 * ridge3);

      for (let r = 0; r < rows; r++) {
        const t = r / (rows - 1); // 0 = inner foot, 0.55 = crest, 1 = outer skirt
        let rad = radius;
        let y = baseY;
        if (t < 0.55) {
          const u = t / 0.55;
          rad = radius - (1 - u) * 78;
          const jag = Math.sin(angle * 31 + r * 2.1 + seedOff) * 5.0 * u;
          y = baseY + Math.pow(u, 1.35) * peakH + jag;
        } else {
          const u = (t - 0.55) / 0.45;
          rad = radius + u * 64;
          y = baseY + (1 - Math.pow(u, 1.2)) * peakH * 0.88;
        }
        const idx = (i * rows + r) * 3;
        positions[idx + 0] = ca * rad;
        positions[idx + 1] = y;
        positions[idx + 2] = sa * rad;

        const elev = Math.max(0, Math.min(1, (y - baseY) / Math.max(1, maxHeight * 0.78)));
        if (elev < 0.45) {
          cTmp.copy(cBase).lerp(cRock, elev / 0.45);
        } else {
          cTmp.copy(cRock).lerp(cSnow, Math.pow((elev - 0.45) / 0.55, 0.85));
        }
        colors[idx + 0] = cTmp.r;
        colors[idx + 1] = cTmp.g;
        colors[idx + 2] = cTmp.b;
      }
    }

    for (let i = 0; i < segments; i++) {
      for (let r = 0; r < rows - 1; r++) {
        const a = i * rows + r;
        const b = a + 1;
        const c = (i + 1) * rows + r;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  const mountainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.06,
    flatShading: true,
  });

  // Two parallax rings: mid-far jagged foothills + towering glacial alpine range
  const innerRange = new THREE.Mesh(buildMountainRing(245, 96, -34, 96, 1.2), mountainMat);
  const outerRange = new THREE.Mesh(buildMountainRing(385, 112, -46, 175, 4.7), mountainMat);
  group.add(innerRange, outerRange);

  // Distant frozen megacity ruin clusters peeking from horizon valleys
  const spireMat = new THREE.MeshStandardMaterial({
    color: 0x2a3846,
    roughness: 0.85,
    metalness: 0.24,
  });
  const cityGlowMat = new THREE.MeshBasicMaterial({ color: 0xffb858 });

  const spireCount = 34;
  for (let i = 0; i < spireCount; i++) {
    const cluster = Math.floor(i / 6);
    const angle = (cluster / 6) * Math.PI * 2 + (i % 6) * 0.048 + 0.2;
    const dist = 195 + ((i * 29) % 48);
    const h = 42 + ((i * 53) % 74);
    const w = 10 + ((i * 17) % 12);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.85), spireMat);
    mesh.position.set(Math.cos(angle) * dist, h * 0.34 - 24, Math.sin(angle) * dist);
    mesh.rotation.y = angle + 0.3;
    mesh.rotation.z = ((i % 5) - 2) * 0.025;
    group.add(mesh);

    if (i % 4 === 0) {
      const tip = new THREE.Mesh(new THREE.SphereGeometry(1.0, 6, 6), cityGlowMat);
      tip.position.set(
        mesh.position.x,
        mesh.position.y + h * 0.5 + 1.4,
        mesh.position.z
      );
      group.add(tip);
    }
  }

  return { group, mountainMat, spireMat, cityGlowMat };
}

/**
 * Sculpted rocky & glaciated promontory replacing the flat cylinder plinth under each
 * continent landmark, with continent-specific atmospheric accent beacon/uplight halos.
 */
export function makeLandmarkPromontory(
  continentId: BiomeId,
  mats: StructureMaterials
): THREE.Group {
  const base = new THREE.Group();

  // Tiered craggy glacial promontory
  const rockColorByBiome: Record<BiomeId, number> = {
    europe: 0x3b4b5c,
    asia: 0x35404d,
    africa: 0x6b5a49,
    north_america: 0x3d4b58,
    south_america: 0x45504a,
    oceania: 0x6f4b3c,
    antarctica: 0x4e7494,
  };
  const rockMat = new THREE.MeshStandardMaterial({
    color: rockColorByBiome[continentId],
    roughness: 0.92,
    metalness: 0.06,
    flatShading: true,
  });

  // Main rugged cliff mound
  const moundGeo = new THREE.CylinderGeometry(28, 56, 68, 14, 3);
  const pos = moundGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    if (r > 1) {
      const jag = 1 + Math.sin(ang * 5 + y * 0.08) * 0.11 + Math.cos(ang * 9 - y * 0.05) * 0.07;
      pos.setX(i, x * jag);
      pos.setZ(i, z * jag);
    }
  }
  moundGeo.computeVertexNormals();
  const mound = new THREE.Mesh(moundGeo, rockMat);
  mound.position.y = -34;

  // Snow/ice plateau crown flush beneath the landmark base
  const crownGeo = new THREE.CylinderGeometry(27.5, 31.5, 3.2, 14);
  const crown = new THREE.Mesh(crownGeo, mats.snow);
  crown.position.y = -1.4;

  // Flanking crag outcrops for organic silhouette grounding
  for (let k = 0; k < 5; k++) {
    const ang = (k / 5) * Math.PI * 2 + 0.4;
    const crag = new THREE.Mesh(
      new THREE.ConeGeometry(10 + (k % 3) * 4, 24 + (k % 2) * 10, 6),
      k % 2 === 0 ? rockMat : mats.ice
    );
    crag.position.set(Math.cos(ang) * 32, -14, Math.sin(ang) * 32);
    crag.rotation.y = ang;
    crag.rotation.z = 0.14 * (k % 2 === 0 ? 1 : -1);
    base.add(crag);
  }

  // Subtle architectural uplight beacons framing the monumental landmark
  const haloMat =
    continentId === "antarctica" || continentId === "oceania"
      ? mats.haloCyanMat
      : mats.haloAmberMat;
  for (const ang of [-0.65, 0.65]) {
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(Math.cos(ang) * 18, 4.5, Math.sin(ang) * 18);
    halo.scale.set(14, 14, 1);
    base.add(halo);
  }

  base.add(mound, crown);
  return base;
}
