// Loads the file of a 3D object: glTF (.glb, .gltf), OBJ, STL, IFC, or a Gaussian splat (.ply, .splat).

import { scene } from "../scene/engine.js";
import { fresh } from "../scene/scene-data.js";
import { loadIfcModel } from "./ifc-loader.js";
import { keepLoaderTurn } from "./orientation.js";
import { loadSplat } from "./splats.js";

// The loader gives an OBJ file without normals, texture coordinates or colours empty lists of them, which crash WebGL
function repairVertices(mesh) {
  if (!mesh.getTotalVertices()) return;
  for (const kind of mesh.getVerticesDataKinds()) {
    if (!mesh.getVerticesData(kind)?.length) mesh.removeVerticesData(kind);
  }
  if (mesh.isVerticesDataPresent("normal")) return;
  const normals = [];
  BABYLON.VertexData.ComputeNormals(mesh.getVerticesData("position"), mesh.getIndices(), normals);
  mesh.setVerticesData("normal", normals);
}

async function loadMeshFile(data, extension) {
  const slash = data.objpath.lastIndexOf("/") + 1;
  const folder = data.objpath.slice(0, slash);
  const file = fresh(data.objpath.slice(slash));
  const { meshes, animationGroups } = await BABYLON.SceneLoader.ImportMeshAsync(
    "",
    folder,
    file,
    scene,
    null,
    `.${extension}`
  );
  const [root, ...parts] = meshes;
  if (!root) return null;

  for (const part of parts) {
    if (!part.parent) part.parent = root;
  }
  if (extension === "obj") meshes.forEach(repairVertices);
  if (data.unmirrored) keepLoaderTurn(root);
  if (data.opacity < 1) {
    for (const mesh of meshes) {
      if (mesh.material) mesh.material.alpha = data.opacity;
    }
  }

  root.fileAnimations = animationGroups;
  for (const animation of animationGroups) animation.pause(); // until objects/animations.js plays them
  return root;
}

export async function loadModel(data) {
  const extension = data.objpath.split(".").pop().toLowerCase();
  if (extension === "ifc") return loadIfcModel(fresh(data.objpath), scene);
  if (extension === "splat" || extension === "ply") return loadSplat(data);
  return loadMeshFile(data, extension);
}
