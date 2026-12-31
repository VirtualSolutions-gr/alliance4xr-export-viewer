// Helpers for the text, buttons and pictures that Babylon.js GUI draws on panels.

const { GUI } = BABYLON;

export const PANEL_FONT = "Roboto, 'Helvetica Neue', Arial, sans-serif";

// Makes a GUI control with these properties
function control(type, properties, name) {
  return Object.assign(new GUI[type](name), properties);
}

// Makes one and puts it in another control; `cell` is its [row, column] when that is a grid
export function add(parent, type, properties, cell = [], name) {
  const child = control(type, properties, name);
  parent.addControl(child, ...cell);
  return child;
}

export function grid(rows, columns = [1]) {
  const made = new GUI.Grid();
  for (const height of rows) made.addRowDefinition(height);
  for (const width of columns) made.addColumnDefinition(width);
  return made;
}

// Keeps what is drawn on this plane in front of the board behind it, from wherever it is seen
export function keepOverBoard({ material }) {
  material.transparencyMode = BABYLON.Material.MATERIAL_ALPHATESTANDBLEND;
  material.alphaCutOff = 0.01;
  material.forceDepthWrite = true;
}

// A surface to draw on, in the shape of the plane (width × height in metres) and with about pixels² pixels
export function drawingOn(plane, width, height, pixels) {
  const aspect = Math.sqrt(width / height);
  const size = { width: Math.round(pixels * aspect), height: Math.round(pixels / aspect) };
  return { surface: GUI.AdvancedDynamicTexture.CreateForMesh(plane, size.width, size.height), ...size };
}
