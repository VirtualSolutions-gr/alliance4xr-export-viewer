// A video on an object. It shows a picture until it plays, and the frame where it stopped after that. A stopped video
// is unloaded, and goes on from where it was the next time.

import { scene } from "../scene/engine.js";
import { pictureOfFrame, videoPicture } from "./video-pictures.js";
import { addPlayer, removePlayer } from "./video-sound.js";

const { Color3, Texture } = BABYLON;

const WAITING_COLOR = new Color3(0.15, 0.15, 0.15); // until there is a picture
const PICTURE_DELAY_MS = 500; // the video that is heard at the start plays by then, and needs none

const players = new Map(); // object id -> its video

class ObjectVideo {
  constructor(id, mesh, url, { opacity, is360 = false, turn = 0, selfLit = false, onMissing = () => {} }) {
    Object.assign(this, { id, url, turn, selfLit, onMissing, uAng: is360 ? Math.PI : 0 });
    this.shown = null; // the texture on the object: a picture's or the video's
    this.video = null; // the video's texture, while it is loaded
    this.isStopping = false;
    this.isGone = false;
    this.resumeAt = 0;

    this.material = new BABYLON.StandardMaterial(`videoMat_${id}`, scene);
    this.material.backFaceCulling = false;
    this.material.disableLighting = selfLit;
    if (opacity < 1) this.material.alpha = opacity;
    this.show(null);
    mesh.material = this.material;
    setTimeout(() => this.showFirstPicture(), PICTURE_DELAY_MS);
  }

  show(texture) {
    const old = this.shown;
    this.shown = texture;
    this.material.diffuseTexture = texture;
    this.material.diffuseColor = texture ? Color3.White() : WAITING_COLOR;
    if (this.selfLit) this.material.emissiveColor = this.material.diffuseColor;
    if (old && old !== texture && old !== this.video) old.dispose();
  }

  async showFirstPicture() {
    if (this.video) return;
    const { image, isMissing } = await videoPicture(this.url);
    if (this.isGone || this.video || this.shown) return;
    if (isMissing) this.fail();
    else if (image) this.showPicture(image);
  }

  // Resolves once the picture is loaded, and shown if it is still needed
  showPicture(image) {
    return new Promise((resolve) => {
      const texture = new Texture(image, scene, {
        noMipmap: true,
        invertY: true, // the way up in which the video's own texture shows its frames
        samplingMode: Texture.BILINEAR_SAMPLINGMODE,
        forcedExtension: ".jpg",
        onLoad: () => {
          if (this.isGone || (this.video && !this.isStopping)) texture.dispose();
          else this.show(texture);
          resolve();
        },
        onError: () => {
          texture.dispose();
          resolve();
        },
      });
      texture.uAng = this.uAng;
      texture.wAng = this.turn;
    });
  }

  start() {
    if (this.isGone) return null;
    this.isStopping = false;
    if (!this.video) this.load();
    return this.video.video;
  }

  load() {
    const options = { autoPlay: true, loop: true, muted: true };
    const texture = new BABYLON.VideoTexture(
      `videoTex_${this.id}`,
      [this.url],
      scene,
      false,
      false,
      Texture.BILINEAR_SAMPLINGMODE,
      options
    );
    texture.uAng = this.uAng;
    texture.wAng = this.turn;
    this.video = texture;

    const { video } = texture;
    const once = (target, type, listener) => {
      target.addEventListener(type, () => this.video === texture && listener(), { once: true });
    };
    video.playsInline = true;
    once(video.querySelector("source"), "error", () => this.fail());
    once(video, "loadedmetadata", () => {
      if (this.resumeAt) video.currentTime = this.resumeAt;
    });
    once(video, "playing", () => {
      if (!this.isStopping) this.show(texture);
    });
  }

  unload() {
    const texture = this.video;
    if (this.shown === texture) this.show(null);
    this.video = null;
    this.isStopping = false;
    texture?.dispose(); // also stops the download
  }

  // Stops the video. Its last frame takes its place before it is unloaded.
  async rest() {
    if (!this.video || this.isStopping) return;
    this.isStopping = true;
    const texture = this.video;
    const { video } = texture;
    video.pause();
    this.resumeAt = video.currentTime || this.resumeAt;
    const isStillResting = () => this.isStopping && this.video === texture;

    const hasFrame = this.shown === texture && video.readyState >= 2;
    const frame = hasFrame ? await pictureOfFrame(video).catch(() => null) : null;
    const image = frame || (await videoPicture(this.url)).image;
    if (image && isStillResting()) await this.showPicture(image);
    if (frame) URL.revokeObjectURL(frame);
    if (isStillResting()) this.unload();
  }

  fail() {
    console.warn("This video didn't load:", this.url);
    this.dispose();
    this.onMissing();
  }

  dispose() {
    this.isGone = true;
    if (players.get(this.id) === this) {
      players.delete(this.id);
      removePlayer(this.id);
    }
    this.unload();
    this.show(null);
  }
}

// `options`: { opacity, is360, turn, selfLit, soundOn, onMissing }
export function showVideoOn(id, mesh, url, options) {
  removeVideoFrom(id);
  const player = new ObjectVideo(id, mesh, url, options);
  players.set(id, player);
  addPlayer(id, mesh, options.soundOn, player);
}

export function removeVideoFrom(id) {
  const player = players.get(id);
  player?.dispose();
  player?.material.dispose();
}
