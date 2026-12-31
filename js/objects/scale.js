// The size of an object.

import { remakeBodies } from "../physics/bodies.js";
import { keepScale, placed, sceneScaleOf } from "../xr/phone/placed-scene.js";
import { partsOf } from "./registry.js";

export function setScale(object, { x, y, z }) {
  // The loader may have turned a splat upright with a negative scale
  const flipY = object.isSplat && object.scaling.y < 0 ? -1 : 1;
  object.scaling.set(x, y * flipY, z);
}

// While the scene is shown: its bodies get the new size too
export function resizeObject(object, size) {
  const frozen = partsOf(object).filter((part) => part.isWorldMatrixFrozen);
  for (const part of frozen) part.unfreezeWorldMatrix();
  setScale(object, { x: size, y: size, z: size });
  keepScale(object, object.scaling);
  object.scaling.scaleInPlace(sceneScaleOf(object));
  object.computeWorldMatrix(true);
  remakeBodies(object, placed.scale);
  for (const part of frozen) part.freezeWorldMatrix();
}
