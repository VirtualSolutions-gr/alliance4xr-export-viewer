// Targets: objects that count what touches them. "Collect items" counts each object once; "Collect points" gives points
// for every hit by something that moves.

import { runActions } from "../actions/run-actions.js";
import { objectsById } from "../objects/registry.js";
import { rememberStart } from "../objects/start-state.js";
import { add } from "../panels/gui.js";
import { scene } from "../scene/engine.js";
import { sceneData } from "../scene/scene-data.js";
import { fillScoreboard } from "./scoreboard.js";

const { Vector3 } = BABYLON;

const SLOWEST_HIT = 0.15; // metres per second
const SOLID_MARGIN = 0.08; // metres: a solid target stops things just before they touch it

const surfaces = new Map(); // object -> its meshes that have a surface

function surfacesOf(object) {
  if (!surfaces.has(object)) {
    const meshes = [object, ...object.getChildMeshes()].filter((mesh) => mesh.getTotalVertices?.() > 0);
    surfaces.set(object, meshes);
  }
  return surfaces.get(object);
}

function touches(object, target) {
  return surfacesOf(object).some((mesh) =>
    surfacesOf(target).some((other) => {
      const { centerWorld: from, radiusWorld: size } = mesh.getBoundingInfo().boundingSphere;
      const { centerWorld: to, radiusWorld: otherSize } = other.getBoundingInfo().boundingSphere;
      return Vector3.Distance(from, to) <= size + otherSize && mesh.intersectsMesh(other, true);
    })
  );
}

function hitsSolid(object, target) {
  const { centerWorld, radiusWorld } = object.getBoundingInfo().boundingSphere;
  const { minimumWorld, maximumWorld } = target.getBoundingInfo().boundingBox;
  const nearest = Vector3.Clamp(centerWorld, minimumWorld, maximumWorld);
  return Vector3.Distance(centerWorld, nearest) <= (radiusWorld || 0.1) + SOLID_MARGIN;
}

// Its own score, floating above a target when the scene has no scoreboard
function addFloatingScore(id, object, goal) {
  const plane = BABYLON.MeshBuilder.CreatePlane(`gam_${id}`, { width: 1, height: 0.3 }, scene);
  plane.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
  scene.onBeforeRenderObservable.add(() => {
    const { x, y, z } = object.getAbsolutePosition();
    plane.position.set(x, y + 1.2, z);
    plane.isVisible = object.isVisible !== false && object.isEnabled();
  });
  const surface = BABYLON.GUI.AdvancedDynamicTexture.CreateForMesh(plane, 1024, 512, false);
  const frame = add(surface, "Rectangle", {
    cornerRadius: 20,
    thickness: 4,
    color: "white",
    background: "rgba(0,0,0,0.7)",
  });
  const text = add(frame, "TextBlock", { color: "white", fontSize: 80, textWrapping: true });
  return (count, required) => {
    text.text = `Goal: ${goal}\nRequired: ${required}\nCollected: ${count}`;
  };
}

function runIf(isEnabled, action) {
  if (isEnabled && action?.syncactions) runActions(action.syncactions);
}

class Target {
  constructor({ id, title, target, isSolid }, index) {
    this.id = id;
    this.object = objectsById[id];
    this.rules = target;
    this.isSolid = isSolid === true;
    this.countsPoints = target.gameplaytype === "Collect points";
    this.title = target.title || title || `Target ${index}`;
    this.required = this.countsPoints ? target.points || 1 : target.targetitems.length;
  }

  start() {
    this.score = 0;
    this.collected = new Set();
    this.touching = new Set();
    this.isReached = false;
    this.show(0, this.required);
  }

  isHitBy(object) {
    object.computeWorldMatrix(true);
    this.object.computeWorldMatrix(true);
    return this.isSolid ? hitsSolid(object, this.object) : touches(object, this.object);
  }

  collect(id) {
    if (this.collected.has(id)) return;
    this.collected.add(id);
    this.score++;
    this.show(this.score, this.required);
  }

  addPoints(id) {
    if (this.touching.has(id)) return; // still the same hit
    this.touching.add(id);
    const entry = (this.rules.targetPointObjects || []).find((object) => object.id === id);
    this.score += entry?.points || 1;
    this.show(this.score, this.required);
    if (this.isReached || this.score < this.required) return;
    this.isReached = true;
    runIf(this.rules.completeActionEnabled, this.rules.completeAction);
  }

  check(object) {
    if (!object?.isVisible || object === this.object) return;
    const { id } = object.objectData;
    const speed = this.countsPoints && object.physicsBody ? object.physicsBody.getLinearVelocity().length() : Infinity;
    if (speed < SLOWEST_HIT || !this.isHitBy(object)) {
      this.touching.delete(id);
      return;
    }
    runIf(this.rules.actionEnabled, this.rules.action);
    if (this.countsPoints) this.addPoints(id);
    else this.collect(id);
  }
}

let targets = [];

export function restartScoring() {
  for (const target of targets) target.start();
}

export function startScoring() {
  targets = sceneData.bodies
    .filter(({ id, isTarget, target }) => isTarget && target?.targetitems?.length && objectsById[id])
    .map((data, index) => new Target(data, index));
  const board = sceneData.bodies.find(({ type }) => type === "scorepanel");
  const goals = targets.map(({ title, countsPoints }) => ({
    title,
    goal: countsPoints ? "Collect Points" : "Collect Items",
  }));
  const show = board ? fillScoreboard(objectsById[board.id], goals) : [];
  if (board) rememberStart(objectsById[board.id]); // now that it has its size
  targets.forEach((target, i) => {
    target.show = show[i] || addFloatingScore(target.id, target.object, goals[i].goal);
    target.start();
  });
  if (!targets.length) return;
  scene.onBeforeRenderObservable.add(() => {
    for (const target of targets) target.rules.targetitems.forEach((id) => target.check(objectsById[id]));
  });
}
