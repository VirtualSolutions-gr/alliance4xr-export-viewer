// The scene as it stands in the room in AR on a phone: everything in it hangs under one node, at the place that was
// tapped, in its real size or small.

import { objectsById, partsOf } from "../../objects/registry.js";
import { strands } from "../../objects/ropes.js";
import { startOf } from "../../objects/start-state.js";
import { getSceneBounds } from "../../scene/framing.js";
import { scene } from "../../scene/engine.js";

const { Vector3 } = BABYLON;

const SMALL_SIZE = 0.4; // metres

export const placed = {
  root: null, // the node, from the first placement until AR ends
  origin: null, // the point of the scene that stands at the node
  scale: 1,
  isShown: false, // not while the viewer picks a place
};

let nodes = []; // what hangs under it: { node, before: its own position, rotation … , place: seen from the origin }

const isRoot = (object) => !object.parent || object.parent === placed.root;

// What the scene is made of, without what is inside something else
export function sceneNodes() {
  return [...Object.values(objectsById).filter(isRoot), ...strands];
}

// A point of scene.json, seen from the node that the scene hangs under
function toPlacedScene(point) {
  return placed.root ? point.subtract(placed.origin).scaleInPlace(placed.scale) : point;
}

// Where a point of scene.json is now
export function toRoom(point) {
  return placed.root ? Vector3.TransformCoordinates(toPlacedScene(point), placed.root.getWorldMatrix()) : point;
}

// A place in scene.json for this object, seen from what the object is in
export function placeFor(object, { x, y, z }) {
  const place = new Vector3(x, y, z);
  return isRoot(object) ? toPlacedScene(place) : place;
}

// The size in which the scene around an object is shown
export function sceneScaleOf(object) {
  return isRoot(object) ? placed.scale : 1;
}

// Where an object belongs
export function homeOf(object) {
  return placeFor(object, object.objectData.position);
}

// The same in world coordinates
export function homeInWorld(object) {
  const home = homeOf(object);
  return object.parent ? Vector3.TransformCoordinates(home, object.parent.getWorldMatrix()) : home;
}

// This object got a new place in the scene: it stays there when the scene is resized, and after AR
export function keepPlace(object, { x, y, z }, rotation) {
  const hanging = nodes.find(({ node }) => node === object);
  if (!hanging) return;
  const { before } = hanging;
  before.position.set(x, y, z);
  hanging.place = before.position.subtract(placed.origin);
  if (!rotation) return;
  before.rotationQuaternion = null;
  before.rotation.set(rotation.x, rotation.y, rotation.z);
}

// The same for a new size
export function keepScale(object, scale) {
  nodes.find(({ node }) => node === object)?.before.scaling.copyFrom(scale);
}

// After a reset, everything belongs where it was at the start
export function restartPlaces() {
  for (const { node, before } of nodes) {
    const start = startOf(node);
    if (!start) continue; // a line or a rope
    keepPlace(node, start.position);
    keepScale(node, start.scaling);
    before.rotationQuaternion = start.rotationQuaternion?.clone() || null;
    before.rotation = start.rotation.clone();
  }
}

export function smallScale() {
  const bounds = getSceneBounds();
  const longest = bounds ? Math.max(...bounds.max.subtract(bounds.min).asArray()) : 0;
  return longest > 0 ? BABYLON.Scalar.Clamp(SMALL_SIZE / longest, 0.01, 2) : 0.15;
}

function unfreeze(node) {
  const frozen = partsOf(node).filter((part) => part.isWorldMatrixFrozen);
  for (const part of frozen) part.unfreezeWorldMatrix();
  return frozen;
}

// Puts the scene under its node, with the middle of its floor at `point`
export function hangScene(point) {
  const bounds = getSceneBounds();
  const middle = bounds ? Vector3.Center(bounds.min, bounds.max) : Vector3.Zero();
  const origin = new Vector3(middle.x, bounds ? bounds.min.y : 0, middle.z);
  const root = new BABYLON.TransformNode("arRoot", scene);
  root.position.copyFrom(point);

  nodes = sceneNodes().map((node) => {
    const before = {
      position: node.position.clone(),
      rotation: node.rotation.clone(),
      rotationQuaternion: node.rotationQuaternion?.clone() || null,
      scaling: node.scaling.clone(),
    };
    const frozen = unfreeze(node);
    node.parent = root;
    return { node, before, frozen, place: before.position.subtract(origin) };
  });
  Object.assign(placed, { root, origin, scale: 1 });
}

// Everything back to where it starts in the scene, in this size
export function resizeScene(scale) {
  placed.scale = scale;
  for (const { node, before, place } of nodes) {
    unfreeze(node);
    node.position.copyFrom(place).scaleInPlace(scale);
    node.scaling.copyFrom(before.scaling).scaleInPlace(scale);
    node.rotationQuaternion = before.rotationQuaternion?.clone() || null;
    node.rotation.copyFrom(before.rotation);
    node.computeWorldMatrix(true);
  }
}

// Everything back to how it was before AR
export function unhangScene() {
  for (const { node, before, frozen } of nodes) {
    unfreeze(node);
    node.parent = null;
    node.position.copyFrom(before.position);
    node.scaling.copyFrom(before.scaling);
    node.rotationQuaternion = before.rotationQuaternion;
    node.rotation.copyFrom(before.rotation);
    for (const part of frozen) part.freezeWorldMatrix();
  }
  nodes = [];
  placed.root?.dispose();
  Object.assign(placed, { root: null, origin: null, scale: 1, isShown: false });
}
