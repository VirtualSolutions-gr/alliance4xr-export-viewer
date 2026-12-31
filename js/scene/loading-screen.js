// The loading screen and its messages, and the scene's title.

const loadingScreen = document.getElementById("loadingOverlay");
const message = document.getElementById("loadingMsg");

export function showTitle(title) {
  document.title = `${title} — 3D Viewer`;
  for (const element of document.querySelectorAll(".scene-title")) element.textContent = title;
}

export function showProgress(text) {
  message.textContent = text;
}

export function hideLoadingScreen() {
  loadingScreen.classList.add("hidden"); // fades out
  setTimeout(() => {
    loadingScreen.style.display = "none";
  }, 600);
}
