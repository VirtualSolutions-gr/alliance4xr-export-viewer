// The sky, the glowing floor, and the ground that objects rest on.

import { hasPhysics, scene } from "./engine.js";
import { FLOOR_FRAGMENT, FLOOR_VERTEX, SKY_FRAGMENT, SKY_VERTEX } from "./stage-shaders.js";

const SKY_COLORS = {
  zenith: "#142c52",
  above: "#4f8bb8",
  horizon: "#c9e6f2",
  below: "#5f9abd",
  nadir: "#16304f",
  warmth: "#ffdcd2",
};
const FLOOR_COLOR = "#d4f1ff";
const BACKGROUND = new BABYLON.Color4(0.25, 0.44, 0.58, 1);
const TRANSPARENT = new BABYLON.Color4(0, 0, 0, 0);

// In metres
const GROUND_SIZE = 40;
const FLOOR_MIN_SIZE = 10;
const FLOOR_MAX_REACH = 5000;

scene.clearColor = BACKGROUND;

const skyMaterial = new BABYLON.ShaderMaterial(
  "stageSky",
  scene,
  { vertexSource: SKY_VERTEX, fragmentSource: SKY_FRAGMENT },
  { attributes: ["position"], uniforms: ["worldViewProjection", ...Object.keys(SKY_COLORS)] }
);
for (const [name, color] of Object.entries(SKY_COLORS)) {
  skyMaterial.setColor3(name, BABYLON.Color3.FromHexString(color));
}
skyMaterial.backFaceCulling = false;
skyMaterial.disableDepthWrite = true;

const sky = BABYLON.MeshBuilder.CreateSphere("stageSky", { diameter: 900, segments: 16 }, scene);
sky.material = skyMaterial;
sky.infiniteDistance = true; // goes where the viewer goes
sky.alwaysSelectAsActiveMesh = true;
sky.isPickable = false;

// What things rest on and where one teleports: 40 x 40 m, or more to reach objects standing beyond. The part that
// glows is 10 x 10 m, or more to reach all the objects (fitFloor).
export const ground = BABYLON.MeshBuilder.CreateGround("ground", { width: GROUND_SIZE, height: GROUND_SIZE }, scene);
const floorMaterial = new BABYLON.ShaderMaterial(
  "stageFloor",
  scene,
  { vertexSource: FLOOR_VERTEX, fragmentSource: FLOOR_FRAGMENT },
  {
    attributes: ["position", "normal"],
    needAlphaBlending: true,
    uniforms: ["world", "worldViewProjection", "lower", "middle", "halfSize", "glow"],
  }
);
floorMaterial.alphaMode = BABYLON.Constants.ALPHA_COMBINE;
floorMaterial.backFaceCulling = false;
floorMaterial.disableDepthWrite = true;
floorMaterial.setColor3("glow", BABYLON.Color3.FromHexString(FLOOR_COLOR));
floorMaterial.setFloat("lower", 0.02); // drawn 2 cm lower, under what stands on the ground
ground.material = floorMaterial;

// Catches what falls through the ground
const safetyFloor = BABYLON.MeshBuilder.CreateGround("safetyFloor", { width: 200, height: 200 }, scene);
safetyFloor.position.y = -0.5;
safetyFloor.isVisible = false;
safetyFloor.isPickable = false;

function makeSolid(mesh, restitution) {
  if (!hasPhysics) return;
  mesh.physicsBody?.dispose();
  const options = { mass: 0, restitution, friction: 0.8 };
  new BABYLON.PhysicsAggregate(mesh, BABYLON.PhysicsShapeType.BOX, options, scene);
}
makeSolid(safetyFloor, 0.3);

export function isStage(mesh) {
  return mesh === sky || mesh === ground || mesh === safetyFloor;
}

// From where to where the glowing floor goes along one axis, for objects standing between min and max
function floorSpan(min, max, margin) {
  const half = FLOOR_MIN_SIZE / 2;
  return [
    min < -half ? Math.max(-FLOOR_MAX_REACH, Math.floor(min - margin)) : -half,
    max > half ? Math.min(FLOOR_MAX_REACH, Math.ceil(max + margin)) : half,
  ];
}

// Makes the ground and the glowing floor reach the objects, which stand between the corners min and max
export function fitFloor(min, max) {
  const margin = Math.min(20, Math.max(1, Math.max(max.x - min.x, max.z - min.z) * 0.1));
  const [x0, x1] = floorSpan(min.x, max.x, margin);
  const [z0, z1] = floorSpan(min.z, max.z, margin);

  const half = GROUND_SIZE / 2;
  const groundX = [Math.min(-half, x0), Math.max(half, x1)];
  const groundZ = [Math.min(-half, z0), Math.max(half, z1)];
  ground.scaling.set((groundX[1] - groundX[0]) / GROUND_SIZE, 1, (groundZ[1] - groundZ[0]) / GROUND_SIZE);
  ground.position.set((groundX[0] + groundX[1]) / 2, 0, (groundZ[0] + groundZ[1]) / 2);
  ground.computeWorldMatrix(true);
  makeSolid(ground, 0.5);

  floorMaterial.setVector2("halfSize", new BABYLON.Vector2((x1 - x0) / 2, (z1 - z0) / 2));
  floorMaterial.setVector2(
    "middle",
    new BABYLON.Vector2((x0 + x1) / 2 - ground.position.x, (z0 + z1) / 2 - ground.position.z)
  );
}
fitFloor(BABYLON.Vector3.Zero(), BABYLON.Vector3.Zero());

// In AR the room is the background, and a 360° view surrounds the viewer. Only the look goes away: objects still rest
// on the ground, and teleporting still lands on it.
const hiddenFor = { ar: false, view360: false };

export function showStage(reason, shown) {
  hiddenFor[reason] = !shown;
  sky.setEnabled(!hiddenFor.ar);
  ground.isVisible = !hiddenFor.ar && !hiddenFor.view360;
  scene.clearColor = hiddenFor.ar ? TRANSPARENT : BACKGROUND;
}
