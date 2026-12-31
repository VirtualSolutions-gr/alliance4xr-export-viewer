// Lines and ropes between two objects.

import { engine, scene } from "../scene/engine.js";
import { sceneData } from "../scene/scene-data.js";
import { toColor } from "./materials.js";
import { objectsById } from "./registry.js";

const { Vector3 } = BABYLON;

const GRAVITY = 9.8;
const DAMPING = 0.98;
const PULL = 80; // how hard a stretched rope pulls its objects back

export const ropes = []; // { data, start, end, segments, points }
export const strands = []; // the meshes of all lines and ropes, which belong to no object

export function createLines() {
  for (const line of sceneData.lines || []) {
    const [start, end] = (line.bodies || []).map((id) => objectsById[id]);
    if (!start || !end) continue;
    const points = [start.position, end.position];
    const mesh = BABYLON.MeshBuilder.CreateLines(`line_${line.id}`, { points }, scene);
    mesh.color = toColor(line.color);
    strands.push(mesh);
  }
}

function placeSegment(segment, from, to) {
  const along = to.subtract(from);
  const length = along.length();
  segment.setAbsolutePosition(Vector3.Center(from, to));
  segment.scaling.y = length || 0.001;
  if (length < 0.0001) return;
  BABYLON.Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly, along.normalize(), segment.rotationQuaternion);
}

// The points of a rope that hangs free, or lies on the floor between its ends
function restingPoints({ id, segments, length, groundCollide }, start, end) {
  const straight = Vector3.Distance(start, end);
  const ropeLength = length || straight;
  const steps = Array.from({ length: segments + 1 }, (_step, i) => i / segments);

  const sag = Math.max(0, ropeLength - straight) * 0.5;
  const hanging = steps.map((t) => {
    const point = Vector3.Lerp(start, end, t);
    point.y -= sag * 4 * t * (1 - t);
    return point;
  });
  if (!groundCollide) return hanging;

  const down = Math.max(0, start.y);
  const up = Math.max(0, end.y);
  const lying = ropeLength - down - up;
  if (lying <= 0) {
    for (const point of hanging) point.y = Math.max(point.y, 0);
    return hanging;
  }
  const floorStart = new Vector3(start.x, 0, start.z);
  const floorEnd = new Vector3(end.x, 0, end.z);
  const floorDistance = Vector3.Distance(floorStart, floorEnd);
  const direction = floorDistance > 0.0001 ? floorEnd.subtract(floorStart).normalize() : Vector3.Right();
  // What is too long lies in an arch, to one side
  const arch = Math.min(0.8, Math.max(0, lying - floorDistance) / (2 * Math.PI)) * (id % 3 === 0 ? -1 : 1);
  const sideways = new Vector3(-direction.z, 0, direction.x).scale(arch);
  const landsAt = down / ropeLength;
  const risesAt = (down + lying) / ropeLength;
  return steps.map((t) => {
    if (t <= landsAt && landsAt > 0) return Vector3.Lerp(start, floorStart, t / landsAt);
    if (t > risesAt) return Vector3.Lerp(floorEnd, end, (t - risesAt) / (1 - risesAt));
    const part = (t - landsAt) / (risesAt - landsAt);
    return Vector3.Lerp(floorStart, floorEnd, part).addInPlace(sideways.scale(Math.sin(part * Math.PI)));
  });
}

export function createRopes() {
  for (const entry of sceneData.ropes || []) {
    const start = objectsById[entry.startObjectId];
    const end = objectsById[entry.endObjectId];
    if (!entry.enabled || !start || !end) continue;
    const data = { ...entry, segments: Math.max(2, Math.min(200, entry.segments || 10)) };

    const material = new BABYLON.StandardMaterial(`ropeMat_${data.id}`, scene);
    material.diffuseColor = toColor(data.color || "#8B6914");
    start.computeWorldMatrix(true);
    end.computeWorldMatrix(true);
    const points = restingPoints(data, start.getAbsolutePosition(), end.getAbsolutePosition());

    const segments = points.slice(1).map((point, i) => {
      const options = { height: 1, diameter: data.diameter || 0.05, tessellation: 6 };
      const segment = BABYLON.MeshBuilder.CreateCylinder(`rope_${data.id}_${i}`, options, scene);
      segment.rotationQuaternion = BABYLON.Quaternion.Identity();
      segment.material = material;
      segment.isPickable = false;
      placeSegment(segment, points[i], point);
      return segment;
    });
    strands.push(...segments);
    ropes.push({
      data,
      start,
      end,
      segments,
      points: points.map((point) => ({ now: point, before: point.clone() })),
    });
  }
  if (ropes.length) scene.onBeforeRenderObservable.add(() => ropes.forEach(updateRope));
}

