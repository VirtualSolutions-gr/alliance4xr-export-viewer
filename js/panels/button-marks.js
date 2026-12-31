// A panel button that opens a 360° view, or shows media on an object, has a green border for as long as that is open.

const OPEN_BORDER = "#21ba45";
const OPEN_BACKGROUND = "#14532d";
const OPEN_THICKNESS = 12;

const buttons = []; // { id, frame, look: its own colours and border }
const openViews = new Map(); // what is open -> the id of the button that opened it

function draw({ id, frame, look }) {
  const isOpen = [...openViews.values()].includes(id);
  Object.assign(frame, isOpen ? { color: OPEN_BORDER, background: OPEN_BACKGROUND, thickness: OPEN_THICKNESS } : look);
}

export function markWhileOpen(id, frame) {
  const { color, background, thickness } = frame;
  buttons.push({ id, frame, look: { color, background, thickness } });
}

// `view` names what opened; without a button's id it is closed
export function setOpenedBy(view, buttonId) {
  if (buttonId === undefined) openViews.delete(view);
  else openViews.set(view, buttonId);
  buttons.forEach(draw);
}
