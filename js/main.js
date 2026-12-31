// Starts the viewer: builds the scene of scene.json, then its games, then VR and AR where the device has them.

import { startScoring } from "./games/scoring.js";
import { startSnapping } from "./games/snapping.js";
import { buildScene } from "./scene/build-scene.js";
import { showCreditsButton } from "./scene/credits.js";
import { engine, scene } from "./scene/engine.js";
import { hideLoadingScreen, showProgress } from "./scene/loading-screen.js";
import { startXR } from "./xr/start-xr.js";

engine.runRenderLoop(() => scene.render());
window.addEventListener("resize", () => engine.resize());

try {
  await buildScene();
  startScoring();
  startSnapping();
  hideLoadingScreen();
  showCreditsButton();
} catch (error) {
  showProgress(`Error: ${error.message}`);
  throw error;
}

await startXR();
