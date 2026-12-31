/*
 * Alliance4XR export viewer: js/objects/ifc-loader.js
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Adapted from src/IfcLoader.ts of web-ifc-babylon (https://github.com/polyramus/web-ifc-babylon),
 * Copyright (c) 2020-2021 web-ifc contributors.
 * Changes: Copyright (c) 2026 Gkiosis Theodoros & Sia O.E. (Virtual Solutions).
 */

// Loads an IFC building model with web-ifc: one mesh per part, in its own colour.

let api = null;

async function startWebIfc() {
  const started = new WebIFC.IfcAPI();
  started.SetWasmPath("assets/wasm/", true);
  await started.Init();
  return started;
}

function partGeometry(modelId, expressId) {
  const geometry = api.GetGeometry(modelId, expressId);
  if (geometry.GetVertexDataSize() === 0) return null;
  // Six numbers for each vertex: its position and its normal
  const vertices = api.GetVertexArray(geometry.GetVertexData(), geometry.GetVertexDataSize());
  const count = Math.floor(vertices.length / 6);
  const data = new BABYLON.VertexData();
  data.positions = new Float32Array(count * 3);
  data.normals = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    data.positions.set(vertices.subarray(i * 6, i * 6 + 3), i * 3);
    data.normals.set(vertices.subarray(i * 6 + 3, i * 6 + 6), i * 3);
  }
  data.indices = api.GetIndexArray(geometry.GetIndexData(), geometry.GetIndexDataSize());
  return data;
}

function partMaterial(name, color, scene) {
  const material = new BABYLON.StandardMaterial(name, scene);
  material.emissiveColor = new BABYLON.Color3(color.x, color.y, color.z);
  material.alpha = color.w < 1 ? 0 : 1;
  material.backFaceCulling = false;
  material.disableLighting = true;
  material.freeze();
  return material;
}

export async function loadIfcModel(url, scene) {
  api = api || (await startWebIfc());
  const response = await fetch(url);
  const modelId = await api.OpenModel(new Uint8Array(await response.arrayBuffer()));
  // From IFC's axes (Z up) to Babylon.js's (Y up)
  await api.SetGeometryTransformation(modelId, [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, -1, 0, 0, 0, 0, -1]);
  const flatMeshes = api.LoadAllGeometry(modelId);
  const root = new BABYLON.Mesh("ifc_root", scene);
  for (let i = 0; i < flatMeshes.size(); i++) {
    const parts = flatMeshes.get(i).geometries;
    for (let j = 0; j < parts.size(); j++) {
      const part = parts.get(j);
      const geometry = partGeometry(modelId, part.geometryExpressID);
      if (!geometry) continue;
      const mesh = new BABYLON.Mesh("ifc_part", scene);
      geometry.applyToMesh(mesh);
      mesh.bakeTransformIntoVertices(BABYLON.Matrix.FromArray(part.flatTransformation));
      mesh.material = partMaterial(`ifcMat_${i}_${j}`, part.color, scene);
      mesh.parent = root;
    }
  }
  return root;
}
