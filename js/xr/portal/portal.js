// Portals, in AR only: a door that opens beside the viewer onto a 360° picture or video, and that they can walk through.
// An object with "Open with portal" opens one when it is selected, and so does a panel's button that is set to. A round
// X by the door closes it.

import { drawButton, makeRoundButton, buttonSizeAt, WHITE } from "../../media/round-button.js";
import { is360Video, isVideoFile } from "../../media/files.js";
import { closePortalSound, openPortalSound } from "../../media/video-sound.js";
import { objectOf, objectsById } from "../../objects/registry.js";
import { setOpenedBy } from "../../panels/button-marks.js";
import { scene } from "../../scene/engine.js";
import { opensPortal, session } from "../session.js";
import { makeDoor } from "./door.js";
import { makeWorld } from "./world.js";

const { Vector3 } = BABYLON;

let portal = null; // { id, object, isInside, hidden, dispose }

// 1 m ahead of the viewer and 1 m to their right, on the floor, so not in front of what they just used
function placeForDoor() {
  const camera = scene.activeCamera;
  const ahead = camera.getForwardRay().direction.clone();
  ahead.y = 0;
  if (ahead.lengthSquared() < 1e-6) ahead.z = 1; // they look straight up or down
  ahead.normalize();
  const place = camera.globalPosition.add(ahead).addInPlaceFromFloats(ahead.z, 0, -ahead.x);
  place.y = 0;
  return place;
}

// Beside the door: its X, and the sound button of a video under that
function addCloseButton(spot, isVideo) {
  const button = makeRoundButton("portalClose", closePortal);
  drawButton(button, WHITE, (context, size) => {
    const [from, to] = [size * 0.32, size * 0.68];
    context.lineWidth = 10;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(from, from);
    context.lineTo(to, to);
    context.moveTo(to, from);
    context.lineTo(from, to);
    context.stroke();
  });
  const observer = scene.onBeforeRenderObservable.add(() => {
    const size = buttonSizeAt(spot);
    button.plane.scaling.setAll(size);
    button.plane.position.copyFrom(spot);
    if (isVideo) button.plane.position.y += size * 1.35;
  });
  return () => {
    scene.onBeforeRenderObservable.remove(observer);
    button.plane.dispose(false, true);
  };
}

// In the portal's world the rest of the scene is out of sight and out of reach, except for the panels and their buttons
function hideScene() {
  portal.hidden = Object.values(objectsById).filter(
    (object) => object.isEnabled() && !objectOf(object.parent) && object.objectData.type !== "info"
  );
  for (const object of portal.hidden) object.setEnabled(false);
}

function showScene() {
  for (const object of portal.hidden) object.setEnabled(true);
  portal.hidden = [];
}

function open({ id, pano, object = null, buttonId }) {
  if (portal?.id === id) return;
  closePortal();
  const url = pano.localPath;
  const isVideo = is360Video(pano) || isVideoFile(url);
  const place = placeForDoor();
  const forward = place.subtract(scene.activeCamera.position);
  forward.y = 0;
  forward.normalize();
  const door = makeDoor(place, forward);
  const world = makeWorld(url, isVideo);
  const besideDoor = place.add(new Vector3(forward.z * 0.8, 1.3, -forward.x * 0.8));
  const removeCloseButton = addCloseButton(besideDoor, isVideo);

  // The world is drawn after the walls, which hide it by their depth
  const { autoClear } = scene;
  scene.setRenderingAutoClearDepthStencil(1, false, false, false);
  scene.autoClear = false;
  const observer = scene.onBeforeRenderObservable.add(() => {
    const isInside = door.isViewerInside();
    if (isInside === portal.isInside) return;
    portal.isInside = isInside;
    door.setInside(isInside);
    if (isInside) hideScene();
    else showScene();
  });

  portal = {
    id,
    object,
    isInside: null,
    hidden: [],
    dispose() {
      showScene();
      scene.onBeforeRenderObservable.remove(observer);
      scene.autoClear = autoClear;
      scene.setRenderingAutoClearDepthStencil(1, true, true, true);
      removeCloseButton();
      world.dispose();
      door.dispose();
    },
  };
  object?.setEnabled(false); // the door takes its place
  if (isVideo) {
    openPortalSound(id, object, {
      load: world.loadVideo,
      world: () => (portal?.isInside ? world.sphere : null),
      buttonAt: besideDoor,
    });
  }
  setOpenedBy("portal", buttonId);
}

export function closePortal() {
  if (!portal) return;
  const { id, object } = portal;
  portal.dispose();
  portal = null;
  object?.setEnabled(true);
  closePortalSound(id);
  setOpenedBy("portal");
}

// Opens the portal of the object that a selected mesh is part of, if it has one
export function openPortalOf(mesh) {
  const object = objectOf(mesh);
  if (!opensPortal(object?.objectData)) return;
  open({ id: object.objectData.id, pano: object.objectData.selecedPano.pano, object });
}

// For a panel's button. False outside AR, where the view opens all around the viewer instead.
export function togglePanelPortal(pano, { buttonId }) {
  if (!session.isAR) return false;
  const id = `panel:${buttonId}:${pano.id}`;
  if (portal?.id === id) closePortal();
  else open({ id, pano, buttonId });
  return true;
}
