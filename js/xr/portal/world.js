// The world behind a portal's door: a 360° picture or video, or the six pictures of a cube map, on a large sphere.

import { videoPicture } from "../../media/video-pictures.js";
import { scene } from "../../scene/engine.js";

const { Color3, CubeTexture, StandardMaterial, Texture, VideoTexture } = BABYLON;

const CUBE_SIDES = ["px.jpg", "py.jpg", "pz.jpg", "nx.jpg", "ny.jpg", "nz.jpg"];
const WAITING_COLOR = new Color3(0.1, 0.1, 0.1);

function pictureMaterial(url) {
  const material = new StandardMaterial("portalSphereMat", scene);
  material.disableLighting = true;
  if (/\.(jpg|jpeg|png|webp)$/i.test(url)) {
    material.emissiveTexture = new Texture(url, scene);
    material.emissiveTexture.uAng = Math.PI;
    material.backFaceCulling = false;
  } else {
    material.reflectionTexture = new CubeTexture(url.replace(/\/?$/, "/"), scene, CUBE_SIDES);
    material.reflectionTexture.coordinatesMode = Texture.SKYBOX_MODE;
  }
  return material;
}

// Shows a picture of the video until the video plays
class VideoWorld {
  constructor(url) {
    this.url = url;
    this.video = null;
    this.picture = null;
    this.material = new StandardMaterial("portalVideoMat", scene);
    this.material.backFaceCulling = false;
    this.material.diffuseColor = WAITING_COLOR;
    this.showPicture();
  }

  show(texture) {
    this.material.diffuseColor = Color3.White();
    this.material.diffuseTexture = texture;
    this.material.emissiveTexture = texture;
  }

  async showPicture() {
    const { image } = await videoPicture(this.url);
    if (!image || this.video || this.isGone) return;
    const picture = new Texture(image, scene, {
      invertY: true, // the way up in which the video's own texture shows its frames
      forcedExtension: ".jpg",
      onLoad: () => {
        if (this.video || this.isGone) {
          picture.dispose();
          return;
        }
        this.picture = picture;
        this.show(picture);
      },
    });
    picture.uAng = Math.PI;
  }

  // Its video element, loaded and playing without sound
  load() {
    if (this.video || this.isGone) return this.video?.video || null;
    const options = { autoPlay: true, loop: true, muted: true };
    const { TRILINEAR_SAMPLINGMODE } = Texture;
    this.video = new VideoTexture("portalVideo", this.url, scene, true, false, TRILINEAR_SAMPLINGMODE, options);
    this.video.uAng = Math.PI;
    this.video.video.playsInline = true;
    this.video.video.addEventListener(
      "playing",
      () => {
        if (this.isGone) return;
        this.show(this.video);
        this.picture?.dispose();
        this.picture = null;
      },
      { once: true }
    );
    return this.video.video;
  }

  dispose() {
    this.isGone = true;
    this.video?.dispose();
    this.picture?.dispose();
  }
}

export function makeWorld(url, isVideo) {
  const sphere = BABYLON.MeshBuilder.CreateSphere("panoSphere_portal", { segments: 32, diameter: 1000 }, scene);
  sphere.flipFaces(true);
  sphere.renderingGroupId = 1; // after the invisible walls that hide it
  const video = isVideo ? new VideoWorld(url) : null;
  sphere.material = video ? video.material : pictureMaterial(url);
  return {
    sphere,
    loadVideo: () => video.load(),
    dispose() {
      video?.dispose();
      sphere.dispose(false, true);
    },
  };
}
