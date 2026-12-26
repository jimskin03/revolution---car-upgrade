import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { ColabManifest } from "./types3d";

/**
 * Self-contained procedural registry — zero external .glb fetches or 404s.
 * All carriages, characters, ruins, portals, and landmarks render via
 * high-detail procedural PBR Three.js geometry and canvas textures.
 */
const PROCEDURAL_MANIFEST: ColabManifest = {
  version: 2,
  carriageVersion: 0,
  characterVersion: 0,
  biomeVersion: 0,
  generatedBy: "procedural-pbr-world-v2",
  carriages: [],
  characters: [],
  biomes: [],
};

export function loadColabManifest(): Promise<ColabManifest> {
  return Promise.resolve(PROCEDURAL_MANIFEST);
}

export function getColabManifest(): ColabManifest {
  return PROCEDURAL_MANIFEST;
}

export function getColabStatus(): {
  active: boolean;
  count: number;
  generatedBy: string;
} {
  return {
    active: false,
    count: 0,
    generatedBy: PROCEDURAL_MANIFEST.generatedBy,
  };
}

export async function loadColabCarriage(_id: string): Promise<GLTF | null> {
  return null;
}

export async function loadColabCharacter(_id: string): Promise<GLTF | null> {
  return null;
}

export async function loadColabBiomeProp(_id: string): Promise<GLTF | null> {
  return null;
}
