// The physics bodies of the objects, and the joints between them.

import { objectsById, partsOf } from "../objects/registry.js";
import { hasPhysics, scene } from "../scene/engine.js";
import { sceneData } from "../scene/scene-data.js";

const { PhysicsAggregate, PhysicsMotionType, PhysicsShapeType, Vector3 } = BABYLON;

const SHAPES = {
  box: PhysicsShapeType.BOX,
  sphere: PhysicsShapeType.SPHERE,
  cylinder: PhysicsShapeType.CYLINDER,
};
const NO_ROTATION = BABYLON.Quaternion.Identity();

// The objects that fall and can be thrown
export const dynamicObjects = new Set();

const surfaceOf = ({ physics }) => ({
  restitution: physics?.restitution || 0.5,
  friction: physics?.friction || 0.5,
});

function hasGeometry(part) {
  return part instanceof BABYLON.AbstractMesh && part.getTotalVertices() > 0;
}

// The box round an object's parts, in the object's own directions and in metres, as Babylon.js wants it
function boxAround(object) {
  const rotation = object.rotationQuaternion?.clone();
  if (rotation) object.rotationQuaternion.copyFrom(NO_ROTATION);
  const euler = object.rotation.clone();
  object.rotation.setAll(0);
  object.computeWorldMatrix(true);

  // Of a hidden object all parts count
  const { min, max } = object.getHierarchyBoundingVectors(
    true,
    (part) => (part.isVisible || !object.isVisible) && part.isEnabled() && hasGeometry(part)
  );
  const isEmpty = !(max.x >= min.x) || max.equals(min);
  const size = isEmpty ? new Vector3(0.1, 0.1, 0.1) : max.subtract(min);
  const middle = isEmpty ? object.getAbsolutePosition() : Vector3.Center(min, max);
  const toObject = BABYLON.Matrix.Invert(object.getWorldMatrix());
  const center = Vector3.TransformCoordinates(middle, toObject).multiplyInPlace(object.absoluteScaling);

  if (rotation) object.rotationQuaternion.copyFrom(rotation);
  else object.rotation.copyFrom(euler);
  object.computeWorldMatrix(true);
  return { center, extents: Vector3.Maximize(size, new Vector3(0.001, 0.001, 0.001)) };
}

// The middle of an object's mass. A push beside it would turn the object.
export function middleOf(object) {
  const middle = object.physicsBody.getMassProperties().centerOfMass || Vector3.Zero();
  return middle.applyRotationQuaternion(object.absoluteRotationQuaternion).addInPlace(object.getAbsolutePosition());
}

// Gravity takes hold of a body only once something moves it
export function wake(object) {
  object.physicsBody.applyImpulse(new Vector3(0, -0.01, 0), middleOf(object));
}

// Puts a body where its object, or part of one, is now
export function moveBody(part) {
  const { physicsBody } = part;
  physicsBody.disablePreStep = false; // the plugin moves no body without it
  scene.getPhysicsEngine().getPhysicsPlugin().setPhysicsBodyTransformation(physicsBody, part);
  physicsBody.disablePreStep = !part.followsAnimation;
}

// The parts of a static model, and what is static in a group, are frozen one by one, each with its own body. Lets them
// follow while a hand or an action moves the object.
export function holdParts(object) {
  object.holders = (object.holders || 0) + 1;
  for (const part of object.getChildTransformNodes()) {
    part.hasBodyBehind = Boolean(part.physicsBody);
    if (!part.isWorldMatrixFrozen) continue;
    part.isFrozenOnRelease = true;
    part.unfreezeWorldMatrix();
  }
}

// Their bodies and what was frozen stay where the object is now
export function leaveParts(object) {
  object.holders--;
  if (object.holders > 0) return;
  for (const part of object.getChildTransformNodes()) {
    const { physicsBody, hasBodyBehind, isFrozenOnRelease } = part;
    part.hasBodyBehind = part.isFrozenOnRelease = false;
    if (part.followsAnimation) {
      if (physicsBody) physicsBody.disablePreStep = false; // an animation still moves this part
      continue;
    }
    part.computeWorldMatrix(true);
    if (hasBodyBehind && physicsBody) moveBody(part);
    if (isFrozenOnRelease) part.freezeWorldMatrix();
  }
}

// With their shapes: a model's takes as much memory as the model
export function removeBodies(object) {
  for (const { physicsBody } of partsOf(object)) {
    const shape = physicsBody?.shape;
    physicsBody?.dispose();
    shape?.dispose();
  }
}

export function addDynamicBody(object) {
  const { objectData: data } = object;
  const mass = data.physics?.mass || 0.9;
  object.unfreezeWorldMatrix();
  object.computeWorldMatrix(true);
  const shape = data.type === "3dobject" ? PhysicsShapeType.BOX : SHAPES[data.type] ?? PhysicsShapeType.BOX;
  const size = data.type === "3dobject" ? boxAround(object) : {};
  const { body } = new PhysicsAggregate(object, shape, { mass, ...surfaceOf(data), ...size }, scene);
  body.setMotionType(PhysicsMotionType.DYNAMIC);
  wake(object);
  dynamicObjects.add(object);
}

