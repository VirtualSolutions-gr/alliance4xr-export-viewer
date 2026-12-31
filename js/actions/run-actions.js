// The actions that buttons, clicks, targets and snapped parts run. docs/scene-json.md lists them with their fields.
//
// To add one, write its function and give it a number in ACTIONS. It gets the action from scene.json and, when a
// panel's button runs it, { buttonId, panelId, mesh }. The next action waits for the promise it returns, if any.

import { moveSnapPlace, settleSnap, snappedOnto } from "../games/snapping.js";
import { toggleMediaOnObject } from "../media/show-on-object.js";
import { toggle360View } from "../media/view-360.js";
import { playFileAnimation } from "../objects/animations.js";
import { assembleModel, explodeModel, isExploded } from "../objects/explode.js";
import { toColor } from "../objects/materials.js";
import { objectsById } from "../objects/registry.js";
import { resizeObject } from "../objects/scale.js";
import { setVisible } from "../objects/visibility.js";
import { holdParts, leaveParts } from "../physics/bodies.js";
import { useForce } from "../physics/forces.js";
import { scene } from "../scene/engine.js";
import { resetCount, resetScene } from "../scene/reset-scene.js";
import { sceneData } from "../scene/scene-data.js";
import { homeOf, keepPlace, placed } from "../xr/phone/placed-scene.js";
import { togglePanelPortal } from "../xr/portal/portal.js";

const { Animation, PhysicsMotionType, Vector3 } = BABYLON;

const toVector = ({ x = 0, y = 0, z = 0 } = {}) => new Vector3(x, y, z);

// The objects an action is about, each with its entry in the action's data
const targetsOf = ({ data = [] }) =>
  data.map((entry) => [objectsById[entry.id], entry]).filter(([object]) => Boolean(object));

function showOrHide({ data = [] }) {
  for (const { id, visibleState } of data) setVisible(id, visibleState !== false);
}

function wait({ delay = 0 }) {
  return new Promise((resolve) => {
    setTimeout(resolve, Number(delay) * 1000);
  });
}

function resize(action) {
  for (const [object, { scaleSate }] of targetsOf(action)) {
    if (scaleSate) resizeObject(object, Number(action.scalefactor) || 1);
  }
}

function playOrStopAnimation({ data: [entry] = [] }) {
  const object = objectsById[entry?.ani_id];
  if (object) playFileAnimation(object, entry.name, entry.enabled !== false);
}

function push(object, force) {
  const body = object.physicsBody;
  if (!body) return;
  if (body.getMotionType() === PhysicsMotionType.STATIC) {
    body.disablePreStep = false;
    body.setMotionType(PhysicsMotionType.DYNAMIC);
  }
  // Things fall as fast in a scene shown small. With this speed the object still goes as far in the scene.
  body.applyImpulse(toVector(force).scaleInPlace(Math.sqrt(placed.scale)), object.getAbsolutePosition());
}

// One of an object's own forces, or a plain push for the object itself
function applyForce(action) {
  const [target] = targetsOf(action);
  if (!target) return;
  const [object, { force }] = target;
  if (force?.type) useForce(object, force);
  else if (force) push(object, force);
}

function toggleExplodedModels() {
  for (const object of Object.values(objectsById)) {
    const { type, explode, exp_dist: distance } = object.objectData;
    if (type !== "3dobject" || explode !== true) continue;
    if (isExploded(object)) assembleModel(object);
    else explodeModel(object, Number(distance || 2));
  }
}

function explodeChosen(action) {
  const distance = Number(action.explodeDistance) || 0;
  for (const [object, { ifcExplode }] of targetsOf(action)) {
    if (!ifcExplode) continue;
    if (distance > 0) explodeModel(object, distance);
    else assembleModel(object);
  }
}

function switchLight(action) {
  for (const [object, { id, light }] of targetsOf(action)) {
    if (light?.enabled) {
      object.light = object.light || new BABYLON.PointLight(`light_${id}`, object.position, scene);
      object.light.intensity = light.intensity || 1;
      object.light.diffuse = toColor(light.color);
    }
    object.light?.setEnabled(Boolean(light?.enabled));
  }
}

let sound = null; // one at a time

function playSound({ data: [entry] = [] }) {
  const url = sceneData.sounds?.[entry?.url];
  if (!url) return;
  stopSound();
  sound = new Audio(url);
  sound.play().catch((error) => {
    if (error.name !== "AbortError") console.warn("This sound didn't play:", url, error);
  });
}

export const stopSound = () => sound?.pause();

// Lets an object glide from where it is to a place, seen from what it is in
function glide(object, place, frames) {
  const animation = Animation.CreateAnimation("position", Animation.ANIMATIONTYPE_VECTOR3, 60);
  animation.setKeys([
    { frame: 0, value: object.position.clone() },
    { frame: frames, value: place },
  ]);
  return new Promise((resolve) => {
    scene.beginDirectAnimation(object, [animation], 0, frames, false, 1, resolve);
  });
}

async function moveTo({ targetObjectId, targetPosition, duration }) {
  const object = objectsById[targetObjectId];
  if (!object) return;
  const body = object.physicsBody;
  object.unfreezeWorldMatrix();
  holdParts(object);
  if (body) {
    body.disablePreStep = false; // it follows the object
    body.setLinearVelocity(Vector3.Zero());
    body.setAngularVelocity(Vector3.Zero());
  }
  object.objectData.position = toVector(targetPosition); // where it also comes back to if it gets lost
  const frames = Math.round(60 * (duration || 1));
  const move = Symbol("move");
  object.lastMove = move;
  scene.stopAnimation(object); // one that is still moving it
  const way = homeOf(object).subtract(object.position);
  if (object.parent) Vector3.TransformNormalToRef(way, object.parent.getWorldMatrix(), way);
  const riders = snappedOnto(object);
  for (const snap of riders) {
    scene.stopAnimation(snap.object);
    snap.object.unfreezeWorldMatrix();
    glide(snap.object, moveSnapPlace(snap, way), frames);
  }
  const resets = resetCount();
  await glide(object, homeOf(object), frames);
  if (resets !== resetCount()) return; // the object is back where it started
  if (object.lastMove !== move) {
    leaveParts(object); // a newer move took over, and holds them too
    return;
  }
  // In AR on a phone the scene may have been resized on the way
  object.position.copyFrom(homeOf(object));
  keepPlace(object, object.objectData.position);
  if (object.physicsBody) object.physicsBody.disablePreStep = false;
  object.freezeWorldMatrix();
  leaveParts(object);
  riders.forEach(settleSnap);
}

function open360View({ openAs, data: [pano] = [] }, button) {
  if (!pano?.localPath || !button) return;
  const isPortal = openAs === "portal" && togglePanelPortal(pano, button);
  if (!isPortal) toggle360View(pano, button);
}

const ACTIONS = {
  1: showOrHide,
  2: wait,
  3: resize,
  4: playOrStopAnimation,
  5: applyForce,
  6: toggleExplodedModels,
  7: switchLight,
  8: playSound,
  9: moveTo,
  11: explodeChosen,
  12: open360View,
  13: toggleMediaOnObject,
  14: resetScene,
};

export async function runActions(actions, button) {
  let resets = resetCount();
  for (const action of actions) {
    if (resets !== resetCount()) return; // the scene was reset while this list was running
    const run = ACTIONS[action.type];
    await run?.(action, button);
    if (run === resetScene) resets = resetCount(); // the actions after this one are for the new start
  }
}
