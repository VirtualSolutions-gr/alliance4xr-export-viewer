# Alliance4XR export viewer

The viewer inside every standalone export of [Alliance4XR](https://app.alliance4xr.eu), the platform for making
extended reality (XR) learning material. It plays an exported scene in any modern browser, and in WebXR headsets and
phones, from any static web server.

It is plain HTML, CSS and JavaScript on top of [Babylon.js](https://www.babylonjs.com). There is nothing to install or
build: change a file, reload the page. You are welcome to host it, study it, and change it into something of your own
([licence](#licence)). It is only the viewer: the Alliance4XR editor and platform are not part of it.

- [What it plays](#what-it-plays)
- [Use it with an exported scene](#use-it-with-an-exported-scene)
- [Use it with a scene of your own](#use-it-with-a-scene-of-your-own)
- [Change it](#change-it)
- [How the code is organised](#how-the-code-is-organised)
- [What it loads from the internet](#what-it-loads-from-the-internet)
- [Licence](#licence)
- [Funding](#funding)

## What it plays

- 3D models (GLB, glTF, OBJ, STL), IFC building models and Gaussian splats (PLY, SPLAT)
- Images and videos on objects, 360° images and videos, sounds
- Information panels with text, buttons and document pages, and annotations on objects
- Physics: grabbing, throwing, forces, joints, ropes, and parts that snap into place
- Actions on a click: show, move, resize, animate, explode, light up, push, play a sound, open a 360° view, reset
- Targets and a scoreboard
- VR, and AR (passthrough) on headsets and phones, with teleporting

## Use it with an exported scene

1. In Alliance4XR, open a creation in the Creation Center and choose **Export as Standalone**, under **Advanced
   Settings**. Unpack the zip.
2. Delete the zip's `index.html`, `css/` and `js/`, and put the ones of this repository in their place. Keep
   `scene.json`, `assets/` and `CREDITS.txt`.
3. Serve the folder, for example with Python, and open http://localhost:8000:

   ```bash
   python3 -m http.server 8000
   ```

The folder then looks like this:

```
my-scene/
├── index.html, css/, js/     from this repository
├── scene.json                the scene
├── CREDITS.txt               who made the files in it, and their licences
└── assets/                   models, textures, documents, annotations, sounds, wasm
```

Opening `index.html` straight from the disk does not work, because browsers don't let such a page read `scene.json`.

To publish it, put the folder on any web server. **On a headset or phone** the address must start with HTTPS: browsers
allow WebXR only there (and on `localhost`). An **Enter VR** or **Enter AR** button appears when the browser supports
it, such as the browser of Quest headsets and Chrome on Android. On an iPhone the scene only shows on the screen.

**Heavy Gaussian splats:** headsets show at most the 300,000 most visible splats of a model, to keep the view smooth.
Add `?splatBudget=500000` to the address to set another limit, or `?splatBudget=0` for all of them.

## Use it with a scene of your own

A scene doesn't have to come from Alliance4XR. `scene.json` is a text file that lists the objects, where they are and
what they do. [docs/scene-json.md](docs/scene-json.md) describes all of it, and starts with a small example that works
without any other files: save that as `scene.json` next to `index.html` and open the page.

Put your models, images and sounds in `assets/` and name them in `scene.json`. Two things need files that every export
has in its `assets/`: IFC models need `wasm/` (the WebAssembly files of
[web-ifc](https://www.npmjs.com/package/web-ifc) 0.0.71), and annotations need `annotations/marker.png`, the picture on
their markers.

## Change it

| To change | Go to |
|---|---|
| The page, its texts and the version of Babylon.js | `index.html` |
| Its colours, bars, loading screen and buttons | `css/viewer.css` |
| The sky and the floor | `js/scene/stage.js` |
| The light and the camera | `js/scene/engine.js` |
| How a kind of object is made, or add a kind | `CREATE` in `js/objects/create-object.js` |
| What an action does, or add an action | `ACTIONS` in `js/actions/run-actions.js` |
| How panels and annotations look | `js/panels/` |
| How grabbing and throwing feel | `js/interaction/grab.js` |
| How things fall, forces and joints | `js/physics/` |
| Targets, the scoreboard and snapping | `js/games/` |
| VR and AR | `js/xr/start-xr.js` |

**An example: a new action.** This one paints a box, a sphere or a cylinder. In `js/actions/run-actions.js`, write a
function and give it a number that is still free:

```js
function paint(action) {
  for (const [object, { color }] of targetsOf(action)) object.material.diffuseColor = toColor(color);
}

const ACTIONS = {
  // …
  20: paint,
};
```

Any button, click, target or snapped part in `scene.json` can then use it:

```json
{ "type": 20, "data": [{ "id": 1, "color": "#d62828" }] }
```

If you publish your version, please read what the [licence](#licence) asks. In short: say where it comes from, keep it
non-commercial, and share it under the same licence.

## How the code is organised

The code is split into JavaScript modules. `js/main.js` starts everything; each file begins with what it is for.

```
index.html              the page: loading screen, canvas, Enter button, controls for AR on phones
css/viewer.css          its styles
js/
├── main.js             starts the viewer
├── scene/              reads scene.json and builds the scene: engine, sky and floor, first view, credits
├── objects/            shapes, models, splats, ropes; showing, resizing, exploding and animating them
├── physics/            bodies, joints, forces, and bringing back what falls out of the scene
├── media/              images, videos and their sound, 360° views
├── panels/             information panels, documents and annotations
├── actions/            what happens on a click
├── games/              snapping, targets and the scoreboard
├── interaction/        grabbing and throwing, with controllers or by touch
└── xr/                 VR and AR
    ├── phone/          AR on a phone: placing the scene in the room
    └── portal/         the door to a 360° view
docs/scene-json.md      the format of scene.json
docs/eu-funding.png     the EU flag shown under Funding
licenses/               the licences of the parts by others
```

Babylon.js, its GUI, web-ifc and Havok come from script tags in `index.html`, so the modules use them as the globals
`BABYLON`, `WebIFC` and `HavokPhysics`. Babylon.js is kept at version 8.50.2: version 9 breaks Gaussian splats on Quest
headsets.

## What it loads from the internet

A scene's own files come from its folder. The page also loads:

- Babylon.js 8.50.2 and its loaders and GUI, and web-ifc 0.0.71, from cdn.jsdelivr.net
- Havok Physics from cdn.babylonjs.com, and decoders when a model is compressed with Draco, Meshopt or KTX2
- On devices with VR or AR: models of the controllers and hands, from immersive-web.github.io, controllers.babylonjs.com
  and assets.babylonjs.com, and two small effects, from snippet.babylonjs.com: the look of what a hand touches, and the
  particles of a portal's door

It sends no data about the visitor anywhere. As with any web page, these servers see the requests for their files.

## Licence

Copyright (c) 2026 Gkiosis Theodoros & Sia O.E. (Virtual Solutions).

The code is licensed under
[Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)](https://creativecommons.org/licenses/by-nc-sa/4.0/),
except for `js/objects/ifc-loader.js`, which is under the
[Mozilla Public License 2.0](https://www.mozilla.org/en-US/MPL/2.0/). In short, you may copy, share and change the
viewer if you:

- give credit and say what you changed, for example: "Based on the Alliance4XR export viewer by Virtual Solutions,
  licensed under CC BY-NC-SA 4.0. Changed: …";
- don't use it for commercial purposes;
- share your changed versions under the same licence.

The full text is in [LICENSE](LICENSE). Parts by others, and the libraries the page loads, keep their own licences: see
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). The files inside an exported scene have theirs too: see its
`CREDITS.txt`.

## Funding

<img src="docs/eu-funding.png" alt="Co-funded by the European Union" width="300">

This viewer was developed in the Alliance4XR project (Erasmus+, project 101140252).

Funded by the European Union. Views and opinions expressed are however those of the author(s) only and do not
necessarily reflect those of the European Union or the European Education and Culture Executive Agency (EACEA). Neither
the European Union nor EACEA can be held responsible for them.
