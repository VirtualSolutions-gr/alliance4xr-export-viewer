// Annotations: a marker on an object, and a label above it with a text, a picture or a document. A click on the marker
// shows or hides its label.

import { objectsById } from "../objects/registry.js";
import { scene } from "../scene/engine.js";
import { sceneData } from "../scene/scene-data.js";
import { showDocument } from "./document-panel.js";
import { add, drawingOn, grid, PANEL_FONT } from "./gui.js";

const { Vector3 } = BABYLON;

const markers = [];
const labels = new Set(); // { marker, plane, line, offset, width, height }

function sizeOf({ media, width, height }) {
  const labelWidth = Math.max(0.1, Number(width) || 1);
  if (media?.kind === "image") return { width: Math.max(labelWidth, 0.6), height: Math.max(labelWidth, 0.6) * 0.86 };
  if (media?.kind === "document") {
    return { width: Math.max(labelWidth, 0.7), height: Math.max(labelWidth, 0.7) * 1.25 };
  }
  return { width: labelWidth, height: Math.max(0.1, Number(height) || 0.5) };
}

function showPicture(plane, note, size) {
  const { id, media, color = "#ffffff", background = "#000000" } = note;
  const { surface, height: pixels } = drawingOn(plane, size.width, size.height, 1300);
  const frame = add(surface, "Rectangle", {
    width: 0.98,
    height: 0.98,
    cornerRadius: 30,
    thickness: 3,
    color,
    background,
  });
  const text = (note.content || "").trim();
  const layout = grid(text ? [0.76, 0.24] : [1]);
  frame.addControl(layout);
  add(
    layout,
    "Image",
    {
      source: media.localPath,
      stretch: BABYLON.GUI.Image.STRETCH_UNIFORM,
      paddingTop: "18px",
      paddingLeft: "18px",
      paddingRight: "18px",
      paddingBottom: text ? "6px" : "18px",
    },
    [0, 0],
    `annoPicture_${id}`
  );
  if (!text) return;
  add(
    layout,
    "TextBlock",
    {
      text,
      color,
      fontFamily: PANEL_FONT,
      fontWeight: "500",
      fontSize: Math.round(Math.min(Number(note.fontSize) || 60, 90) * (pixels / 1100)),
      textWrapping: true,
      paddingLeft: "24px",
      paddingRight: "24px",
    },
    [1, 0]
  );
}

function showText(plane, { content, color = "#ffffff", background = "#000000", fontSize, width, height }) {
  const surface = BABYLON.GUI.AdvancedDynamicTexture.CreateForMesh(plane);
  const frame = add(surface, "Rectangle", {
    width: Number(width) || 1,
    height: Number(height) || 0.5,
    cornerRadius: 60,
    thickness: 2,
    color,
    background,
  });
  add(frame, "TextBlock", {
    text: content || "",
    color,
    fontSize: `${Number(fontSize) || 72}px`,
    textWrapping: true,
    paddingLeft: 20,
    paddingRight: 20,
    resizeToFit: true,
  });
}

function draw(plane, note, size) {
  const { id, media, content, color = "#ffffff", background = "#000000" } = note;
  if (media?.kind === "image") {
    showPicture(plane, note, size);
  } else if (media?.kind === "document") {
    const row = {
      id,
      text: content,
      fontSize: Number(note.fontSize) || 60,
      textColor: color,
      borderColor: color,
      background,
      document: media,
    };
    showDocument(plane, row, size.width, size.height);
  } else {
    showText(plane, note);
  }
}

function middleOf(object) {
  const { min, max } = object.getHierarchyBoundingVectors(true, (part) => !part.isAnnotation && part.isEnabled());
  return max.x >= min.x ? Vector3.Center(min, max) : object.getAbsolutePosition();
}

