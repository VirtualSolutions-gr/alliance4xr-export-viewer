// Grabbing and throwing with the squeeze button of a headset's controller: what the controller touches, or else what it
// points at.

import { engine, scene } from "../scene/engine.js";
import { grab, grabbableObjectOf, release, SpeedMeter } from "./grab.js";

const { Matrix, Quaternion, Ray, Vector3 } = BABYLON;

const RAY_LENGTH = 100;
const HELD_GAP = 0.05; // metres between the controller and an object that came from a distance

function touchedBy(hand) {
  let nearest = null;
  let nearestDistance = Infinity;
  for (const mesh of scene.meshes) {
    const object = grabbableObjectOf(mesh);
    if (!object || !hand.intersectsMesh(mesh, false)) continue;
    const distance = Vector3.Distance(hand.getAbsolutePosition(), mesh.getAbsolutePosition());
    if (distance >= nearestDistance) continue;
    nearest = object;
    nearestDistance = distance;
  }
  return nearest;
}

function pointedAtBy(pointer) {
  const ray = new Ray(pointer.getAbsolutePosition(), pointer.getDirection(Vector3.Forward()), RAY_LENGTH);
  const pick = scene.pickWithRay(ray, (mesh) => Boolean(grabbableObjectOf(mesh)));
  return pick?.hit ? grabbableObjectOf(pick.pickedMesh) : null;
}

function radiusOf(object) {
  const { min, max } = object.getHierarchyBoundingVectors(true);
  const size = max.subtract(min);
  return Math.max(size.x, size.y, size.z, 0) / 2 || 0.1;
}

function moveWithHand(object, world) {
  const rotation = new Quaternion();
  const position = new Vector3();
  world.decompose(undefined, rotation, position);
  object.setAbsolutePosition(position);
  if (object.parent) {
    const parentRotation = new Quaternion();
    object.parent.getWorldMatrix().decompose(undefined, parentRotation);
    object.rotationQuaternion = Quaternion.Inverse(parentRotation).multiply(rotation);
  } else {
    object.rotationQuaternion = rotation;
  }
  object.computeWorldMatrix(true);
}

const hands = []; // for each controller, what makes it forget the object it holds

// Without letting go of what they hold, which would throw it
export function emptyHands() {
  for (const forget of hands) forget();
}

function setUpController({ grip, pointer, onMotionControllerInitObservable }) {
  const hand = grip || pointer;
  const speed = new SpeedMeter();
  let held = null;
  let heldInHand = Matrix.Identity(); // where the object is, seen from the hand

  function take() {
    const touched = touchedBy(hand);
    held = touched || pointedAtBy(pointer);
    if (!held) return;
    grab(held);
    held.computeWorldMatrix(true);
    const world = touched
      ? held.getWorldMatrix()
      : Matrix.Translation(0, 0, radiusOf(held) + HELD_GAP).multiply(pointer.getWorldMatrix());
    heldInHand = world.multiply(Matrix.Invert(hand.getWorldMatrix()));
    speed.startAt(heldInHand.multiply(hand.getWorldMatrix()).getTranslation());
  }

  hands.push(() => {
    held = null;
  });

  onMotionControllerInitObservable.add((motionController) => {
    motionController.getComponentOfType("squeeze")?.onButtonStateChangedObservable.add(({ changes, pressed }) => {
      if (!changes.pressed) return;
      if (pressed && !held) {
        take();
      } else if (!pressed && held) {
        release(held, speed.velocity);
        held = null;
      }
    });
  });

  scene.onBeforeRenderObservable.add(() => {
    if (held) moveWithHand(held, heldInHand.multiply(hand.getWorldMatrix()));
    speed.update((held || hand).getAbsolutePosition(), engine.getDeltaTime() / 1000);
  });
}

export function setUpControllers(input) {
  input.onControllerAddedObservable.add((controller) => {
    // On a phone, touches come as controllers too: touch-grab.js looks after those
    if (controller.inputSource.targetRayMode !== "screen") setUpController(controller);
  });
}
