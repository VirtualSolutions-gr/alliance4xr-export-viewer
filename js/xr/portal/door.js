// The glowing door of a portal, and the invisible walls around the viewer that hide the world behind it.
//
// Adapted from the "AR Portal" WebXR demo in the Babylon.js documentation, Apache License 2.0
// (licenses/Apache-2.0.txt). Changed: it opens onto 360° pictures and videos instead of a 3D world, it faces the
// viewer, its walls are placed directly, and it cleans up after itself. See THIRD-PARTY-NOTICES.md.

import { scene } from "../../scene/engine.js";

const { Color3, MeshBuilder, StandardMaterial, Vector3 } = BABYLON;

const GLOW = new Color3(0.35, 0.96, 0.88);
const THIN = 0.001;

// Name, middle and size, in metres, seen from the door: x to its right, y up, z through it. The viewer stands in the
// room that these walls make; the front has the opening of the door.
const ROOM = [
  ["occFloor", [0, 0, -3.5], [7, THIN, 7]],
  ["occTop", [0, 3, -3.5], [7, THIN, 7]],
  ["occBack", [0, 3, -7], [7, 7, THIN]],
  ["occRight", [3.4, 1, -3.5], [THIN, 7, 7]],
  ["occLeft", [-3.4, 1, -3.5], [THIN, 7, 7]],
];
const FRONT = [500, 500, THIN];
const OPENING = [1, 2, 0.01];
const DOOR_MIDDLE = [0, 1, 0];
const FRAME = [
  ["pilar1", [-0.5, 1, 0.05], [0.1, 2, 0.1]],
  ["pilar2", [0.5, 1, 0.05], [0.1, 2, 0.1]],
  ["pilar3", [0, 2, 0.05], [1.1, 0.1, 0.1]],
];
// From Babylon.js's snippet server. Without it the door has no particles.
const PARTICLES = { pilar1: "UY098C#489", pilar2: "UY098C#489", pilar3: "UY098C#488" };

function makeBox(name, middle, [width, height, depth], parent) {
  const box = MeshBuilder.CreateBox(name, { width, height, depth }, scene);
  box.parent = parent;
  box.position.set(...middle);
  return box;
}

function makeWalls(door) {
  const front = makeBox("front_portal", [0, 0, 0], FRONT, null);
  const opening = makeBox("hole_portal", [0, 0, 0], OPENING, null);
  const frontShape = BABYLON.CSG.FromMesh(front);
  const openingShape = BABYLON.CSG.FromMesh(opening);
  const wall = frontShape.subtract(openingShape).toMesh("occluder", null, scene);
  const doorway = openingShape.subtract(frontShape).toMesh("occluderR", null, scene);
  front.dispose();
  opening.dispose();
  for (const mesh of [wall, doorway]) {
    mesh.parent = door;
    mesh.position.set(...DOOR_MIDDLE);
  }
  const room = [wall, ...ROOM.map(([name, middle, size]) => makeBox(name, middle, size, door))];

  const material = new StandardMaterial("occMat", scene);
  material.disableLighting = true;
  material.forceDepthWrite = true;
  for (const mesh of [doorway, ...room]) {
    mesh.material = material;
    mesh.visibility = 0.001; // not seen, but it hides what is behind it
    mesh.isPickable = false;
  }
  return { room, doorway };
}

function makeFrame(door) {
  const material = new StandardMaterial("neonMaterial", scene);
  material.emissiveColor = GLOW;
  const glow = new BABYLON.GlowLayer("glow", scene, {
    mainTextureSamples: 4,
    mainTextureFixedSize: 256,
    blurKernelSize: 100,
  });
  const particles = [];
  for (const [name, middle, size] of FRAME) {
    const pillar = makeBox(name, middle, size, door);
    pillar.material = material;
    glow.addIncludedOnlyMesh(pillar);
    BABYLON.ParticleHelper.ParseFromSnippetAsync(PARTICLES[name], scene, false).then(
      (system) => {
        if (pillar.isDisposed()) {
          system.dispose();
          return;
        }
        system.emitter = pillar;
        particles.push(system);
      },
      () => {}
    );
  }
  return { glow, particles };
}

// `forward`: the direction through the door, away from the viewer
export function makeDoor(place, forward) {
  const door = new BABYLON.TransformNode("portalPivot", scene);
  door.position.copyFrom(place);
  door.rotation.y = Math.atan2(forward.x, forward.z);
  const { room, doorway } = makeWalls(door);
  const { glow, particles } = makeFrame(door);

  const toViewer = new Vector3();
  return {
    // Past the door's plane, in the direction it faces
    isViewerInside() {
      scene.activeCamera.position.subtractToRef(place, toViewer);
      return Vector3.Dot(toViewer, forward) > 0;
    },
    // Outside, the walls hide the other world. Inside, only the doorway shows the room.
    setInside(isInside) {
      for (const wall of room) wall.isVisible = !isInside;
      doorway.isVisible = isInside;
    },
    dispose() {
      for (const system of particles) system.dispose();
      glow.dispose();
      door.dispose(false, true);
    },
  };
}
