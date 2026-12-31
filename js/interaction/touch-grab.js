// Moving objects by touch in AR on a phone: a tap selects one, holding a finger on the screen drags it over the
// surfaces, letting go throws it, and two fingers change its size.

import { isHidden, partsOf } from "../objects/registry.js";
import { engine, scene } from "../scene/engine.js";
import { isStage } from "../scene/stage.js";
import { placed } from "../xr/phone/placed-scene.js";
import { isFloor } from "../xr/phone/teleport.js";
import { grab, grabbableObjectOf, release, SpeedMeter } from "./grab.js";

const { Ray, Vector3 } = BABYLON;

const RAY_LENGTH = 100;
const FRAMES_TO_DRAG = 10; // a finger that stays shorter is a tap
const FARTHEST = 3; // metres, when the finger points at nothing
const DOUBLE_TAP_MS = 400;
const SMALLEST = 0.1;
const BIGGEST = 5;
const EDGE_COLOR = new BABYLON.Color4(0, 0.9, 1, 0.8);

const speed = new SpeedMeter();
const touches = new Map(); // finger -> its place on the screen

let selected = null;
let finger = null; // the controller that stands for the finger on the screen
let framesHeld = 0;
let isMoving = false;
let pinch = null; // { distance, scaling } when the second finger came
let lastTap = 0;

function showEdges(object, isShown) {
  for (const part of partsOf(object)) {
    if (!(part instanceof BABYLON.Mesh) || !part.getTotalVertices()) continue;
    if (!isShown) {
      part.disableEdgesRendering();
      continue;
    }
    part.enableEdgesRendering();
    part.edgesWidth = 4;
    part.edgesColor = EDGE_COLOR;
  }
}

function select(object) {
  if (selected === object) return;
  if (selected) showEdges(selected, false);
  selected = object;
  if (selected) showEdges(selected, true);
}

function startMoving() {
  if (isMoving) return;
  isMoving = true;
  grab(selected);
  speed.startAt(selected.getAbsolutePosition());
}

function stopMoving() {
  if (isMoving) release(selected, speed.velocity);
  isMoving = false;
  framesHeld = 0;
}

// Without letting go of what is held, which would throw it
export function stopTouching() {
  select(null);
  isMoving = false;
  framesHeld = 0;
  pinch = null;
}

function fingerRay() {
  const { pointer } = finger;
  return new Ray(pointer.getAbsolutePosition(), pointer.getDirection(Vector3.Forward()), RAY_LENGTH);
}

// Puts the object on the surface that the finger points at
function drag() {
  const ray = fingerRay();
  const canStandOn = (mesh) =>
    mesh.isPickable &&
    mesh.isEnabled() &&
    !isHidden(mesh) &&
    !isFloor(mesh) &&
    mesh !== selected &&
    !mesh.isDescendantOf(selected);
  const pick = scene.pickWithRay(ray, canStandOn);
  const place = selected.getAbsolutePosition();
  const distance = Math.min(Vector3.Distance(scene.activeCamera.position, place), FARTHEST);
  const target = pick?.hit ? pick.pickedPoint.clone() : ray.origin.add(ray.direction.scale(distance));
  target.y += place.y - selected.getHierarchyBoundingVectors(true).min.y; // its lowest point is on the surface
  selected.setAbsolutePosition(target);
  selected.computeWorldMatrix(true);
}

function moveEachFrame() {
  if (!finger || !selected) return;
  framesHeld++;
  if (framesHeld < FRAMES_TO_DRAG) return;
  startMoving();
  speed.update(selected.getAbsolutePosition(), engine.getDeltaTime() / 1000);
  drag();
}

function selectTapped({ pickInfo }) {
  if (isMoving) return; // one object at a time
  const isDoubleTap = Date.now() - lastTap < DOUBLE_TAP_MS; // that is for teleporting
  lastTap = Date.now();
  // The floor is at the height of what stands on it, so the ray looks past it
  const canBeSelected = (mesh) =>
    mesh.isPickable && mesh.isEnabled() && !isHidden(mesh) && !isFloor(mesh) && !isStage(mesh);
  const pick = finger ? scene.pickWithRay(fingerRay(), canBeSelected) : pickInfo;
  select(isDoubleTap || !pick?.hit ? null : grabbableObjectOf(pick.pickedMesh));
  framesHeld = 0;
}

function fingersApart() {
  const [first, second] = touches.values();
  return Math.hypot(second.x - first.x, second.y - first.y);
}

function rememberTouches({ changedTouches }) {
  for (const { identifier, clientX, clientY } of changedTouches) touches.set(identifier, { x: clientX, y: clientY });
}

function onTouchStart(event) {
  rememberTouches(event);
  if (touches.size !== 2 || !selected) return;
  event.preventDefault();
  pinch = { distance: fingersApart(), scaling: selected.scaling.clone() };
  startMoving();
}

function onTouchMove(event) {
  rememberTouches(event);
  if (!pinch || touches.size < 2) return;
  event.preventDefault();
  const clamp = (size) => BABYLON.Scalar.Clamp(size, SMALLEST * placed.scale, BIGGEST * placed.scale);
  const { x, y, z } = pinch.scaling.scale(fingersApart() / pinch.distance);
  selected.scaling.set(clamp(x), clamp(y), clamp(z));
  selected.computeWorldMatrix(true);
}

function onTouchEnd({ changedTouches }) {
  for (const { identifier } of changedTouches) touches.delete(identifier);
  if (!pinch || touches.size >= 2) return;
  pinch = null;
  stopMoving();
}

const TOUCH_EVENTS = {
  touchstart: onTouchStart,
  touchmove: onTouchMove,
  touchend: onTouchEnd,
  touchcancel: onTouchEnd,
};

// Works until the function that it gives is called
export function startTouchGrab(input) {
  const { POINTERDOWN, POINTERUP } = BABYLON.PointerEventTypes;
  const added = input.onControllerAddedObservable.add((controller) => {
    if (controller.inputSource.targetRayMode !== "screen" || finger) return;
    finger = controller;
    framesHeld = 0;
  });
  const removed = input.onControllerRemovedObservable.add((controller) => {
    if (controller !== finger) return;
    finger = null;
    stopMoving();
  });
  const frames = scene.onBeforeRenderObservable.add(moveEachFrame);
  const taps = scene.onPointerObservable.add((info) => {
    if (info.type === POINTERDOWN) selectTapped(info);
    else stopMoving();
  }, POINTERDOWN | POINTERUP);
  for (const [type, listener] of Object.entries(TOUCH_EVENTS)) {
    document.addEventListener(type, listener, { passive: false });
  }

  return () => {
    input.onControllerAddedObservable.remove(added);
    input.onControllerRemovedObservable.remove(removed);
    scene.onBeforeRenderObservable.remove(frames);
    scene.onPointerObservable.remove(taps);
    for (const [type, listener] of Object.entries(TOUCH_EVENTS)) document.removeEventListener(type, listener);
    stopMoving();
    select(null);
    finger = null;
    pinch = null;
    touches.clear();
  };
}
