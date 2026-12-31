// Colours and plain materials.

import { scene } from "../scene/engine.js";

// "#4f8bb8" or "#48b"; white when there is no colour
export function toColor(hex) {
  if (!hex) return BABYLON.Color3.White();
  const digits = hex.replace("#", "");
  const full = digits.length === 3 ? [...digits].map((digit) => digit + digit).join("") : digits;
  return BABYLON.Color3.FromHexString(`#${full}`);
}

export function makeMaterial(name, color, opacity) {
  const material = new BABYLON.StandardMaterial(name, scene);
  material.diffuseColor = toColor(color);
  material.specularColor = new BABYLON.Color3(0.1, 0.1, 0.1);
  material.backFaceCulling = false;
  if (opacity < 1) {
    material.alpha = opacity;
    material.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND;
  }
  return material;
}