// Above the marker and a little away from the object's middle, higher where another label of the object is in the way
function placeFor(marker, note, size) {
  const at = marker.getAbsolutePosition();
  const outwards = at.subtract(middleOf(marker.parent));
  outwards.y = 0;
  if (outwards.lengthSquared() < 1e-6) outwards.set(0, 0, -1);
  outwards.normalize();
  const rise = Number(note.offset) > 0 ? Number(note.offset) : 0.8;
  const place = at.add(outwards.scale(0.25));
  place.y += rise + Math.max(0, size.height - 0.5) / 2;

  const others = [...labels].filter((label) => label.marker.parent === marker.parent);
  const isInTheWay = ({ plane: { position }, width, height }) =>
    Math.hypot(position.x - place.x, position.z - place.z) < (width + size.width) / 2 &&
    Math.abs(position.y - place.y) < (height + size.height) / 2 + 0.03;
  let other = others.find(isInTheWay);
  for (let tries = 0; other && tries < 24; tries++) {
    place.y = other.plane.position.y + (other.height + size.height) / 2 + 0.05;
    other = others.find(isInTheWay);
  }
  return place;
}

function openLabel(marker) {
  const { note } = marker;
  const size = sizeOf(note);
  const plane = BABYLON.MeshBuilder.CreatePlane(
    `annoLabel_${note.id}`,
    { ...size, sideOrientation: BABYLON.Mesh.DOUBLESIDE },
    scene
  );
  plane.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
  plane.isAnnotation = true;
  draw(plane, note, size);

  marker.computeWorldMatrix(true);
  const place = placeFor(marker, note, size);
  const toMarker = BABYLON.Matrix.Invert(marker.getWorldMatrix());
  const points = [Vector3.Zero(), Vector3.TransformCoordinates(place, toMarker)];
  const line = BABYLON.MeshBuilder.CreateLines(`annoLine_${note.id}`, { points }, scene);
  line.parent = marker;
  line.isPickable = false;
  line.isAnnotation = true;

  plane.position.copyFrom(place);
  marker.label = plane;
  labels.add({ marker, plane, line, offset: place.subtract(marker.getAbsolutePosition()), ...size });
}

function closeLabel(marker) {
  const label = [...labels].find((open) => open.marker === marker);
  label.plane.dispose(false, true);
  label.line.dispose();
  labels.delete(label);
  marker.label = null;
}

function toggleLabel(marker) {
  if (marker.label) closeLabel(marker);
  else openLabel(marker);
}

export function showAnnotationsAtStart() {
  for (const { marker } of labels) closeLabel(marker);
  for (const marker of markers) {
    if (marker.note.enabled) openLabel(marker);
  }
}

function makeMarkerMaterial() {
  const material = new BABYLON.StandardMaterial("annoMarkerMat", scene);
  const picture = new BABYLON.Texture("assets/annotations/marker.png", scene);
  picture.wAng = Math.PI;
  material.emissiveTexture = picture;
  material.disableLighting = true;
  return material;
}

export function addAnnotations() {
  const annotated = sceneData.bodies.filter(({ id, annotations }) => annotations?.length && objectsById[id]);
  if (!annotated.length) return;
  const material = makeMarkerMaterial();
  for (const { id, annotations } of annotated) {
    for (const note of annotations) {
      const marker = BABYLON.MeshBuilder.CreateSphere(`anno_marker_${note.id}`, { diameter: 0.1 }, scene);
      const { x, y, z } = note.position;
      marker.material = material;
      marker.parent = objectsById[id];
      marker.position.set(x, y, z);
      marker.isAnnotation = true;
      marker.note = note;
      markers.push(marker);
    }
  }
  showAnnotationsAtStart();

  // A label is no child of its marker, which has the object's own scale, so it is moved along here
  scene.onBeforeRenderObservable.add(() => {
    for (const { marker, plane, offset } of labels) {
      plane.setAbsolutePosition(marker.getAbsolutePosition().add(offset));
      plane.setEnabled(marker.isEnabled());
    }
  });
  scene.onPointerObservable.add(({ pickInfo }) => {
    if (pickInfo.pickedMesh?.note) toggleLabel(pickInfo.pickedMesh);
  }, BABYLON.PointerEventTypes.POINTERPICK);
}
