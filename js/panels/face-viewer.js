// Panels with `faceViewer` stay in their place and always show their front to whoever looks at them, wherever they stand
// and however high their eyes are. A billboard of Babylon.js would turn with the viewer's head instead.

import { scene } from "../scene/engine.js";

const { Matrix, Vector3 } = BABYLON;

const OVERHEAD = 0.15; // how little to the side of the panel the viewer is, for each metre between them, to be right over it
const INSIDE = 0.01;

// The viewer's place as the panel's parent sees it. The headset's camera has it in `position`: its globalPosition can be old
function viewerPlace({ parent }) {
  const camera = scene.activeCamera;
  const eye = camera.parent ? camera.globalPosition : camera.position;
  return parent ? Vector3.TransformCoordinates(eye, Matrix.Invert(parent.getWorldMatrix())) : eye;
}

function face(panel) {
  const { x, y, z } = viewerPlace(panel).subtract(panel.position);
  const aside = Math.hypot(x, z);
  const distance = Math.hypot(aside, y);
  // Right over or under it there is no side to turn to: it stays as it was
  if (distance < INSIDE || aside < OVERHEAD * distance) return;
  panel.rotation.set(-Math.atan2(aside, y), Math.atan2(-x, -z), 0);
}

export function alwaysFaceViewer(panel) {
  scene.onBeforeRenderObservable.add(() => {
    if (panel.isVisible !== false) face(panel);
  });
}
