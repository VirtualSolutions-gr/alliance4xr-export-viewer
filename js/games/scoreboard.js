// The scoreboard: a row for each target, with its name, its progress and its score.

import { add } from "../panels/gui.js";

const LEFT = BABYLON.GUI.Control.HORIZONTAL_ALIGNMENT_LEFT;

const WIDTH_PX = 1024;
const WIDTH = 1.5; // metres, the width of the board's plane; it is 2 m high before it is resized to its rows
const HEADER_PX = 140;
const LINE_PX = 12;
const TITLES_PX = 60;
const ROW_PX = 100;
const GAP_PX = 8;
const FOOTER_PX = 50;

const GOLD = "#f0c040";
const GREEN = "#22c55e";
const GREY = "#6b7280";
const BOLD = { fontFamily: "Arial", fontWeight: "bold" };

const COLUMNS = { number: "80px", objective: "480px", progress: "280px", score: "160px" };

const band = (parent, height, background) =>
  add(parent, "Rectangle", { height: `${height}px`, thickness: 0, background });

const sideBySide = (parent) => add(parent, "StackPanel", { isVertical: false });

function addTitles(board) {
  const titles = sideBySide(band(board, TITLES_PX, "#22262e"));
  const look = { color: "#8a8f9a", fontSize: 30, ...BOLD };
  add(titles, "TextBlock", { text: "#", width: COLUMNS.number, ...look });
  add(titles, "TextBlock", {
    text: "OBJECTIVE",
    width: COLUMNS.objective,
    textHorizontalAlignment: LEFT,
    ...look,
  });
  add(titles, "TextBlock", { text: "PROGRESS", width: COLUMNS.progress, ...look });
  add(titles, "TextBlock", { text: "SCORE", width: COLUMNS.score, ...look });
}

function addHeader(board) {
  const header = sideBySide(band(board, HEADER_PX, "#0d0f13"));
  add(header, "TextBlock", { text: "\u{1F3C6}", fontSize: 52, width: "80px", color: GOLD });
  add(header, "TextBlock", {
    text: "  SCOREBOARD",
    color: "#ffffff",
    fontSize: 54,
    width: "600px",
    textHorizontalAlignment: LEFT,
    ...BOLD,
  });
  band(board, LINE_PX, GOLD);
}

function addRow(board, index, { title, goal }) {
  const row = band(board, ROW_PX, index % 2 ? "#252830" : "#1e2128");
  row.paddingTop = row.paddingBottom = `${GAP_PX / 2}px`;
  const cells = sideBySide(row);
  add(cells, "TextBlock", { text: `${index + 1}`, color: GOLD, fontSize: 38, width: COLUMNS.number, ...BOLD });

  const objective = add(cells, "StackPanel", { width: COLUMNS.objective });
  const left = { textHorizontalAlignment: LEFT, paddingLeft: "10px" };
  add(objective, "TextBlock", { text: title, color: "#ffffff", fontSize: 34, height: "44px", ...BOLD, ...left });
  add(objective, "TextBlock", {
    text: goal,
    color: GREY,
    fontSize: 24,
    fontFamily: "Arial",
    height: "32px",
    ...left,
  });

  const progress = add(cells, "Rectangle", { width: COLUMNS.progress, height: "60px", thickness: 0 });
  const track = add(progress, "Rectangle", {
    width: "220px",
    height: "18px",
    cornerRadius: 9,
    thickness: 0,
    background: "#3a3f4b",
  });
  const bar = add(track, "Rectangle", { cornerRadius: 9, thickness: 0, horizontalAlignment: LEFT });
  const score = add(cells, "TextBlock", { color: "#e2e8f0", fontSize: 34, width: COLUMNS.score, ...BOLD });

  return (count, required) => {
    score.text = `${count} / ${required}`;
    bar.width = count / required;
    bar.background = count >= required ? GOLD : GREEN;
  };
}

// `targets`: [{ title, goal }]. Gives a function for each, to show its count and what is required.
export function fillScoreboard(plane, targets) {
  const rows = targets.length * (ROW_PX + GAP_PX);
  const height = Math.max(400, HEADER_PX + LINE_PX + TITLES_PX + rows + FOOTER_PX + 20);
  plane.unfreezeWorldMatrix(); // its body froze it
  plane.scaling.y *= ((height / WIDTH_PX) * WIDTH) / 2;
  const surface = BABYLON.GUI.AdvancedDynamicTexture.CreateForMesh(plane, WIDTH_PX, height, false);
  plane.material.diffuseTexture = surface;
  plane.material.useAlphaFromDiffuseTexture = true;
  plane.material.diffuseColor = BABYLON.Color3.White();

  const frame = add(surface, "Rectangle", {
    cornerRadius: 24,
    thickness: 5,
    color: "#3a3f4b",
    background: "#1a1d23",
  });
  const board = add(frame, "StackPanel", {});
  addHeader(board);
  addTitles(board);
  const show = targets.map((target, index) => addRow(board, index, target));
  add(band(board, FOOTER_PX, "#0d0f13"), "TextBlock", {
    text: targets.length ? `${targets.length} OBJECTIVE${targets.length > 1 ? "S" : ""} REMAINING` : "NO OBJECTIVES",
    color: GREY,
    fontSize: 24,
    ...BOLD,
  });
  return show;
}
