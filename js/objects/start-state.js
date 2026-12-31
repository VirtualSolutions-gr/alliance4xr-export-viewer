// How every object stood at the start, for the Reset scene action.

import { removeBodies } from "../physics/bodies.js";
import { scene } from "../scene/engine.js";
import { placeFor, sceneScaleOf } from "../xr/phone/placed-scene.js";
import { stopExploding } from "./explode.js";
import { objectOf, objectsById, partsOf } from "./registry.js";

const starts = new Map(); // object -> { data: what actions change in its entry of scene.json, nodes: its parts }

function stateOf(node) {
  const { morphTargetManager: morphs } = node;
  return {
    node,
    isVisible: node.isVisible,
    position: node.position.clone(),
    scaling: node.scaling.clone(),
    rotation: node.rotation.clone(),
    rotationQuaternion: node.rotationQuaternion?.clone() || null,
    influences: Array.from({ length: morphs?.numTargets || 0 }, (_influence, i) => morphs.getTarget(i).influence),
  };
}

export function rememberStart(object) {
  const { position, rotation, isthrowable, isgrabbable, isStaticObject } = object.objectData;
  starts.set(object, {
    data: { position: { ...position }, rotation: { ...rotation }, isthrowable, isgrabbable, isStaticObject },
    // Not what else is in a group
    nodes: partsOf(object)
      .filter((node) => objectOf(node) === object)
      .map(stateOf),
  });
}

export const rememberStarts = () => Object.values(objectsById).forEach(rememberStart);

// The object's own place, rotation and size at the start
export const startOf = (object) => starts.get(object)?.nodes[0];

function putNodeAtStart({ node, isVisible, position, scaling, rotation, rotationQuaternion, influences }) {
  node.isSettling = node.followsAnimation = node.hasBodyBehind = node.isFrozenOnRelease = false;
  node.unfreezeWorldMatrix();
  node.isVisible = isVisible;
  node.position.copyFrom(placeFor(node, position));
  node.scaling.copyFrom(scaling).scaleInPlace(sceneScaleOf(node));
  node.rotationQuaternion = rotationQuaternion?.clone() || null;
  if (!rotationQuaternion) node.rotation.copyFrom(rotation);
  influences.forEach((influence, i) => {
    node.morphTargetManager.getTarget(i).influence = influence;
  });
  node.computeWorldMatrix(true);
}

// Whatever moved the object or holds it. Its bodies go: they are made anew where it stands then.
function putAtStart(object, { data, nodes }) {
  scene.stopAnimation(object);
  for (const animation of object.fileAnimations || []) animation.stop();
  stopExploding(object);
  object.light?.setEnabled(false);
  object.isGrabbed = false;
  object.holders = 0;
  Object.assign(object.objectData, data, { position: { ...data.position }, rotation: { ...data.rotation } });
  removeBodies(object);
  nodes.forEach(putNodeAtStart);
}

export function putAllAtStart() {
  for (const [object, start] of starts) putAtStart(object, start);
}
