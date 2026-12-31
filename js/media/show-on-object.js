// A panel's button can show an image or a video on a box, sphere or cylinder, stretched over its faces: a flat box makes
// a screen. The same button again brings back the object's own look, and another button's media replaces it.

import { objectsById } from "../objects/registry.js";
import { pictureReadsRight } from "../objects/orientation.js";
import { setOpenedBy } from "../panels/button-marks.js";
import { isVideoFile } from "./files.js";
import { pictureMaterial, showOwnMedia } from "./object-media.js";
import { removeVideoFrom, showVideoOn } from "./object-video.js";
import { startVideo } from "./video-sound.js";

const SHAPES = ["box", "sphere", "cylinder"];

const shown = new Map(); // object -> { opener, ownMaterial: null when it was its own video, picture }

const viewOf = (object) => `media:${object.objectData.id}`;

function hasOwnVideo({ selecedPano }) {
  return Boolean(selecedPano?.showPano) && isVideoFile(selecedPano.pano?.localPath || "");
}

function ownMaterialOf(object) {
  if (shown.has(object)) return shown.get(object).ownMaterial;
  return hasOwnVideo(object.objectData) ? null : object.material;
}

function removeMedia(object) {
  removeVideoFrom(object.objectData.id);
  shown.get(object)?.picture?.dispose(false, true);
}

function restore(object) {
  const { ownMaterial } = shown.get(object);
  removeMedia(object);
  shown.delete(object);
  setOpenedBy(viewOf(object));
  if (ownMaterial) object.material = ownMaterial;
  else showOwnMedia(object.objectData, object);
}

export function restoreObjects() {
  for (const object of [...shown.keys()]) restore(object);
}

function show(object, { localPath, isVideo }, opener) {
  const { id, type, opacity } = object.objectData;
  const ownMaterial = ownMaterialOf(object);
  removeMedia(object);

  const media = { opener, ownMaterial, picture: null };
  shown.set(object, media);
  const onMissing = () => {
    if (shown.get(object) === media) restore(object);
  };
  if (isVideo) {
    const turn = type === "sphere" ? Math.PI : 0;
    showVideoOn(id, object, localPath, { opacity, turn, selfLit: true, soundOn: true, onMissing });
    startVideo(id);
  } else {
    const material = pictureMaterial(`shownImage_${id}`, localPath, pictureReadsRight(type), opacity, () => {
      console.warn("This image didn't load:", localPath);
      onMissing();
    });
    material.disableLighting = true;
    material.emissiveColor = BABYLON.Color3.White(); // shows it as it is, without the scene's light
    object.material = material;
    media.picture = material;
  }
  setOpenedBy(viewOf(object), opener);
}

export function toggleMediaOnObject({ id, targetObjectId, data = [] }, button) {
  const object = objectsById[targetObjectId];
  const [media] = data;
  if (!media?.localPath || !SHAPES.includes(object?.objectData.type)) return;
  const opener = button?.buttonId ?? `action:${id}`;
  if (shown.get(object)?.opener === opener) restore(object);
  else show(object, media, opener);
}
