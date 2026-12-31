// A 360° image or video that a panel's button opens all around the viewer. The same button closes it again, and another
// one replaces it.

import { setOpenedBy } from "../panels/button-marks.js";
import { scene } from "../scene/engine.js";
import { showStage } from "../scene/stage.js";
import { is360Video, isVideoFile } from "./files.js";
import { closePortalSound, openPortalSound } from "./video-sound.js";

let view = null; // { key, panelId, sphere }

function videoTexture(url) {
  const options = { autoPlay: true, loop: true, muted: true };
  const { BILINEAR_SAMPLINGMODE } = BABYLON.Texture;
  const texture = new BABYLON.VideoTexture("view360Video", [url], scene, false, false, BILINEAR_SAMPLINGMODE, options);
  texture.video.playsInline = true;
  return texture;
}

export function close360View() {
  if (!view) return;
  view.sphere.dispose(false, true); // with its texture, so a video stops loading
  closePortalSound(view.panelId);
  view = null;
  showStage("view360", true);
  setOpenedBy("view360");
}

export function toggle360View(pano, { buttonId, panelId, mesh }) {
  const key = `${buttonId}:${pano.id}`;
  const isSame = view?.key === key;
  close360View();
  if (isSame) return;

  const url = pano.localPath;
  const isVideo = is360Video(pano) || isVideoFile(url);
  const texture = isVideo ? videoTexture(url) : new BABYLON.Texture(url, scene);
  texture.uAng = Math.PI;
  const material = new BABYLON.StandardMaterial("view360Mat", scene);
  material.disableLighting = true;
  material.backFaceCulling = false;
  material.emissiveTexture = texture;
  const sphere = BABYLON.MeshBuilder.CreateSphere("view360", { segments: 32, diameter: 1000 }, scene);
  sphere.flipFaces(true);
  sphere.isPickable = false;
  sphere.material = material;

  view = { key, panelId, sphere };
  showStage("view360", false);
  if (isVideo) openPortalSound(panelId, mesh, { load: () => texture.video });
  setOpenedBy("view360", buttonId);
}
