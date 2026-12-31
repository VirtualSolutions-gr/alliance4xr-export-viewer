// Information panels: rows of text, buttons and documents on a board. Each stands as it was placed, or turns to the
// viewer (face-viewer.js).

import { runActions } from "../actions/run-actions.js";
import { showOwnMedia } from "../media/object-media.js";
import { makeMaterial } from "../objects/materials.js";
import { objectsById } from "../objects/registry.js";
import { scene } from "../scene/engine.js";
import { sceneData } from "../scene/scene-data.js";
import { markWhileOpen } from "./button-marks.js";
import { showDocument } from "./document-panel.js";
import { alwaysFaceViewer } from "./face-viewer.js";
import { add, drawingOn, keepOverBoard, PANEL_FONT } from "./gui.js";

// In metres, for a panel with a scale of 1
const BOARD_WIDTH = 1;
const LOWEST_BOARD = 0.5;
const BOARD_MARGIN = 0.1;
const ROW_WIDTH = 0.8;
const ROW_HEIGHT = 0.2;
const GAP = 0.05;
const ROW_LIFT = 0.01; // how far the rows are in front of the board

const DOCUMENT_ROWS = 4; // a document is as tall as this many other rows
const OPENS_A_VIEW = [12, 13]; // the actions whose button is marked while their view is open

const documents = []; // for each document, the function that shows one of its pages

const LOOK = {
  text: { text: "Text", textColor: "black", background: "#ffffff", borderColor: "white", fontWeight: "500" },
  action: { text: "Action", textColor: "white", background: "#1d1d1d", borderColor: "#000000", fontWeight: "600" },
};

function rowHeight({ type }) {
  const rows = type === "document" ? DOCUMENT_ROWS : 1;
  return rows * ROW_HEIGHT + (rows - 1) * GAP;
}

// The panel lies on its back: its front looks up (+y) and its top is at +z. Its own rotation stands it up.
function makePlane(name, panel, size, y, z) {
  const plane = BABYLON.MeshBuilder.CreatePlane(name, size, scene);
  plane.parent = panel;
  plane.position.set(0, y, z);
  plane.rotation.x = Math.PI / 2;
  return plane;
}

// The board behind the rows: the panel's colour, or its picture or video
function addBoard(data, panel, height) {
  const { id, type, color, opacity = 0.8, selecedPano } = data;
  const size = { width: BOARD_WIDTH, height, sideOrientation: BABYLON.Mesh.DOUBLESIDE };
  const board = makePlane(`infoBoard_${id}`, panel, size, 0, 0);
  board.isPickable = opacity !== 0; // see-through, it leaves what is behind it to the pointer
  board.material = makeMaterial(`boardMat_${id}`, color || "#1d1d1d", opacity);
  if (selecedPano?.showPano) showOwnMedia({ id, type, opacity, selecedPano }, board);
}

function showRow(row, plane, height, onPress) {
  const look = LOOK[row.type] || LOOK.text;
  const { surface } = drawingOn(plane, ROW_WIDTH, height, 1024);
  keepOverBoard(plane);
  const frame = add(surface, "Rectangle", {
    width: 0.95,
    height: 0.95,
    cornerRadius: 20,
    thickness: 2,
    color: row.borderColor || look.borderColor,
    background: row.background || look.background,
  });
  const color = row.textColor || look.textColor;
  const isButton = row.type === "action";
  const inside = isButton
    ? add(frame, "Button", { color, cornerRadius: 20, thickness: 0 }, [], `btn_${row.id}`)
    : frame;
  add(inside, "TextBlock", {
    text: row.text || look.text,
    color,
    fontSize: Number(row.fontSize) || 60,
    fontFamily: PANEL_FONT,
    fontWeight: look.fontWeight,
    textWrapping: true,
    paddingTop: "20px",
    paddingBottom: "20px",
    paddingLeft: "20px",
    paddingRight: "20px",
  });
  if (!isButton) return;
  inside.onPointerUpObservable.add(onPress);
  if (row.syncactions?.some((action) => OPENS_A_VIEW.includes(action.type))) markWhileOpen(row.id, frame);
}

function fillPanel(data, panel) {
  const rows = data.informationData || [];
  const heights = rows.map(rowHeight);
  const total = heights.reduce((sum, height) => sum + height + GAP, 0);
  const boardHeight = Math.max(LOWEST_BOARD, total + 2 * BOARD_MARGIN);
  addBoard(data, panel, boardHeight);
  if (data.faceViewer) alwaysFaceViewer(panel);

  let top = boardHeight / 2 - BOARD_MARGIN;
  let topRow = null; // the sound button of a 360° video floats above it
  rows.forEach((row, i) => {
    const size = { width: ROW_WIDTH, height: heights[i] };
    const plane = makePlane(`infoPanel_${row.id}`, panel, size, ROW_LIFT, top - heights[i] / 2);
    top -= heights[i] + GAP;
    topRow = topRow || plane;
    if (row.type === "document") {
      documents.push(showDocument(plane, row, ROW_WIDTH, heights[i]));
    } else {
      showRow(row, plane, heights[i], () => {
        runActions(row.syncactions || [], { buttonId: row.id, panelId: data.id, mesh: topRow });
      });
    }
  });
}

export function fillPanels() {
  for (const data of sceneData.bodies) {
    if (data.type === "info") fillPanel(data, objectsById[data.id]);
  }
}

export function showFirstPages() {
  for (const showPage of documents) showPage(0);
}
