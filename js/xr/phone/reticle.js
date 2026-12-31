// The green ring that shows where the scene will stand, on the surface that the phone's camera points at.

import { scene } from "../../scene/engine.js";

const { Color3, MeshBuilder, Quaternion, StandardMaterial } = BABYLON;

const GREEN = new Color3(0, 1, 0.4);

function greenMaterial(name, alpha) {
  const material = new StandardMaterial(name, scene);
  material.emissiveColor = GREEN;
  material.disableLighting = true;
  material.alpha = alpha;
  return material;
}

export function makeReticle() {
  const ring = MeshBuilder.CreateTorus("ar_reticle", { diameter: 0.2, thickness: 0.008, tessellation: 48 }, scene);
  ring.material = greenMaterial("ar_reticle_mat", 0.9);
  ring.rotationQuaternion = Quaternion.Identity();
  ring.isPickable = false;
  const dot = MeshBuilder.CreateCylinder("ar_reticle_dot", { height: 0.002, diameter: 0.04 }, scene);
  dot.material = greenMaterial("ar_dot_mat", 1);
  dot.parent = ring;
  dot.isPickable = false;
  ring.setEnabled(false);
  return ring;
}
