// An object that falls out of the scene, or is thrown too far, comes back to its place.

import { scene } from "../scene/engine.js";
import { homeInWorld, homeOf } from "../xr/phone/placed-scene.js";
import { dynamicObjects, moveBody, wake } from "./bodies.js";

const { Quaternion, Vector3 } = BABYLON;

// In metres
const LOWEST = -2;
const FARTHEST = 15;

function isLost(object) {
  const place = object.getAbsolutePosition();
  return place.y < LOWEST || Vector3.Distance(place, homeInWorld(object)) > FARTHEST;
}

function respawn(object) {
  const { x, y, z } = object.objectData.rotation;
  object.position.copyFrom(homeOf(object));
  object.rotationQuaternion = Quaternion.FromEulerAngles(x, y, z);
  object.computeWorldMatrix(true);
  object.physicsBody.setLinearVelocity(Vector3.Zero());
  object.physicsBody.setAngularVelocity(Vector3.Zero());
  moveBody(object);
  wake(object);
}

export function watchLostObjects() {
  scene.onBeforeRenderObservable.add(() => {
    for (const object of dynamicObjects) {
      if (!object.physicsBody) dynamicObjects.delete(object);
      else if (!object.isGrabbed && isLost(object)) respawn(object);
    }
  });
}
