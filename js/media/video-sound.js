// Which video plays. Only the one that is heard does; every other one shows a picture and isn't even loaded.
//
// Heard is the nearest of the videos that should have sound: those their creator left with sound, and those the viewer
// started. One that the viewer started stays until they move away or start another. When they stop the video that is
// heard, nothing plays until they move away. An open portal or 360° view is all around the viewer: it counts as the
// nearest, and plays on without sound when it isn't the one heard.

import { scene } from "../scene/engine.js";
import { addSoundButton, drawSoundButtons, placeSoundButtons, removeSoundButtons } from "./sound-buttons.js";

const CHECK_MS = 300;
const CLEARLY_NEARER = 0.5; // metres
const MOVED_AWAY = 2; // metres
const ICON_EVENTS = ["play", "pause", "volumechange"];

// By the id of the object, or of the portal: { id, object, soundOn, creatorSoundOn, player, portal, video, buttons }.
// `player` starts and stops the object's own video; `portal` is the open portal or 360° view that took its place.
const entries = new Map();

let heard = null;
let started = null; // { entry, at }: the one the viewer started, and where they were
let stoppedAt = null; // where they stopped the one heard
let isOnHold = false;
let hasInteracted = false;
let lastCheck = 0;

const viewerPlace = () => scene.activeCamera.globalPosition;
const isNear = (place) => BABYLON.Vector3.Distance(viewerPlace(), place) <= MOVED_AWAY;
const canPlay = (entry) => !entry.video?.error && Boolean(entry.portal || entry.player);
const isTracked = (entry) => entries.get(entry?.id) === entry;

function play(video, withSound) {
  video.muted = !withSound;
  video.play().catch((error) => {
    if (error.name !== "NotAllowedError") return;
    video.muted = true; // browsers allow sound only after a click
    video.play().catch(() => {});
  });
}

function setVideo(entry, video) {
  if (entry.video === video) return;
  for (const type of ICON_EVENTS) {
    entry.video?.removeEventListener(type, entry.redraw);
    video?.addEventListener(type, entry.redraw);
  }
  entry.video = video;
  entry.redraw();
}

function start(entry, withSound) {
  if (!entry.video) {
    const video = entry.portal ? entry.portal.load() : entry.player.start();
    if (!video) return;
    setVideo(entry, video);
  }
  if (entry.video.paused) play(entry.video, withSound);
  else if (withSound) entry.video.muted = false;
}

function stop(entry) {
  if (entry.portal) {
    if (entry.video) entry.video.muted = true;
  } else if (entry.video) {
    setVideo(entry, null);
    entry.player.rest();
  }
}

function distanceTo({ portal, object }) {
  if (portal) return -1; // the viewer is inside it
  if (!object.isEnabled() || !object.isVisible) return Infinity;
  return BABYLON.Vector3.Distance(viewerPlace(), object.getBoundingInfo().boundingSphere.centerWorld);
}

function shouldBeHeard(entry) {
  return isTracked(entry) && entry.soundOn && canPlay(entry) && distanceTo(entry) !== Infinity;
}

function chooseHeard() {
  if (started && shouldBeHeard(started.entry) && isNear(started.at)) return started.entry;
  started = null;
  if (stoppedAt && isNear(stoppedAt)) return null;
  stoppedAt = null;

  const [nearest] = [...entries.values()].filter(shouldBeHeard).sort((a, b) => distanceTo(a) - distanceTo(b));
  const isClearlyNearer = () => distanceTo(nearest) <= distanceTo(heard) - CLEARLY_NEARER;
  return shouldBeHeard(heard) && !isClearlyNearer() ? heard : nearest || null;
}

function update() {
  if (isOnHold) return;
  lastCheck = performance.now();
  heard = chooseHeard();
  for (const entry of entries.values()) {
    if (entry !== heard) stop(entry);
  }
  if (heard) start(heard, hasInteracted || navigator.userActivation?.hasBeenActive);
}

function startByViewer(entry) {
  entry.soundOn = true;
  started = { entry, at: viewerPlace().clone() };
  stoppedAt = null;
  hasInteracted = true;
}

function press(entry) {
  const { video } = entry;
  if (video && !video.paused && !video.muted) {
    entry.soundOn = false;
    if (heard === entry) stoppedAt = viewerPlace().clone();
  } else {
    startByViewer(entry);
  }
  update();
}

function track(id, object, soundOn) {
  if (!entries.has(id)) {
    const entry = { id, soundOn, creatorSoundOn: soundOn, player: null, portal: null, video: null, buttons: [] };
    entry.redraw = () => drawSoundButtons(entry);
    entries.set(id, entry);
    addSoundButton(entry, () => press(entry));
  }
  const entry = entries.get(id);
  entry.object = object;
  return entry;
}

function untrack(entry) {
  entries.delete(entry.id);
  setVideo(entry, null);
  removeSoundButtons(entry);
}

export function addPlayer(id, object, soundOn, player) {
  track(id, object, soundOn).player = player;
}

// The object's own video is gone. An open portal with its own copy of it stays.
export function removePlayer(id) {
  const entry = entries.get(id);
  if (!entry?.player) return;
  entry.player = null;
  if (!entry.portal) untrack(entry);
}

export function startVideo(id) {
  const entry = entries.get(id);
  startByViewer(entry);
  update();
}

// A portal or 360° view opened with a video: the object's own stops, and the portal's is the one the viewer wants to
// hear. `load()` gives its video, `world()` what the viewer is inside of, and `buttonAt` the place of a second button.
export function openPortalSound(id, object, { load, world = () => null, buttonAt }) {
  const entry = track(id, object, object?.objectData?.selecedPano?.muted === false);
  stop(entry);
  entry.portal = { load, world };
  if (buttonAt) addSoundButton(entry, () => press(entry), buttonAt);
  startByViewer(entry);
  update();
}

export function closePortalSound(id) {
  const entry = entries.get(id);
  if (!entry?.portal) return;
  entry.portal = null;
  setVideo(entry, null);
  removeSoundButtons(entry, 1);
  entry.soundOn = entry.creatorSoundOn;
  if (started?.entry === entry) started = null;
  if (!entry.player) untrack(entry);
  update();
}

// A click on a video's object, or on the portal's world around the viewer, starts it
export function clickVideo(mesh) {
  const isOn = (target) => Boolean(target) && (mesh === target || mesh.isDescendantOf(target));
  const entry = [...entries.values()].find(({ object, portal }) => isOn(object) || isOn(portal?.world()));
  if (!entry || !canPlay(entry)) return;
  startByViewer(entry);
  update();
}

// From their beginning, with the sound that their creator gave them
export function restartVideos() {
  started = stoppedAt = null;
  for (const entry of entries.values()) {
    entry.soundOn = entry.creatorSoundOn;
    if (entry.video) entry.video.currentTime = 0;
  }
  update();
}

// While the scene is being placed in AR, nothing plays
export function holdVideos(hold) {
  isOnHold = hold;
  for (const { portal, video } of entries.values()) {
    if (!video) continue;
    if (hold) video.pause();
    else if (portal && video.paused) play(video, false);
  }
  if (!hold) update();
}

scene.onBeforeRenderObservable.add(() => {
  for (const entry of entries.values()) placeSoundButtons(entry, canPlay(entry));
  if (performance.now() - lastCheck > CHECK_MS) update();
});

// Any click, tap or key press lets the browser play sound
for (const type of ["pointerup", "keydown"]) {
  window.addEventListener(type, () => {
    hasInteracted = true;
    update();
  });
}
