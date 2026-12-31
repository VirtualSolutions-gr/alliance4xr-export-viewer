// A click on an object: its video starts, and its actions run.

import { clickVideo } from "../media/video-sound.js";
import { objectOf } from "../objects/registry.js";
import { scene } from "../scene/engine.js";
import { opensPortal, session } from "../xr/session.js";
import { runActions } from "./run-actions.js";

export function clickObject(mesh) {
  const data = objectOf(mesh)?.objectData;
  if (!opensPortal(data)) clickVideo(mesh); // the portal plays its video
  if (data?.clickActions) runActions(data.clickActions);
}

export function listenForClicks() {
  scene.onPointerObservable.add(({ pickInfo }) => {
    // In AR on a phone, taps are told from double taps first (xr/phone/phone-ar.js)
    if (!session.isOnPhone && pickInfo.pickedMesh) clickObject(pickInfo.pickedMesh);
  }, BABYLON.PointerEventTypes.POINTERPICK);
}
