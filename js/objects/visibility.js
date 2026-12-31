// Showing and hiding objects, groups and ropes.

import { sceneData } from "../scene/scene-data.js";
import { objectsById } from "./registry.js";
import { ropes } from "./ropes.js";

const hiddenGroups = new Set();

function showNode(node, visible) {
  node.isVisible = visible;
  if (node.label) node.label.isVisible = visible; // an annotation's label is no child of its marker
  for (const child of node.getChildren()) showNode(child, visible);
}

// Shows or hides the object, group or rope with this id. A group acts only when its state changes: Visibility actions
// list every object, so a group's entry often only repeats its state and would overrule its members' own.
export function setVisible(id, visible) {
  const object = objectsById[id];
  if (object?.objectData.type === "group") {
    if (visible !== hiddenGroups.has(object)) return;
    if (visible) hiddenGroups.delete(object);
    else hiddenGroups.add(object);
  }
  if (object) showNode(object, visible);
  for (const rope of ropes) {
    if (rope.data.id !== id && rope.data.group !== id) continue;
    for (const segment of rope.segments) segment.isVisible = visible;
  }
}

export function hideAtStart() {
  hiddenGroups.clear();
  for (const { id, visibleState } of [...sceneData.bodies, ...(sceneData.ropes || [])]) {
    if (visibleState === false) setVisible(id, false);
  }
}
