// The Babylon.js engine and scene, with physics, a camera and a light.

const canvas = document.getElementById("renderCanvas");

// With these options Gaussian splats are drawn correctly on Quest headsets, also in passthrough
export const engine = new BABYLON.Engine(
  canvas,
  false,
  {
    preserveDrawingBuffer: true,
    stencil: true,
    useHighPrecisionFloats: true,
    antialias: true,
    xrCompatible: true,
    multiview: true,
    adaptToDeviceRatio: false,
  },
  false
);

export const scene = new BABYLON.Scene(engine);

async function startPhysics() {
  try {
    const plugin = new BABYLON.HavokPlugin(true, await HavokPhysics());
    return scene.enablePhysics(new BABYLON.Vector3(0, -9.81, 0), plugin);
  } catch (error) {
    console.warn("No physics: Havok didn't load.", error);
    return false;
  }
}

// Without it the scene still shows, but nothing falls or can be thrown
export const hasPhysics = await startPhysics();

export const camera = new BABYLON.ArcRotateCamera(
  "camera",
  -Math.PI / 2,
  Math.PI / 3,
  10,
  BABYLON.Vector3.Zero(),
  scene
);
camera.attachControl(canvas, true);
camera.lowerRadiusLimit = 0.5;
camera.upperRadiusLimit = 200;
camera.wheelPrecision = 20;
camera.panningSensibility = 200;
camera.minZ = 0.01;

const light = new BABYLON.HemisphericLight("hemiLight", new BABYLON.Vector3(0, 1, 0), scene);
light.intensity = 1.2;
light.groundColor = new BABYLON.Color3(0.3, 0.3, 0.35);
