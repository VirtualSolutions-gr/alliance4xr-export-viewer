// Parts that snap into their place. When all parts of a collection are in place, its actions run.

import { runActions } from "../actions/run-actions.js";
import { objectsById } from "../objects/registry.js";
import { addDynamicBody, removeBodies } from "../physics/bodies.js";
import { scene } from "../scene/engine.js";
import { sceneData } from "../scene/scene-data.js";
import { keepPlace, placed, placeFor, sceneScaleOf, toRoom } from "../xr/phone/placed-scene.js";

const { Matrix, Vector3 } = BABYLON;

const REACH = 0.3; // metres in the scene, whatever size it is shown in

const RIDE_GAP = 0.1; // metres: parts that hang together need not touch exactly

const snaps = []; // { object, start, position, rotation, collection, isInPlace }
const complete = new Set(); // the ids of the collections whose parts are all in place

const positionOf = ({ x, y, z }) => new Vector3(x, y, z);

function isInReach({ object, position }) {
  return Vector3.Distance(object.getAbsolutePosition(), toRoom(positionOf(position))) <= REACH * placed.scale;
}

function canSnap(snap) {
  return isInReach(snap) && (snap.collection.prerequisites || []).every((id) => complete.has(id));
}

function checkCollection({ id, actionEnabled, action }) {
  const isComplete = snaps.every((snap) => snap.collection.id !== id || snap.isInPlace);
  if (!isComplete || complete.has(id)) return;
  complete.add(id);
  if (actionEnabled && action?.syncactions) runActions(action.syncactions);
}

function putInPlace(snap) {
  const { object, position, rotation, collection } = snap;
  removeBodies(object); // physics would push it away
  object.position.copyFrom(placeFor(object, position));
  keepPlace(object, position, rotation);
  if (rotation) {
    object.rotationQuaternion = null;
    object.rotation.set(rotation.x, rotation.y, rotation.z);
  }
  object.computeWorldMatrix(true);
  object.freezeWorldMatrix();
  // The parts of a static model are frozen one by one: from here on they follow the model
  for (const part of object.getChildTransformNodes()) {
    part.isFrozenOnRelease = false;
    part.unfreezeWorldMatrix();
  }
  Object.assign(object.objectData, { isthrowable: false, isgrabbable: true, isStaticObject: false });
  snap.isInPlace = true;
  checkCollection(collection);
}

function takeOut(snap) {
  const { object, collection } = snap;
  const { objectData } = object;
  Object.assign(objectData, { isthrowable: true, isgrabbable: false, isStaticObject: false });
  keepPlace(object, objectData.position, objectData.rotation); // like everything loose, it goes back there on a resize
  snap.isInPlace = false;
  complete.delete(collection.id);
  if (!object.physicsBody) addDynamicBody(object);
}

// For an object that is let go. True when it is in its place.
export function snapOnRelease(object) {
  for (const snap of snaps) {
    if (snap.object !== object) continue;
    if (snap.isInPlace ? isInReach(snap) : canSnap(snap)) {
      putInPlace(snap);
      return true;
    }
    if (snap.isInPlace) {
      takeOut(snap);
      return false;
    }
  }
  return false;
}

// The parts in place that stand on an object or touch it, and those on these again
export function snappedOnto(object) {
  const boxOf = (node) => node.getHierarchyBoundingVectors(true, (mesh) => !mesh.isAnnotation);
  const gap = RIDE_GAP * placed.scale;
  const touch = (a, b) => ["x", "y", "z"].every((k) => a.min[k] - gap <= b.max[k] && b.min[k] - gap <= a.max[k]);
  const others = new Set(snaps.filter((snap) => snap.isInPlace && snap.object !== object));
  const found = [];
  const carriers = [boxOf(object)];
  for (const carrier of carriers) {
    for (const snap of others) {
      const box = boxOf(snap.object);
      if (!touch(carrier, box)) continue;
      others.delete(snap);
      found.push(snap);
      carriers.push(box);
    }
  }
  return found;
}

// A part's place goes this way, given in world coordinates, with what the part is snapped onto. Returns where the part
// has to go.
export function moveSnapPlace(snap, way) {
  const { object, position } = snap;
  const { parent } = object;
  const step = parent ? Vector3.TransformNormal(way, Matrix.Invert(parent.getWorldMatrix())) : way;
  const moved = object.position.subtract(placeFor(object, position)); // by a move that is still under way
  snap.position = positionOf(position).add(step.add(moved).scaleInPlace(1 / sceneScaleOf(object)));
  return placeFor(object, snap.position);
}

// The part has arrived there, unless it was taken off on the way
export function settleSnap({ object, position, rotation, isInPlace }) {
  if (!isInPlace || object.isGrabbed) return;
  object.position.copyFrom(placeFor(object, position));
  keepPlace(object, position, rotation);
  object.freezeWorldMatrix();
}

export function restartSnapping() {
  for (const snap of snaps) Object.assign(snap, { position: snap.start, isInPlace: false });
  complete.clear();
}

export function startSnapping() {
  for (const collection of sceneData.snapCollections || []) {
    for (const { id, position, rotation } of collection.objects || []) {
      const object = objectsById[id];
      if (object) snaps.push({ object, start: position, position, rotation, collection, isInPlace: false });
    }
  }
  if (!snaps.length) return;
  // For objects that are thrown, or fall, into their place
  scene.onBeforeRenderObservable.add(() => {
    for (const snap of snaps) {
      if (!snap.isInPlace && !snap.object.isGrabbed && canSnap(snap)) putInPlace(snap);
    }
  });
}
