// Round buttons that float in the scene: the same size on screen at any distance, drawn over everything, and pressed
// before anything behind them, by mouse, finger or controller.

import { engine, scene } from "../scene/engine.js";

const ICON_PX = 128;
const SCREEN_PX = matchMedia("(pointer: coarse)").matches ? 44 : 38; // bigger for fingers
const HEADSET_SIZE = 0.065; // metres, seen from 1 m

export const GREEN = "#21ba45";
export const WHITE = "#ffffff";

// `drawIcon(context, size)` draws in white on the dark round
export function drawButton({ texture }, ringColor, drawIcon) {
  const context = texture.getContext();
  const middle = ICON_PX / 2;
  context.clearRect(0, 0, ICON_PX, ICON_PX);
  context.beginPath();
  context.arc(middle, middle, middle - 6, 0, Math.PI * 2);
  context.fillStyle = "rgba(17, 17, 17, 0.8)";
  context.fill();
  context.lineWidth = 6;
  context.strokeStyle = ringColor;
  context.stroke();
  context.save();
  context.fillStyle = context.strokeStyle = WHITE;
  drawIcon(context, ICON_PX);
  context.restore();
  texture.update();
}

export function makeRoundButton(name, onPress) {
  const plane = BABYLON.MeshBuilder.CreatePlane(name, { size: 1 }, scene);
  plane.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
  plane.renderingGroupId = 2; // after the scene, the panels and a portal's world
  plane.onPress = onPress;
  const texture = new BABYLON.DynamicTexture(`${name}_icon`, { width: ICON_PX, height: ICON_PX }, scene, true);
  texture.hasAlpha = true;
  const material = new BABYLON.StandardMaterial(`${name}_mat`, scene);
  material.disableLighting = true;
  material.emissiveTexture = texture;
  material.opacityTexture = texture;
  material.backFaceCulling = false;
  plane.material = material;
  return { plane, texture };
}

// How big a button is, in metres, to look the same size from any distance
export function buttonSizeAt(point) {
  const camera = scene.activeCamera;
  const distance = BABYLON.Vector3.Distance(camera.globalPosition, point);
  const isInHeadset = camera.getClassName() === "WebXRCamera";
  const size = isInHeadset
    ? distance * HEADSET_SIZE
    : (2 * distance * Math.tan(camera.fov / 2) * SCREEN_PX) / engine.getRenderingCanvas().clientHeight;
  return Math.max(0.005, size);
}

function buttonUnder({ ray, localPosition }) {
  const isButton = (mesh) => Boolean(mesh.onPress) && mesh.isVisible && mesh.isEnabled();
  // A controller's ray comes cut short where it met something: look along all of it
  const pick = ray
    ? scene.pickWithRay(new BABYLON.Ray(ray.origin, ray.direction, Number.MAX_VALUE), isButton)
    : scene.pick(localPosition.x, localPosition.y, isButton);
  return pick?.pickedMesh || null;
}

const { POINTERDOWN, POINTERUP } = BABYLON.PointerEventTypes;
let pressed = null;

scene.onPrePointerObservable.add((info) => {
  if (info.type === POINTERDOWN) {
    pressed = buttonUnder(info);
    if (pressed) info.skipOnPointerObservable = true;
  } else if (pressed) {
    const button = pressed;
    pressed = null;
    info.skipOnPointerObservable = true;
    if (buttonUnder(info) === button) button.onPress();
  }
}, POINTERDOWN | POINTERUP);
