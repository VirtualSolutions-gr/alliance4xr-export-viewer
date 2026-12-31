// The picture or video that an object shows on its surface.

import { ownPictureLayout } from "../objects/orientation.js";
import { scene } from "../scene/engine.js";
import { fresh } from "../scene/scene-data.js";
import { is360Video, isVideoFile } from "./files.js";
import { showVideoOn } from "./object-video.js";

// `layout`: which way round it reads right (objects/orientation.js)
export function pictureMaterial(name, url, { invertY, wAng }, opacity, onError) {
  const { StandardMaterial, Texture } = BABYLON;
  const material = new StandardMaterial(name, scene);
  const picture = new Texture(url, scene, false, invertY, Texture.BILINEAR_SAMPLINGMODE, null, onError);
  picture.wAng = wAng;
  material.diffuseTexture = picture;
  material.backFaceCulling = false;
  if (opacity < 1) material.alpha = opacity;
  return material;
}

export function showOwnMedia(data, mesh) {
  const { id, opacity, selecedPano } = data;
  const { pano, muted } = selecedPano;
  if (!pano?.localPath) return;
  if (isVideoFile(pano.localPath)) {
    const options = { opacity, is360: is360Video(pano), soundOn: muted === false };
    showVideoOn(id, mesh, fresh(pano.localPath), options);
  } else {
    mesh.material = pictureMaterial(`imgMat_${id}`, fresh(pano.localPath), ownPictureLayout(data), opacity);
  }
}