// As they hang at the start, before anything pulls them
export function layRopes() {
  for (const { data, start, end, segments, points } of ropes) {
    const resting = restingPoints(data, start.getAbsolutePosition(), end.getAbsolutePosition());
    points.forEach(({ now, before }, i) => {
      now.copyFrom(resting[i]);
      before.copyFrom(resting[i]);
    });
    for (const segment of segments) segment.isVisible = true;
  }
}

// Verlet integration: each point keeps its speed and falls, then the points are pulled to the right distance
function swing({ data, points }, start, end) {
  const time = Math.min(engine.getDeltaTime() / 1000, 0.05);
  const inner = points.slice(1, -1);
  for (const point of inner) {
    const speed = point.now.subtract(point.before).scaleInPlace(DAMPING);
    point.before.copyFrom(point.now);
    point.now.addInPlace(speed);
    point.now.y -= GRAVITY * time * time;
  }

  const first = points[0];
  const last = points[points.length - 1];
  const holdEnds = () => {
    first.now.copyFrom(start);
    last.now.copyFrom(end);
  };
  holdEnds();
  const spacing = data.length / (points.length - 1);
  const between = new Vector3();
  for (let round = 0; round < 4; round++) {
    for (let i = 0; i < points.length - 1; i++) {
      points[i + 1].now.subtractToRef(points[i].now, between);
      const distance = between.length();
      if (distance < 0.0001) continue;
      between.scaleInPlace((distance - spacing) / distance / 2);
      points[i].now.addInPlace(between);
      points[i + 1].now.subtractInPlace(between);
    }
    holdEnds();
  }

  if (!data.groundCollide) return;
  for (const point of inner) {
    if (point.now.y < 0) point.now.y = point.before.y = 0;
  }
}

// Keeps two objects no further apart than their rope is long
function holdTogether({ data, start, end }, startPoint, endPoint) {
  const direction = endPoint.subtract(startPoint);
  const excess = direction.length() - data.length;
  if (excess <= 0.001) return;
  direction.normalize();
  // What the start does; the end does the opposite
  const movable = [
    [start, 1],
    [end, -1],
  ].filter(([{ physicsBody }]) => physicsBody && physicsBody.getMotionType() !== BABYLON.PhysicsMotionType.STATIC);
  if (!movable.length) return;
  const share = 1 / movable.length;

  if (!data.noBounce) {
    for (const [object, way] of movable) {
      object.physicsBody.applyImpulse(direction.scale(way * share * PULL * excess), object.getAbsolutePosition());
    }
    return;
  }
  const speedOf = (object) => object.physicsBody?.getLinearVelocity() || Vector3.Zero();
  const partingSpeed = Vector3.Dot(speedOf(end).subtract(speedOf(start)), direction);
  for (const [object, way] of movable) {
    object.position.addInPlace(direction.scale(way * share * excess));
    object.physicsBody.disablePreStep = false;
    if (partingSpeed <= 0) continue;
    object.physicsBody.setLinearVelocity(speedOf(object).add(direction.scale(way * share * partingSpeed)));
  }
}

function updateRope(rope) {
  const start = rope.start.getAbsolutePosition();
  const end = rope.end.getAbsolutePosition();
  let points;
  if (rope.data.length > 0) {
    swing(rope, start, end);
    points = rope.points.map((point) => point.now);
  } else {
    points = restingPoints(rope.data, start, end);
  }
  rope.segments.forEach((segment, i) => placeSegment(segment, points[i], points[i + 1]));
  if (rope.data.length > 0) holdTogether(rope, start, end);
}
