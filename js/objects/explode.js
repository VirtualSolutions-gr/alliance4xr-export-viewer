// Pulls a model apart: each part goes straight out from the middle of the model, and back to its place when the model is
// put together again.

import { scene } from "../scene/engine.js";
import { placed } from "../xr/phone/placed-scene.js";

const { BoundingBox, extractMinAndMaxIndexed, Matrix, Vector3 } = BABYLON;

const DURATION_MS = 800;

const apart = new WeakMap(); // the models that are apart or on their way back: { places, isExploded, observer }

export function stopExploding(model) {
  scene.onBeforeRenderObservable.remove(apart.get(model)?.observer);
  apart.delete(model);
}

export const isExploded = (model) => Boolean(apart.get(model)?.isExploded);

// The meshes of a model, and the markers of its annotations. A marker's line stays with its marker.
const partsOf = (model) =>
  model.getChildMeshes(false).filter((part) => part.getTotalVertices() > 0 && !part.parent.isAnnotation);

const positionsOf = (parts) => new Map(parts.map((part) => [part, part.position.clone()]));

const putParts = (positions) => {
  for (const [part, position] of positions) part.position = position.clone();
};

// The box round what a part draws, in the world. The part's own bounding box can be too big: the parts of a model can
// share one list of points, and then each has the box of the whole model.
function boxOf(part) {
  const points = part.getVerticesData("position");
  const used = part.getIndices();
  if (!points || !used?.length) return part.getBoundingInfo().boundingBox;
  const { minimum, maximum } = extractMinAndMaxIndexed(points, used, 0, used.length);
  return new BoundingBox(minimum, maximum, part.getWorldMatrix());
}

// How far each part goes in the world, for a model whose parts are in their places
function waysOut(model, parts, distance) {
  for (const node of model.getChildTransformNodes(false)) node.computeWorldMatrix(true);
  const boxes = parts.map(boxOf);
  const low = boxes[0].minimumWorld.clone();
  const high = boxes[0].maximumWorld.clone();
  for (const { minimumWorld, maximumWorld } of boxes) {
    low.minimizeInPlace(minimumWorld);
    high.maximizeInPlace(maximumWorld);
  }
  const middle = low.addInPlace(high).scaleInPlace(0.5);
  const wayOf = ({ centerWorld }) => {
    const way = centerWorld.subtract(middle);
    return way.length() < 1e-4 ? Vector3.Zero() : way.normalize().scaleInPlace(distance);
  };
  return new Map(parts.map((part, i) => [part, wayOf(boxes[i])]));
}

// The nearest part that this one is inside of
function partAround(part, ways) {
  let around = part.parent;
  while (around && !ways.has(around)) around = around.parent;
  return around;
}

function moveParts(state, targets, onEnd) {
  scene.onBeforeRenderObservable.remove(state.observer);
  const starts = positionsOf([...targets.keys()]);
  const startedAt = performance.now();
  state.observer = scene.onBeforeRenderObservable.add(() => {
    const time = Math.min((performance.now() - startedAt) / DURATION_MS, 1);
    const progress = 1 - (1 - time) ** 3;
    // A new position each time: a part whose matrix is frozen doesn't notice a change in the one it has
    for (const [part, target] of targets) part.position = Vector3.Lerp(starts.get(part), target, progress);
    if (time < 1) return;
    scene.onBeforeRenderObservable.remove(state.observer);
    onEnd?.();
  });
}

// Does nothing with a model that is in one piece
export function assembleModel(model) {
  const state = apart.get(model);
  if (!state) return;
  state.isExploded = false;
  moveParts(state, state.places, () => apart.delete(model));
}

// `distance`: in the metres of scene.json. A building (IFC) counts in its own metres, so its parts go less far when the
// building is shown smaller.
export function explodeModel(model, distance) {
  const parts = partsOf(model);
  if (!parts.length) return;
  const isBuilding = /\.ifc$/i.test(model.objectData.objpath || "");
  const positions = positionsOf(parts);
  const state = apart.get(model) || { places: positions };
  putParts(state.places); // for a moment, as it may be apart already
  const ways = waysOut(model, parts, distance * (isBuilding ? Math.abs(model.absoluteScaling.x) : placed.scale));
  const targets = new Map();
  for (const [part, way] of ways) {
    const around = partAround(part, ways); // goes along with that one already
    const rest = around ? way.subtract(ways.get(around)) : way;
    const toParent = Matrix.Invert(part.parent.computeWorldMatrix(true));
    targets.set(part, part.position.add(Vector3.TransformNormal(rest, toParent)));
  }
  putParts(positions);
  state.isExploded = true;
  apart.set(model, state);
  moveParts(state, targets);
}
