import type * as THREE from "three";

export type ItemPropId =
  | "reactor-core"
  | "council-table"
  | "security-console"
  | "med-bed"
  | "hydro-rack"
  | "water-tank"
  | "cargo-crate"
  | "workshop-gear"
  | "bunk-bed"
  | "food"
  | "water"
  | "heat"
  | "medicine"
  | "parts"
  | "morale"
  | "order";

/**
 * Procedural no-op stub replacing unhosted external GLB item fetches
 * so the scene runs with zero 404 network errors.
 */
export function attachGlbProp(
  _parent: THREE.Object3D,
  _itemId: string,
  _targetHeight: number,
  _pos: [number, number, number],
  _rotY = 0,
  _onAttached?: (group: THREE.Group) => void
): void {
  // All interior carriage props are rendered via built-in procedural 3D meshes.
}

export function preloadAllItemProps(): void {
  // Zero external fetches.
}
