// The scene to show: scene.json, next to index.html. Its format is in docs/scene-json.md.

import { showProgress, showTitle } from "./loading-screen.js";

// The address with the time added, so that the browser never shows an old copy of a changed file
export function fresh(url) {
  return `${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`;
}

async function loadSceneData() {
  showProgress("Loading scene data…");
  const response = await fetch(fresh("scene.json"));
  if (!response.ok) throw new Error("there is no scene.json next to index.html. See README.md.");
  const data = await response.json();
  if (data.title) showTitle(data.title);
  // Groups first: the other objects are put into them as they are made
  data.bodies = (data.bodies || []).sort((a, b) => (b.type === "group") - (a.type === "group"));
  return data;
}

export const sceneData = await loadSceneData().catch((error) => {
  showProgress(`Error: ${error.message}`);
  throw error;
});
