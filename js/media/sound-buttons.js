// The buttons above videos: play while a video is stopped, pause (with a green ring) while it plays with sound, and a
// muted speaker while the browser doesn't allow sound yet.

import { scene } from "../scene/engine.js";
import { buttonSizeAt, drawButton, GREEN, makeRoundButton, WHITE } from "./round-button.js";

// From Bootstrap Icons (MIT, see THIRD-PARTY-NOTICES.md): play-fill, pause-fill, volume-up-fill, volume-mute-fill
const ICONS = {
  play: "M11.596 8.697l-6.363 3.692c-.54.313-1.233-.066-1.233-.697V4.308c0-.63.692-1.01 1.233-.696l6.363 3.692a.802.802 0 0 1 0 1.393z",
  pause:
    "M5.5 3.5A1.5 1.5 0 0 1 7 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5zm5 0A1.5 1.5 0 0 1 12 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5z",
  sound:
    "M11.536 14.01A8.473 8.473 0 0 0 14.026 8a8.473 8.473 0 0 0-2.49-6.01l-.708.707A7.476 7.476 0 0 1 13.025 8c0 2.071-.84 3.946-2.197 5.303l.708.707zM10.121 12.596A6.48 6.48 0 0 0 12.025 8a6.48 6.48 0 0 0-1.904-4.596l-.707.707A5.483 5.483 0 0 1 11.025 8a5.483 5.483 0 0 1-1.61 3.89l.706.706zM8.707 11.182A4.486 4.486 0 0 0 10.025 8a4.486 4.486 0 0 0-1.318-3.182L8 5.525A3.489 3.489 0 0 1 9.025 8 3.49 3.49 0 0 1 8 10.475l.707.707zM6.717 3.55A.5.5 0 0 1 7 4v8a.5.5 0 0 1-.812.39L3.825 10.5H1.5A.5.5 0 0 1 1 10V6a.5.5 0 0 1 .5-.5h2.325l2.363-1.89a.5.5 0 0 1 .529-.06z",
  muted:
    "M6.717 3.55A.5.5 0 0 1 7 4v8a.5.5 0 0 1-.812.39L3.825 10.5H1.5A.5.5 0 0 1 1 10V6a.5.5 0 0 1 .5-.5h2.325l2.363-1.89a.5.5 0 0 1 .529-.06zm7.137 2.096a.5.5 0 0 1 0 .708L12.207 8l1.647 1.646a.5.5 0 0 1-.708.708L11.5 8.707l-1.646 1.647a.5.5 0 0 1-.708-.708L10.793 8 9.146 6.354a.5.5 0 1 1 .708-.708L11.5 7.293l1.646-1.647a.5.5 0 0 1 .708 0z",
};
const ICON_GRID = 16; // the size the icons are drawn for

function iconFor({ video, portal }) {
  if (!video || video.paused) return "play";
  if (video.muted) return "muted";
  return portal ? "sound" : "pause"; // a portal's video plays on: its button only switches the sound
}

export function drawSoundButtons(entry) {
  const icon = iconFor(entry);
  const ring = icon === "pause" || icon === "sound" ? GREEN : WHITE;
  for (const button of entry.buttons) {
    drawButton(button, ring, (context, size) => {
      const scale = (size * 0.5) / ICON_GRID;
      context.translate(size / 4, size / 4);
      context.scale(scale, scale);
      context.fill(new Path2D(ICONS[icon]));
    });
  }
}

// `at`: a fixed place; without it the button floats above the video's object
export function addSoundButton(entry, onPress, at) {
  const button = makeRoundButton(`videoSound_${entry.id}_${entry.buttons.length}`, onPress);
  entry.buttons.push({ ...button, at });
  drawSoundButtons(entry);
}

export function removeSoundButtons(entry, first = 0) {
  for (const { plane } of entry.buttons.splice(first)) plane.dispose(false, true);
}

// Above the object, or below it when the top of the view cuts the button off
function placeAbove(plane, object) {
  const { centerWorld, minimumWorld, maximumWorld } = object.getBoundingInfo().boundingBox;
  const size = buttonSizeAt(centerWorld);
  plane.position.set(centerWorld.x, maximumWorld.y + size * 0.7, centerWorld.z);
  const onScreen = BABYLON.Vector3.TransformCoordinates(plane.position, scene.getTransformMatrix());
  if (onScreen.y > 0.9) plane.position.y = minimumWorld.y - size * 0.7;
  plane.scaling.setAll(size);
}

export function placeSoundButtons({ object, buttons }, canPlay) {
  for (const { plane, at } of buttons) {
    plane.isVisible = canPlay && Boolean(at || (object?.isEnabled() && object.isVisible));
    if (!plane.isVisible) continue;
    if (at) {
      plane.position.copyFrom(at);
      plane.scaling.setAll(buttonSizeAt(at));
    } else {
      placeAbove(plane, object);
    }
  }
}
