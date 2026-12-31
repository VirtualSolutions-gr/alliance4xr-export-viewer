// The Reset scene action: everything goes back to how it was at the start. The page isn't loaded again, so a headset's
// session goes on.

import { stopSound } from "../actions/run-actions.js";
import { restartScoring } from "../games/scoring.js";
import { restartSnapping } from "../games/snapping.js";
import { emptyHands } from "../interaction/controller-grab.js";
import { stopTouching } from "../interaction/touch-grab.js";
import { restoreObjects } from "../media/show-on-object.js";
import { restartVideos } from "../media/video-sound.js";
import { close360View } from "../media/view-360.js";
import { startMovements } from "../objects/animations.js";
import { layRopes } from "../objects/ropes.js";
import { putAllAtStart } from "../objects/start-state.js";
import { hideAtStart } from "../objects/visibility.js";
import { showAnnotationsAtStart } from "../panels/annotations.js";
import { showFirstPages } from "../panels/info-panels.js";
import { createBodies, createJoints } from "../physics/bodies.js";
import { startForces } from "../physics/forces.js";
import { placed, restartPlaces } from "../xr/phone/placed-scene.js";
import { closePortal } from "../xr/portal/portal.js";
import { goToStart } from "../xr/start-xr.js";
import { camera, scene } from "./engine.js";

let resets = 0;

// Goes up with every reset: the actions that were still running stop when it changes
export const resetCount = () => resets;

export function resetScene() {
  resets++;
  emptyHands();
  stopTouching();
  closePortal();
  close360View();
  restoreObjects();
  stopSound();

  restartPlaces();
  putAllAtStart();
  createBodies(placed.scale);
  createJoints(placed.scale);
  startMovements();
  layRopes();
  restartSnapping();
  restartScoring();
  showAnnotationsAtStart();
  showFirstPages();
  hideAtStart();
  restartVideos();
  startForces();

  goToStart();
  if (scene.activeCamera === camera) camera.restoreState();
}
