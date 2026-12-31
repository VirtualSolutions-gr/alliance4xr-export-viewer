// Taking an object in hand and letting it go, with a controller or by touch.

import { snapOnRelease } from "../games/snapping.js";
import { isHidden, objectOf, partsOf } from "../objects/registry.js";
import { holdParts, leaveParts, wake } from "../physics/bodies.js";

const { PhysicsMotionType, Vector3 } = BABYLON;

const THROW_FORCE = 2;
const FOLLOW_MS = 1500; // how long a body still takes its place from the object after it is let go

export function grabbableObjectOf(mesh) {
  const object = objectOf(mesh);
  if (!object || isHidden(object)) return null;
  const { isgrabbable, isthrowable } = object.objectData;
  return isgrabbable || isthrowable ? object : null;
}

// While it is held, other things pass through it
function setPassable(object, isPassable) {
  for (const { physicsBody } of partsOf(object)) {
    if (physicsBody?.shape) physicsBody.shape.isTrigger = isPassable;
  }
}

export function grab(object) {
  object.isGrabbed = true;
  object.unfreezeWorldMatrix();
  holdParts(object);
  const { physicsBody } = object;
  if (!physicsBody) return;
  physicsBody.setMotionType(PhysicsMotionType.ANIMATED);
  physicsBody.disablePreStep = false;
  setSpeed(physicsBody, Vector3.Zero()); // caught while it falls or rolls, it would stay beside the hand
  setPassable(object, true);
  wake(object);
}

function setSpeed(body, velocity, spin = Vector3.Zero()) {
  body.setLinearVelocity(velocity);
  body.setAngularVelocity(spin);
}

function rest(object) {
  for (const part of partsOf(object)) {
    const { physicsBody } = part;
    if (!physicsBody) continue;
    physicsBody.setMotionType(PhysicsMotionType.STATIC);
    physicsBody.disablePreStep = !part.followsAnimation;
    setSpeed(physicsBody, Vector3.Zero());
  }
}

function fall(object, handVelocity) {
  const { physicsBody } = object;
  physicsBody.setMotionType(PhysicsMotionType.DYNAMIC);
  wake(object);
  setTimeout(() => {
    if (object.physicsBody && !object.isGrabbed) object.physicsBody.disablePreStep = true;
  }, FOLLOW_MS);
  if (!object.objectData.isthrowable) {
    setSpeed(physicsBody, Vector3.Zero());
    return;
  }
  const velocity = handVelocity.scale(THROW_FORCE);
  const spin = Vector3.Random(-0.5, 0.5).scaleInPlace(velocity.length());
  setSpeed(physicsBody, velocity, spin);
}

export function release(object, handVelocity) {
  object.isGrabbed = false;
  object.computeWorldMatrix(true);
  if (!snapOnRelease(object) && object.physicsBody) {
    setPassable(object, false);
    const { isStaticObject, isthrowable } = object.objectData;
    if (isStaticObject && !isthrowable) rest(object);
    else fall(object, handVelocity);
  }
  leaveParts(object);
}

// How fast something in a hand moves, smoothed over the last frames
export class SpeedMeter {
  velocity = Vector3.Zero();
  #place = Vector3.Zero();

  startAt(place) {
    this.#place.copyFrom(place);
    this.velocity.setAll(0);
  }

  update(place, seconds) {
    if (seconds > 0 && seconds < 0.1) {
      const now = place.subtract(this.#place).scaleInPlace(1 / seconds);
      Vector3.LerpToRef(this.velocity, now, 0.4, this.velocity);
    }
    this.#place.copyFrom(place);
  }
}
