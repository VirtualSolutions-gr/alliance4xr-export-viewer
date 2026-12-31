// The © button and its panel: who made the files in the scene, and their licences.

import { isVideoFile } from "../media/files.js";
import { sceneData } from "./scene-data.js";

function element(tag, properties = {}, children = []) {
  const made = Object.assign(document.createElement(tag), properties);
  made.append(...children);
  return made;
}

// A link, or only its text when it has no web address
function link(text, url) {
  if (!/^https?:\/\//i.test(url || "")) return text;
  return element("a", { href: url, target: "_blank", rel: "noopener noreferrer", textContent: text });
}

function creditLine(license, fileTitle) {
  if (typeof license?.own !== "boolean") return ["Licence not given"];
  const { own, author, source, sourceUrl, changed, licenceName, licenceUrl } = license;
  const line = [];
  if (own) {
    line.push(author ? `Own work by ${author}` : "Own work");
  } else {
    const title = license.title || fileTitle;
    if (changed) line.push("Based on ");
    if (title) line.push(link(`"${title}"`, sourceUrl));
    if (author) line.push(`${title ? " by" : "By"} ${author}`);
    if (source) line.push(`, from ${source}`);
  }
  if (licenceName) line.push(", licensed under ", link(licenceName, licenceUrl));
  return line;
}

function kindOf({ objpath }, pano, file) {
  if (objpath) return "3D object";
  if (isVideoFile(file)) return pano.data?.is360video ? "360° video" : "Video";
  return pano.folder ? "360° image" : "Image";
}

// For a scene without credits: the files it uses, once each
function filesInScene() {
  const files = new Map();
  for (const data of sceneData.bodies) {
    const pano = data.selecedPano?.pano;
    const file = data.objpath || pano?.localPath;
    if (file && !files.has(file)) files.set(file, { title: data.title, label: kindOf(data, pano, file) });
  }
  return [...files.values()];
}

function creditRow({ title, label, license }) {
  const name = element("div", { className: "credits-name" }, [
    `${title || "Untitled"} `,
    element("span", { className: "credits-label", textContent: label || "File" }),
  ]);
  const className = license ? "credits-line" : "credits-line credits-line--missing";
  const line = element("div", { className }, creditLine(license, title));
  return element("div", { className: "credits-row" }, [name, line]);
}

export function showCreditsButton() {
  const credits = sceneData.credits?.length ? sceneData.credits : filesInScene();
  if (!credits.length) return;

  const button = element("button", { id: "creditsButton", type: "button", title: "Credits", textContent: "©" });
  button.setAttribute("aria-label", "Credits");
  const close = element("button", { className: "credits-close", type: "button", textContent: "✕" });
  close.setAttribute("aria-label", "Close the credits");
  const names = element("div", { className: "credits-names" }, [
    element("div", { className: "credits-title", textContent: "Credits" }),
    element("div", { className: "credits-sub", textContent: sceneData.title || "" }),
  ]);
  const panel = element("div", { id: "creditsPanel", hidden: true }, [
    element("div", { className: "credits-head" }, [names, close]),
    element("div", { className: "credits-list" }, credits.map(creditRow)),
  ]);
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Credits");

  const open = (isOpen) => {
    panel.hidden = !isOpen;
    button.hidden = isOpen;
  };
  button.addEventListener("click", () => open(true));
  close.addEventListener("click", () => open(false));
  document.body.append(button, panel);
}
