// AR on a phone: the viewer points the camera at a surface and taps to place the scene there. After that they can make
// it small or real size, place it anew, walk around in it, and double-tap to teleport.

import { clickObject } from "../../actions/click-actions.js";
import { startTouchGrab } from "../../interaction/touch-grab.js";
import { holdVideos } from "../../media/video-sound.js";
import { isHidden } from "../../objects/registry.js";
import { scene } from "../../scene/engine.js";
import { isStage } from "../../scene/stage.js";
import { openPortalOf } from "../portal/portal.js";
import { session } from "../session.js";
import { anchorAt, followAnchor, removeAnchor, useAnchors } from "./anchor.js";
import { onButtons, overlay, showControls, showOverlay, showPlacementHint, showSize } from "./overlay.js";
import { rebuildBodies, removeFallingBodies } from "./phone-physics.js";
import { hangScene, placed, resizeScene, sceneNodes, smallScale, unhangScene } from "./placed-scene.js";
import { makeReticle } from "./reticle.js";
import { addFloor, isFloor, removeFloor, teleportTo } from "./teleport.js";

const DOUBLE_TAP_MS = 400;
const BLEED_MS = 600; // a tap that placed the scene, or pressed a button, can arrive twice

const { WebXRFeatureName } = BABYLON;

let reticle = null;
let hitPoint = null; // where the scene would stand now
let isPlacing = false;
let small = 1;
let lastTap = 0;
let lastChange = 0; // when it was placed, or a new place was asked for
let tapTimer = null;
let stopSession = () => {};

const pause = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 50);
  });

function enableFeature(manager, name, options, isRequired) {
  try {
    return manager.enableFeature(name, "latest", options, undefined, isRequired);
  } catch (error) {
    console.warn(`This phone has no ${name}.`, error);
    return null;
  }
}

function showScene(isShown) {
  for (const node of sceneNodes()) node.setEnabled(isShown);
}

function askForPlace() {
  placed.isShown = false;
  hitPoint = null;
  lastChange = Date.now();
  removeAnchor();
  showScene(false);
  showPlacementHint("Point camera at a flat surface");
}

function resize(scale) {
  resizeScene(scale);
  showSize(scale !== 1);
  rebuildBodies();
}

// In steps, so that the camera's picture doesn't stop meanwhile
async function placeScene(point) {
  isPlacing = true;
  reticle.setEnabled(false);
  await pause();
  removeFallingBodies();
  if (placed.root) {
    placed.root.position.copyFrom(point);
  } else {
    small = smallScale();
    hangScene(point);
    addFloor();
  }
  await pause();
  if (session.isOnPhone) {
    showScene(true);
    resize(placed.scale);
    anchorAt(point);
    placed.isShown = true;
    lastChange = Date.now();
    showControls();
    holdVideos(false);
  }
  isPlacing = false;
}

function followSurface(results) {
  if (placed.isShown || isPlacing) return;
  const [surface] = results;
  reticle.setEnabled(Boolean(surface));
  surface?.transformationMatrix.decompose(undefined, reticle.rotationQuaternion, reticle.position);
  hitPoint = surface ? reticle.position.clone() : null;
  showPlacementHint(surface ? "Tap to place scene" : "Point camera at a flat surface");
}

// What was tapped, also when the see-through floor is in front of it
function tappedMesh({ pickedMesh, ray }) {
  if (!isFloor(pickedMesh) || !ray) return pickedMesh;
  const canBeTapped = (mesh) =>
    mesh.isPickable && mesh.isEnabled() && !isHidden(mesh) && !isFloor(mesh) && !isStage(mesh);
  return scene.pickWithRay(ray, canBeTapped)?.pickedMesh || pickedMesh;
}

function heedTap({ pickInfo }) {
  if (!placed.isShown) {
    if (hitPoint && !isPlacing && Date.now() - lastChange > BLEED_MS) placeScene(hitPoint);
    return;
  }
  clearTimeout(tapTimer);
  const isDoubleTap = Date.now() - lastTap < DOUBLE_TAP_MS;
  lastTap = isDoubleTap ? 0 : Date.now();
  if (isDoubleTap && placed.scale === 1) {
    teleportTo(pickInfo);
    return;
  }
  // A single tap only counts once no second one follows
  tapTimer = setTimeout(() => {
    const mesh = pickInfo?.hit && tappedMesh(pickInfo);
    if (!mesh) return;
    clickObject(mesh);
    openPortalOf(mesh);
  }, DOUBLE_TAP_MS + 20);
}

export function setUpPhoneAR({ baseExperience, input }) {
  const { featuresManager } = baseExperience;
  enableFeature(featuresManager, WebXRFeatureName.DOM_OVERLAY, { element: overlay }, false);
  const hitTest = enableFeature(featuresManager, WebXRFeatureName.HIT_TEST);
  useAnchors(enableFeature(featuresManager, WebXRFeatureName.ANCHOR_SYSTEM));
  reticle = makeReticle();
  onButtons({
    exit: () => baseExperience.exitXRAsync(),
    resize: () => resize(placed.scale === 1 ? small : 1),
    reposition: () => {
      if (Date.now() - lastChange > BLEED_MS) askForPlace();
    },
  });

  return {
    start() {
      showOverlay(true);
      holdVideos(true);
      askForPlace();
      const surfaces = hitTest?.onHitTestResultObservable.add(followSurface);
      const taps = scene.onPointerObservable.add(heedTap, BABYLON.PointerEventTypes.POINTERDOWN);
      const anchors = followAnchor();
      const stopTouchGrab = startTouchGrab(input);
      stopSession = () => {
        hitTest?.onHitTestResultObservable.remove(surfaces);
        scene.onPointerObservable.remove(taps);
        scene.onBeforeRenderObservable.remove(anchors);
        stopTouchGrab();
      };
    },
    stop() {
      stopSession();
      clearTimeout(tapTimer);
      removeAnchor();
      removeFloor();
      reticle.setEnabled(false);
      unhangScene();
      showScene(true);
      rebuildBodies();
      showOverlay(false);
      holdVideos(false);
    },
  };
}
