// The scene's objects by id. Each is a Babylon.js mesh or node that carries its entry in scene.json as `objectData`.
export const objectsById = {};

// The object that a mesh is part of
export function objectOf(mesh) {
  let node = mesh;
  while (node && !node.objectData) node = node.parent;
  return node;
}

// The object's own node and all nodes under it
export function partsOf(object) {
  return [object, ...object.getChildTransformNodes()];
}

// Whether a mesh belongs to a hidden object: it can't be grabbed, pointed at or stood on
export function isHidden(mesh) {
  const object = objectOf(mesh);
  return Boolean(object) && (object.isVisible === false || !object.isEnabled());
}