function hasCleanTriangles(mesh) {
  const positions = mesh.getVerticesData("position");
  return positions?.length >= 9 && mesh.getIndices()?.length >= 3 && positions.every(isFinite);
}

// What moves by itself takes its body along; the rest is frozen, which costs nothing to draw
function rest(part) {
  if (part.followsAnimation) part.physicsBody.disablePreStep = false;
  else part.freezeWorldMatrix();
}

function addStaticBody(part, shape, data, size) {
  part.unfreezeWorldMatrix();
  part.computeWorldMatrix(true);
  const { shape: made } = new PhysicsAggregate(part, shape, { mass: 0, ...surfaceOf(data), ...size }, scene);
  if (data.isSolid === false && data.isTarget) made.isTrigger = true; // things pass through it
  rest(part);
}

// `asBoxes`: a simple box for each part of a model, for one shown very small
export function addStaticBodies(object, asBoxes = false) {
  const { objectData: data } = object;
  if (data.type !== "3dobject") {
    addStaticBody(object, SHAPES[data.type] ?? PhysicsShapeType.BOX, data);
    return;
  }
  for (const part of object.getChildMeshes().filter(hasGeometry)) {
    if (asBoxes) {
      part.unfreezeWorldMatrix();
      addStaticBody(part, PhysicsShapeType.BOX, data, boxAround(part));
    } else {
      // A solid model is filled; any other keeps its openings
      const keepsOpenings = data.isSolid !== true && hasCleanTriangles(part);
      addStaticBody(part, keepsOpenings ? PhysicsShapeType.MESH : PhysicsShapeType.CONVEX_HULL, data);
    }
  }
  // The model itself gets a tiny one, which grabbing and pushing act on
  const extents = new Vector3(0.01, 0.01, 0.01);
  new PhysicsAggregate(object, PhysicsShapeType.BOX, { mass: 0, ...surfaceOf(data), extents }, scene);
  rest(object);
}

// `scale`: the size in which the scene is shown. When it is shown small, boxes are good enough.
export function createBodies(scale = 1) {
  if (!hasPhysics) return;
  dynamicObjects.clear();
  const objects = Object.values(objectsById).filter((object) => {
    const { type, isthrowable, isgrabbable, isStaticObject, physics } = object.objectData;
    // Havok can't make a body from the points of a splat
    if (type === "info" || object.isSplat) return false;
    return isthrowable || isgrabbable || isStaticObject || physics?.mass !== undefined;
  });
  const isDynamic = ({ objectData: data }) => !data.isStaticObject && (data.isthrowable || data.physics?.mass > 0);

  // What stays in place first, so that what falls lands on it instead of starting inside it
  for (const object of objects) {
    if (!isDynamic(object)) addStaticBodies(object, scale !== 1);
  }
  for (const object of objects) {
    if (isDynamic(object)) addDynamicBody(object);
  }
}

// `among`: only the joints of these objects.
export function createJoints(scale = 1, among = Object.values(objectsById)) {
  if (!hasPhysics) return;
  for (const { bodies = [], constraint } of sceneData.constraints || []) {
    const objects = bodies.map((id) => objectsById[id]);
    const [first, second] = objects.map((object) => object?.physicsBody);
    if (!first || !second || !constraint || !objects.some((object) => among.includes(object))) continue;
    const options = { ...constraint.data };
    if (options.maxDistance) options.maxDistance *= scale;
    try {
      const type = BABYLON.PhysicsConstraintType[constraint.value];
      first.addConstraint(second, new BABYLON.PhysicsConstraint(type, options, scene));
    } catch (error) {
      console.warn("This joint can't be made:", constraint, error);
    }
  }
}

// New bodies for an object and what is inside it, in their size now. They go on as the old ones did: held, thrown …
export function remakeBodies(object, scale) {
  const before = partsOf(object)
    .filter(({ physicsBody }) => physicsBody)
    .map((part) => {
      const { physicsBody: body } = part;
      return {
        part,
        motion: body.getMotionType(),
        disablePreStep: body.disablePreStep,
        isTrigger: Boolean(body.shape?.isTrigger),
        velocity: body.getLinearVelocity(),
        spin: body.getAngularVelocity(),
      };
    });
  const objects = before.map(({ part }) => part).filter(({ objectData }) => objectData);
  removeBodies(object);
  for (const one of objects) {
    if (dynamicObjects.has(one)) addDynamicBody(one);
    else addStaticBodies(one, scale !== 1);
  }
  for (const { part, motion, disablePreStep, isTrigger, velocity, spin } of before) {
    const { physicsBody: body } = part;
    if (!body) continue;
    body.setMotionType(motion);
    body.disablePreStep = disablePreStep;
    body.shape.isTrigger = isTrigger;
    if (motion === PhysicsMotionType.STATIC) continue;
    body.setLinearVelocity(velocity);
    body.setAngularVelocity(spin);
    if (motion === PhysicsMotionType.DYNAMIC) wake(part);
  }
  createJoints(scale, objects);
}
