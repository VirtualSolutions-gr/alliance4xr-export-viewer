// Keeps the placed scene where it is in the room. The phone's idea of the room shifts a little as it learns more of it;
// an anchor shifts with it, and the scene follows the anchor.

import { objectsById } from "../../objects/registry.js";
import { scene } from "../../scene/engine.js";
import { moveBodies } from "./phone-physics.js";
import { placed } from "./placed-scene.js";

const SMALLEST_SHIFT = 0.005; // metres; less is noise

let feature = null;
let anchor = null;
let lastPlace = null;

export function useAnchors(anchorFeature) {
  feature = anchorFeature;
}

export function removeAnchor() {
  if (anchor) feature.removeAnchor(anchor);
  anchor = null;
  lastPlace = null;
}

export async function anchorAt(point) {
  removeAnchor();
  const hasSplat = Object.values(objectsById).some((object) => object.isSplat); // too heavy to move all the time
  if (!feature || hasSplat) return;
  try {
    anchor = await feature.addAnchorAtPositionAndRotationAsync(point, BABYLON.Quaternion.Identity());
    lastPlace = anchor.position?.clone() || null;
  } catch (error) {
    console.warn("No anchor for the scene:", error);
  }
}

export function followAnchor() {
  return scene.onBeforeRenderObservable.add(() => {
    if (!placed.isShown || !lastPlace) return;
    const shift = anchor.position.subtract(lastPlace);
    if (Math.max(Math.abs(shift.x), Math.abs(shift.y), Math.abs(shift.z)) <= SMALLEST_SHIFT) return;
    placed.root.position.addInPlace(shift);
    lastPlace.copyFrom(anchor.position);
    moveBodies();
  });
}
