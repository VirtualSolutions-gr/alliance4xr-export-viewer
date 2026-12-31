// Where the scene's objects are, and a first view that shows them all.

import { objectOf, objectsById } from "../objects/registry.js";
import { camera, scene } from "./engine.js";
import { fitFloor, isStage } from "./stage.js";

const { Ray, Vector3 } = BABYLON;

const AXES = [
  [0, -1, 0],
  [0, 1, 0],
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, 1],
  [0, 0, -1],
];
const CORNERS = [1, -1].flatMap((x) => [1, -1].flatMap((y) => [1, -1].map((z) => [x, y, z])));
const OPEN_SPACE = 10; // metres of it between the objects and a sky around them

const isShown = (mesh) => mesh.isVisible !== false && !mesh.isAnnotation;
const hasSurface = (mesh) => mesh instanceof BABYLON.AbstractMesh && mesh.getTotalVertices() > 0;

function boundsOf(meshes) {
  let min = new Vector3(Infinity, Infinity, Infinity);
  let max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const mesh of meshes) {
    mesh.computeWorldMatrix(true);
    const { minimumWorld, maximumWorld } = mesh.getBoundingInfo().boundingBox;
    min = Vector3.Minimize(min, minimumWorld);
    max = Vector3.Maximize(max, maximumWorld);
  }
  return { min, max };
}

// The corners of all that can be seen, or null. Splats have no usable size.
export function getSceneBounds() {
  const { min, max } = boundsOf(
    scene.meshes.filter(
      (mesh) => objectOf(mesh) && mesh.isVisible && !mesh.isSplat && !mesh.isAnnotation && hasSurface(mesh)
    )
  );
  return min.x <= max.x ? { min, max } : null;
}

// How far a ray from the middle of a box goes before it leaves the box, `half` as wide, high and deep
function distanceOut(direction, half) {
  const sides = ["x", "y", "z"].filter((axis) => Math.abs(direction[axis]) > 1e-6);
  return Math.min(...sides.map((axis) => half[axis] / Math.abs(direction[axis])));
}

function contains(outer, inner) {
  return ["x", "y", "z"].every((axis) => outer.min[axis] <= inner.min[axis] && outer.max[axis] >= inner.max[axis]);
}

// How far away a model is that surrounds the box on all sides with open space between, or null
function distanceToSky(model, { min, max }) {
  const meshes = new Set([model, ...model.getChildMeshes()].filter((mesh) => isShown(mesh) && hasSurface(mesh)));
  const middle = Vector3.Center(min, max);
  const half = max.subtract(min).scaleInPlace(0.5);
  const look = (direction, length, stopAtFirst) =>
    scene.pickWithRay(new Ray(middle, direction, length), (mesh) => meshes.has(mesh), stopAtFirst);

  let nearest = Infinity;
  for (const ray of [...AXES, ...CORNERS]) {
    const direction = Vector3.FromArray(ray).normalize();
    const openSpace = AXES.includes(ray) ? OPEN_SPACE : 0;
    if (look(direction, distanceOut(direction, half) + openSpace, true)?.hit) return null;
    const sky = look(direction, 1e7, false);
    if (!sky?.hit) return null;
    nearest = Math.min(nearest, sky.distance);
  }
  return nearest;
}

// A model can be the sky around the others, such as a ball with a panorama on its inside. The first view is then of
// what is in it, from inside it. Gives those models, and how far the nearest is from the middle of the objects.
function findSkies() {
  const parts = Object.values(objectsById)
    .filter((object) => !object.parent && !object.isSplat)
    .map((object) => ({ object, ...object.getHierarchyBoundingVectors(true, isShown) }))
    .filter(({ min, max }) => min.x <= max.x);
  const skies = new Set();
  let reach = Infinity;
  for (const part of parts) {
    const others = parts.filter((other) => other !== part);
    if (!others.length) break;
    const inside = {
      min: others.map(({ min }) => min).reduce((a, b) => Vector3.Minimize(a, b)),
      max: others.map(({ max }) => max).reduce((a, b) => Vector3.Maximize(a, b)),
    };
    const distance = contains(part, inside) ? distanceToSky(part.object, inside) : null;
    if (distance === null) continue;
    skies.add(part.object);
    reach = Math.min(reach, distance);
  }
  return { skies, reach };
}

function outermostObjectOf(mesh) {
  const object = objectOf(mesh);
  return object?.parent ? outermostObjectOf(object.parent) : object;
}

// Babylon.js draws a splat through a helper mesh that is 8 m wide, whatever the splat's own size
function isHelperOfHiddenSplat(mesh) {
  return Object.values(objectsById).some(
    (object) => object.isSplat && !object.isVisible && mesh.name.startsWith(`${object.name}_cameraMesh_`)
  );
}

export function frameScene() {
  const { skies, reach } = findSkies();
  const shown = scene.meshes.filter(
    (mesh) => mesh.isVisible && !isStage(mesh) && !skies.has(outermostObjectOf(mesh)) && !isHelperOfHiddenSplat(mesh)
  );
  if (shown.length) {
    const { min, max } = boundsOf(shown);
    camera.setTarget(Vector3.Center(min, max));
    camera.alpha = -Math.PI / 2;
    camera.beta = Math.PI / 3;
    camera.radius = Math.min((Vector3.Distance(min, max) / 2) * 2.5, reach * 0.9);
  }
  camera.storeState();
  const { min, max } = boundsOf(shown.filter((mesh) => objectOf(mesh) && !mesh.isAnnotation && hasSurface(mesh)));
  if (min.x <= max.x) fitFloor(min, max);
}
