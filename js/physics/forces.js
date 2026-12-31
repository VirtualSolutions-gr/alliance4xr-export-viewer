// The forces of the objects: each moves everything loose around the place where its object belongs.
//
// They are as strong as those of Babylon.js' own PhysicsHelper. That one never moves models (their root has no vertices of
// its own), turns every vortex round the middle of the world, and doesn't know a scene that is shown small in AR.

import { objectsById } from "../objects/registry.js";
import { engine, hasPhysics, scene } from "../scene/engine.js";
import { homeInWorld, placed } from "../xr/phone/placed-scene.js";
import { dynamicObjects, middleOf } from "./bodies.js";

const { PhysicsMotionType, Vector3 } = BABYLON;

// The `type` of a force in scene.json
const IMPULSE = 1;
const EXPLOSION = 2;
const FIELD = 3;
const UPDRAFT = 4;
const VORTEX = 5;

const EXPLOSION_TIME = 1 / 60; // seconds

const working = new Map(); // the forces that go on or repeat: { source, force, time }, in seconds since they started

// Each gives the force on something at `place`, seen from the source and in the metres of scene.json

const falloffOf = ({ falloff, radius }, place) => (falloff === "Constant" ? 1 : 1 - place.length() / radius);

const away = (force, place) => place.scale(force.strength * falloffOf(force, place));

const towards = (force, place) => away(force, place).negate();

const upwards = ({ strength, height }, { x, y, z }) => new Vector3(-x, height - y, -z).scaleInPlace(strength);

// Pulls in what is far from the middle, and turns the rest round it
function around({ strength, height, radius }, place) {
  const { x, z } = place;
  const distance = Math.hypot(x, z);
  const out = place.normalizeToNew();
  if (distance > 0.7 * radius) return out.multiplyByFloats(-5, -0.02, -5).scaleInPlace(strength);
  const round = new Vector3(z, 0, -x).scaleInPlace(1 / (distance || 1));
  const push = round.addInPlace(out).scaleInPlace(0.5);
  push.y = 0.02 * height;
  return push.scaleInPlace(strength);
}

const inSphere = ({ radius }, place) => place.length() <= radius;

const inColumn = ({ radius, height }, { x, y, z }) =>
  Math.abs(x) <= radius && Math.abs(z) <= radius && y >= 0 && y <= height;

const FORCES = {
  [IMPULSE]: { reaches: inSphere, pushOn: away },
  [EXPLOSION]: { reaches: inSphere, pushOn: away },
  [FIELD]: { reaches: inSphere, pushOn: towards },
  [UPDRAFT]: { reaches: inColumn, pushOn: upwards },
  [VORTEX]: { reaches: inColumn, pushOn: around },
};

function moveLooseObjects(source, force, seconds) {
  const { reaches, pushOn } = FORCES[force.type];
  const origin = homeInWorld(source);
  for (const object of dynamicObjects) {
    const { physicsBody: body } = object;
    if (body?.getMotionType() !== PhysicsMotionType.DYNAMIC) continue; // held, or in its place
    const middle = middleOf(object);
    const place = middle.subtract(origin).scaleInPlace(1 / placed.scale);
    if (reaches(force, place)) body.applyImpulse(pushOn(force, place).scaleInPlace(seconds), middle);
  }
}

const isBlast = ({ type }) => type === IMPULSE || type === EXPLOSION;

function blast(source, force) {
  const seconds = force.type === EXPLOSION ? EXPLOSION_TIME : 1;
  // Things fall as fast in a scene shown small. With this speed they still go as far in the scene.
  moveLooseObjects(source, force, seconds * Math.sqrt(placed.scale));
}

// Starts a force or stops it. An impulse or an explosion works every time; the others go on until their
// timeout, or until they are used again.
export function useForce(source, force) {
  if (!hasPhysics || !FORCES[force.type]) return;
  const key = `${source.objectData.id} ${force.id ?? force.type}`;
  const wasWorking = working.delete(key);
  if (isBlast(force)) {
    if (wasWorking && !force.enabled) return; // it stops repeating
    blast(source, force);
    if (!force.enabled || !(force.replay > 0)) return;
  } else if (wasWorking || (force.type === FIELD && !force.enabled)) {
    return;
  }
  working.set(key, { source, force, time: 0 });
}

function work(seconds) {
  for (const [key, entry] of working) {
    const { source, force } = entry;
    const { replay, timeout = 0 } = force;
    entry.time += seconds;
    if (isBlast(force)) {
      if (entry.time < replay) continue;
      entry.time = 0;
      blast(source, force);
    } else if (timeout > 0 && entry.time > timeout) {
      working.delete(key);
    } else {
      moveLooseObjects(source, force, seconds);
    }
  }
}

// Those that work from the start, and no others
export function startForces() {
  working.clear();
  for (const source of Object.values(objectsById)) {
    for (const force of source.objectData.physics?.forces || []) {
      if (force.enabled) useForce(source, force);
    }
  }
}

if (hasPhysics) {
  scene.onBeforePhysicsObservable.add(() => {
    const step = scene.getPhysicsEngine().getSubTimeStep() || Math.min(engine.getDeltaTime(), 100);
    work(step / 1000);
  });
}
