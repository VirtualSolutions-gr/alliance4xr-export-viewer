// Models and pictures the right way round.
//
// Objects without `unmirrored` in scene.json keep the mirrored look that older scenes were made with: a GLB model
// without the turn that the glTF loader gives it, and a picture loaded upside down and turned half round.

import { scene } from "../scene/engine.js";

// Moves the glTF loader's turn (a half turn and z scale -1) from the model's root to a node between the root and its
// parts, so that it stays when the root gets the object's own rotation and scale
export function keepLoaderTurn(root) {
  const quaternion = root.rotationQuaternion;
  const isTurned = quaternion ? Math.abs(quaternion.w) < 1 - 1e-6 : !root.rotation.equalsToFloats(0, 0, 0);
  if (!isTurned && root.scaling.equalsToFloats(1, 1, 1)) return; // OBJ, STL: the loader turned nothing
  const node = new BABYLON.TransformNode(`${root.name}_asInFile`, scene);
  if (quaternion) node.rotationQuaternion = quaternion.clone();
  else node.rotation.copyFrom(root.rotation);
  node.scaling.copyFrom(root.scaling);
  for (const child of root.getChildren()) child.parent = node;
  node.parent = root;
}

// How a picture reads right from outside: as it is on boxes (on their front; the other faces turn it), turned half
// round on spheres, upside down and turned half round on cylinders
export function pictureReadsRight(type) {
  if (type === "cylinder") return { invertY: false, wAng: Math.PI };
  return { invertY: true, wAng: type === "sphere" ? Math.PI : 0 };
}

export function ownPictureLayout(data) {
  return data.selecedPano.unmirrored ? pictureReadsRight(data.type) : { invertY: false, wAng: Math.PI };
}
