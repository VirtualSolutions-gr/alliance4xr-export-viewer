// Makes everything in scene.json, in the order in which the parts need each other.

import { listenForClicks } from "../actions/click-actions.js";
import { createMovements, startMovements } from "../objects/animations.js";
import { createObject } from "../objects/create-object.js";
import { createLines, createRopes } from "../objects/ropes.js";
import { rememberStarts } from "../objects/start-state.js";
import { hideAtStart } from "../objects/visibility.js";
import { addAnnotations } from "../panels/annotations.js";
import { fillPanels } from "../panels/info-panels.js";
import { createBodies, createJoints } from "../physics/bodies.js";
import { startForces } from "../physics/forces.js";
import { watchLostObjects } from "../physics/respawn.js";
import { frameScene } from "./framing.js";
import { showProgress } from "./loading-screen.js";
import { sceneData } from "./scene-data.js";

async function createObjects() {
  const { bodies } = sceneData;
  const models = bodies.filter(({ type }) => type === "3dobject");
  for (const data of bodies) {
    if (data.type === "3dobject") {
      showProgress(`Loading ${data.title || data.objpath} (${models.indexOf(data) + 1}/${models.length})…`);
    }
    await createObject(data);
  }
}

export async function buildScene() {
  await createObjects();
  createLines();
  createRopes();
  fillPanels();
  addAnnotations();
  createBodies();
  createJoints();
  createMovements();
  startMovements();
  watchLostObjects();
  listenForClicks();
  rememberStarts();
  hideAtStart();
  frameScene();
  startForces();
}
