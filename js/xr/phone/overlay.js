// The buttons and hints over the camera's picture in AR on a phone.

const CONTROLS_DELAY_MS = 300; // so that the tap that places the scene doesn't press one

const find = (id) => document.getElementById(id);
const show = (element, isShown) => element.classList.toggle("ar-hidden", !isShown);

export const overlay = find("ar-overlay");
const hint = find("arPlacementHint");
const controls = find("arControls");
const teleportHint = find("arTeleportHint");

export function showOverlay(isShown) {
  show(overlay, isShown);
}

export function showPlacementHint(text) {
  hint.textContent = text;
  show(hint, true);
  show(controls, false);
  show(teleportHint, false);
}

export function showControls() {
  show(hint, false);
  setTimeout(() => show(controls, hint.classList.contains("ar-hidden")), CONTROLS_DELAY_MS);
}

export function showSize(isSmall) {
  find("arScaleIcon").textContent = isSmall ? "⤢" : "⤡";
  find("arScaleLabel").textContent = isSmall ? "Maximize" : "Minimize";
  show(teleportHint, !isSmall);
}

export function onButtons({ exit, resize, reposition }) {
  find("arExitBtn").addEventListener("click", exit);
  find("arScaleBtn").addEventListener("click", resize);
  find("arRepositionBtn").addEventListener("click", reposition);
}
