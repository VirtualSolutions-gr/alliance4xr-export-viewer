// A double tap in AR on a phone: the scene moves, so that the viewer stands where they tapped.

import { objectOf } from "../../objects/registry.js";
import { getSceneBounds } from "../../scene/framing.js";
import { scene } from "../../scene/engine.js";
import { anchorAt } from "./anchor.js";
import { moveBodies } from "./phone-physics.js";
import { placed } from "./placed-scene.js";

const SMALLEST_FLOOR = 10; // metres

let floor = null;

// Where there is nothing else to tap. It is see-through instead of invisible, which would make it untouchable.
export function addFloor() {
  const bounds = getSceneBounds();
  const size = bounds ? bounds.max.subtract(bounds.min) : BABYLON.Vector3.Zero();
  const side = Math.max(size.x, size.z, SMALLEST_FLOOR) * 2;
  floor = BABYLON.MeshBuilder.CreateGround("ar_floor", { width: side, height: side }, scene);
  floor.material = new BABYLON.StandardMaterial("ar_floor_mat", scene);
  floor.material.alpha = 0;
  floor.parent = placed.root;
}

export function removeFloor() {
  floor?.dispose(false, true);
  floor = null;
}

export const isFloor = (mesh) => mesh === floor;

export function teleportTo(pickInfo) {
  const isTarget = (mesh) => isFloor(mesh) || Boolean(objectOf(mesh));
  const pick = pickInfo?.hit ? pickInfo : scene.pickWithRay(scene.activeCamera.getForwardRay(100));
  if (!pick?.hit || !isTarget(pick.pickedMesh)) return;
  const shift = scene.activeCamera.position.subtract(pick.pickedPoint);
  shift.y = 0;
  placed.root.position.addInPlace(shift);
  moveBodies();
  anchorAt(placed.root.position.clone());
}
