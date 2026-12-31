// A document's pages, one at a time: its text, the page's picture, and Previous · n / N · Next under it. Gives the
// function that shows a page.

import { add, drawingOn, grid, keepOverBoard, PANEL_FONT } from "./gui.js";

const BLANK_PAGE = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

export function showDocument(plane, row, width, height) {
  const { id, textColor = "#000000", background = "#ffffff", borderColor = "#cfd8dc" } = row;
  const pages = row.document?.pages || [];
  const { surface, height: pixels } = drawingOn(plane, width, height, 1600);
  keepOverBoard(plane);
  const frame = add(surface, "Rectangle", {
    width: 0.97,
    height: 0.97,
    cornerRadius: 24,
    thickness: 3,
    background,
    color: borderColor,
  });
  const layout = grid([0.12, 0.74, 0.14]);
  frame.addControl(layout);

  const text = row.text || row.document?.title;
  if (text) {
    add(
      layout,
      "TextBlock",
      {
        text,
        color: textColor,
        textWrapping: true,
        fontFamily: PANEL_FONT,
        fontWeight: "500",
        fontSize: Math.round(Math.min(row.fontSize || 60, 90) * (pixels / 1300)),
        paddingLeft: "24px",
        paddingRight: "24px",
      },
      [0, 0]
    );
  }
  const picture = add(
    layout,
    "Image",
    {
      stretch: BABYLON.GUI.Image.STRETCH_UNIFORM,
      paddingLeft: "16px",
      paddingRight: "16px",
    },
    [1, 0],
    `docPage_${id}`
  );

  const lettering = { fontFamily: PANEL_FONT, fontWeight: "600", fontSize: Math.round(pixels * 0.045) };
  const bar = grid([1], [0.34, 0.32, 0.34]);
  layout.addControl(bar, 2, 0);
  const counter = add(bar, "TextBlock", { color: textColor, ...lettering }, [0, 1]);

  let page = 0;
  const addButton = (label, step, column) => {
    const button = Object.assign(BABYLON.GUI.Button.CreateSimpleButton(`doc${label}_${id}`, label), {
      width: 0.9,
      height: 0.78,
      cornerRadius: 18,
      thickness: 0,
      background: "#007383",
      color: "#ffffff",
      ...lettering,
    });
    button.onPointerUpObservable.add(() => showPage(page + step));
    bar.addControl(button, 0, column);
    return button;
  };
  const previous = addButton("Previous", -1, 0);
  const next = addButton("Next", 1, 2);

  function showPage(number) {
    page = number;
    picture.source = pages[page] || BLANK_PAGE;
    counter.text = pages.length ? `${page + 1} / ${pages.length}` : "No pages";
    previous.isEnabled = page > 0;
    next.isEnabled = page < pages.length - 1;
    for (const button of [previous, next]) button.alpha = button.isEnabled ? 1 : 0.35;
  }
  showPage(0);
  return showPage;
}
