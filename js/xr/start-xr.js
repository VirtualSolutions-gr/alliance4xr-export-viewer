// VR and AR. A headset with passthrough gets AR with the scene around the viewer, a phone gets AR in which the viewer
// places the scene in the room (phone/phone-ar.js), and other headsets get VR, where the viewer starts at the place of
// the view on the screen.

import { setUpControllers } from "../interaction/controller-grab.js";
import { isHeadset } from "../scene/device.js";
import { engine, scene } from "../scene/engine.js";
import { ground, showStage } from "../scene/stage.js";
import { adaptFoveation } from "./foveation.js";
import { setUpPhoneAR } from "./phone/phone-ar.js";
import { closePortal, openPortalOf } from "./portal/portal.js";
import { session } from "./session.js";

const button = document.getElementById("xrButton");

let camera = null; // the headset's, while it is on
let startPlace = null;

// Back to where the viewer was when they put the headset on. On a phone the scene stays where they placed it.
export function goToStart() {
  camera?.position.copyFrom(startPlace);
}

async function findMode() {
  for (const mode of ["immersive-ar", "immersive-vr"]) {
    if (await navigator.xr?.isSessionSupported(mode).catch(() => false)) return mode;
  }
  return null;
}

async function enter({ baseExperience }, mode) {
  try {
    await baseExperience.enterXRAsync(mode, "local-floor");
  } catch {
    await baseExperience.enterXRAsync(mode, "local"); // where the floor isn't known
  }
}

function enableTeleporting({ baseExperience, input }) {
  const teleportation = baseExperience.featuresManager.enableFeature(BABYLON.WebXRFeatureName.TELEPORTATION, "stable", {
    xrInput: input,
    forceHandedness: "right",
    floorMeshes: [ground],
    defaultTargetMeshOptions: { teleportationFillColor: "#1d1d1d", teleportationBorderColor: "#1d3567" },
  });
  teleportation.parabolicCheckRadius = 10;
}

export async function startXR() {
  const mode = await findMode();
  if (!mode) return;
  const isAR = mode === "immersive-ar";
  const isPhone = isAR && !isHeadset;

  const experience = await scene.createDefaultXRExperienceAsync({
    disableDefaultUI: true,
    disableTeleportation: true, // enableTeleporting() adds it with its own settings
    // Without this, tracked hands show a ball on each joint
    handSupportOptions: { jointMeshes: { invisible: true } },
  });
  const { baseExperience, input } = experience;
  adaptFoveation(baseExperience.sessionManager);
  setUpControllers(input);
  if (!isPhone) enableTeleporting(experience);
  const phoneAR = isPhone ? setUpPhoneAR(experience) : null;

  scene.onPointerObservable.add(({ pickInfo }) => {
    if (session.isAR && !session.isOnPhone && pickInfo.pickedMesh) openPortalOf(pickInfo.pickedMesh);
  }, BABYLON.PointerEventTypes.POINTERPICK);

  baseExperience.onStateChangedObservable.add((state) => {
    if (state === BABYLON.WebXRState.IN_XR) {
      document.body.classList.add("in-xr");
      session.isAR = isAR;
      session.isOnPhone = isPhone;
      showStage("ar", !isAR);
      phoneAR?.start();
      if (!isPhone) {
        camera = baseExperience.camera;
        startPlace = camera.position.clone();
      }
    } else if (state === BABYLON.WebXRState.NOT_IN_XR) {
      document.body.classList.remove("in-xr");
      closePortal();
      phoneAR?.stop();
      camera = null;
      session.isAR = session.isOnPhone = false;
      showStage("ar", true);
      engine.resize();
    }
  });

  button.textContent = isAR ? "Enter AR" : "Enter VR";
  button.classList.add("is-ready");
  button.addEventListener("click", () => {
    enter(experience, mode).catch((error) => console.error(`${button.textContent} failed:`, error));
  });
}
