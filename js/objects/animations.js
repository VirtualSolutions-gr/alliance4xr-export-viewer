// What moves by itself: the animations inside a model's file, and objects that spin or orbit.

import { engine, scene } from "../scene/engine.js";
import { sceneData } from "../scene/scene-data.js";
import { placed } from "../xr/phone/placed-scene.js";
import { objectsById, partsOf } from "./registry.js";

const { Quaternion, Vector3 } = BABYLON;

// Radians per second at speed 1. Scenes give the steps that Alliance4XR makes in each of its 60 frames a second.
const SPIN_SPEED = 6;
const ORBIT_SPEED = 60;
const ORBIT_PLANE = { X: ["y", "z"], Y: ["x", "z"], Z: ["x", "y"] };

// The physics bodies of what is animated stay STATIC and are moved along with their parts in each step. As ANIMATED
// bodies, Havok would test every moving triangle against its neighbours, which takes most of a frame.
function followAnimation(part) {
  part.unfreezeWorldMatrix();
  if (part.isSettling) {
    part.isSettling = false;
    part.followsAnimation = true;
  } else if (
    part.physicsBody?.disablePreStep &&
    part.physicsBody.getMotionType() === BABYLON.PhysicsMotionType.STATIC
  ) {
    part.followsAnimation = true;
    part.physicsBody.disablePreStep = false;
  }
}

// One more physics step moves the body to where its part stopped, then it rests
function settle(part) {
  part.followsAnimation = false;
  part.isSettling = true;
  scene.onAfterPhysicsObservable.addOnce(() => {
    if (!part.isSettling) return;
    part.isSettling = false;
    if (part.physicsBody) part.physicsBody.disablePreStep = true;
  });
}

export function playFileAnimation(object, name, play) {
  if (play) {
    partsOf(object).forEach(followAnimation);
  } else {
    for (const part of partsOf(object)) {
      if (!part.physicsBody || !part.followsAnimation) continue;
      // A held model keeps following the hand: its release looks after its own body (interaction/grab.js)
      if (part === object && object.holders > 0) part.followsAnimation = false;
      else settle(part);
    }
  }
  for (const animation of object.fileAnimations || []) {
    if (animation.name !== name && `${animation.name}_${object.objectData.id}` !== name) continue;
    if (play) {
      animation.play(true);
    } else {
      animation.stop();
      animation.reset();
    }
  }
}

const movements = []; // of what spins or orbits: { object, toStart }

function moveEachFrame(object, move, toStart) {
  movements.push({ object, toStart });
  scene.onBeforeRenderObservable.add(() => {
    if (!object.isGrabbed) move(engine.getDeltaTime() / 1000);
  });
}

function spin(object, { axis, speed = 0.5 }) {
  moveEachFrame(object, (seconds) => {
    object.rotate(BABYLON.Axis[axis], speed * SPIN_SPEED * seconds, BABYLON.Space.LOCAL);
  });
}

// Around the center object's own axis, from where the object is
function orbit(object, { centerObject, axis = "Y", orbitRadius = 2, speed = 0.01, usePeriod, period }) {
  const center = objectsById[centerObject?.id];
  if (!center) return;
  const [u, v] = ORBIT_PLANE[axis];
  const start = object.position.subtract(center.position);
  const step = usePeriod ? period : speed;
  const startAngle = Math.atan2(start[v], start[u]);
  let angle = startAngle;
  const move = (seconds) => {
    angle += step * ORBIT_SPEED * seconds;
    const offset = Vector3.Zero();
    offset[u] = Math.cos(angle) * orbitRadius * placed.scale;
    offset[v] = Math.sin(angle) * orbitRadius * placed.scale;
    offset.applyRotationQuaternionInPlace(center.rotationQuaternion || Quaternion.FromEulerVector(center.rotation));
    center.position.addToRef(offset, object.position);
  };
  moveEachFrame(object, move, () => {
    angle = startAngle;
  });
}

// What moves from the start, also after the scene was reset
export function startMovements() {
  for (const object of Object.values(objectsById)) {
    for (const { name, playing } of object.objectData.bakedAnimations || []) {
      if (playing) playFileAnimation(object, name, true);
    }
  }
  for (const { object, toStart } of movements) {
    partsOf(object).forEach(followAnimation);
    toStart?.();
  }
}

export function createMovements() {
  for (const data of sceneData.bodies) {
    const object = objectsById[data.id];
    if (!object) continue;
    for (const { type, enabled, options } of data.animations || []) {
      if (!enabled || !options) continue;
      if (type === "speenObject" && options.axis) spin(object, options);
      if (type === "orbit") orbit(object, options);
    }
  }
}
