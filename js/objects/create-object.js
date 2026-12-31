// Makes one object of scene.json: a shape, a model, a panel's base, a group or the scoreboard's plane.

import { showOwnMedia } from "../media/object-media.js";
import { scene } from "../scene/engine.js";
import { makeMaterial } from "./materials.js";
import { loadModel } from "./models.js";
import { objectsById } from "./registry.js";
import { setScale } from "./scale.js";

const { MeshBuilder } = BABYLON;

function colored(mesh, { id, color, opacity }) {
  mesh.material = makeMaterial(`mat_${id}`, color, opacity);
  return mesh;
}

const CREATE = {
  box: (data) => colored(MeshBuilder.CreateBox(`box_${data.id}`, { size: 1 }, scene), data),

  sphere: (data) =>
    colored(MeshBuilder.CreateSphere(`sphere_${data.id}`, { segments: data.segments || 32, diameter: 1 }, scene), data),

  cylinder: (data) =>
    colored(MeshBuilder.CreateCylinder(`cyl_${data.id}`, data.cylinder || { height: 1, diameter: 1 }, scene), data),

  group: (data) => new BABYLON.TransformNode(`group_${data.id}`, scene),

  // Its rows are made in panels/info-panels.js
  info: (data) => new BABYLON.TransformNode(`info_${data.id}`, scene),

  // Its text is made in games/scoreboard.js
  scorepanel: (data) => MeshBuilder.CreatePlane(`score_${data.id}`, { width: 1.5, height: 2 }, scene),

  async "3dobject"(data) {
    try {
      return await loadModel(data);
    } catch (error) {
      console.warn("This model didn't load:", data.objpath, error);
      return null;
    }
  },
};

function place(object, data) {
  const { type, position, rotation, scale, informationData } = data;
  object.position.set(position.x, position.y, position.z);
  object.rotationQuaternion = null; // one from the model's file would overrule the rotation
  // A panel's board lies flat on its back: it stands up when it has no rotation of its own
  const { x = type === "info" ? -Math.PI / 2 : 0, y = 0, z = 0 } = rotation;
  object.rotation.set(x, y, z);
  // A panel with rows is as wide and as tall as its width says
  const width = scale.x || 1;
  setScale(object, type === "info" && informationData?.length ? { x: width, y: width, z: width } : scale);
  object.parent = objectsById[data.group] || null;
}

export async function createObject(data) {
  const object = await CREATE[data.type]?.(data);
  if (!object) return;
  objectsById[data.id] = object;
  object.objectData = data;
  if (data.visibleState === false) object.isVisible = false; // already now: its video isn't heard while the rest loads
  if (data.selecedPano?.showPano && object instanceof BABYLON.AbstractMesh && !object.isSplat) {
    showOwnMedia(data, object);
  }
  place(object, data);
}
