// The physics bodies of the placed scene. They don't follow the node that the scene hangs under by themselves.

import { objectsById, partsOf } from "../../objects/registry.js";
import { hasPhysics } from "../../scene/engine.js";
import {
  addDynamicBody,
  addStaticBodies,
  createJoints,
  dynamicObjects,
  moveBody,
  removeBodies,
  wake,
} from "../../physics/bodies.js";
import { placed } from "./placed-scene.js";

let falling = []; // the objects whose bodies wait for rebuildBodies

// While the scene is being placed, what falls has no body: it would pull the object back to its old place
export function removeFallingBodies() {
  for (const object of dynamicObjects) {
    if (!object.physicsBody) continue;
    removeBodies(object);
    falling.push(object);
  }
}

// After the scene moved in the room
export function moveBodies() {
  for (const part of partsOf(placed.root)) {
    if (part.isSplat) continue;
    const isFrozen = part.isWorldMatrixFrozen;
    part.unfreezeWorldMatrix();
    part.computeWorldMatrix(true);
    if (part.physicsBody) moveBody(part);
    if (isFrozen) part.freezeWorldMatrix();
  }
  for (const object of dynamicObjects) {
    if (object.physicsBody && !object.isGrabbed) wake(object);
  }
}

// After the scene changed its size, or came back from the room. When it is shown small, boxes are good enough.
export function rebuildBodies() {
  if (!hasPhysics) return;
  removeFallingBodies();
  const resting = Object.values(objectsById).filter((object) => object.physicsBody);
  for (const object of resting) removeBodies(object);
  for (const object of resting) addStaticBodies(object, placed.scale !== 1);
  for (const object of falling) addDynamicBody(object);
  falling = [];
  createJoints(placed.scale);
}
