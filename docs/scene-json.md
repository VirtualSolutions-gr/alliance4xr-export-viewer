# scene.json

`scene.json` describes one scene. Alliance4XR writes it when a creation is exported; the viewer reads it when
the page opens. The easiest way to get a valid one is to export a creation and change it from there, or start from the
small example below. This page lists what the viewer reads. Other fields in an exported file are ignored.

- Lengths are in metres, angles in radians, in Babylon.js's coordinates: left-handed, with +Y up.
- Colours are hexadecimal, such as `"#4f8bb8"`.
- File paths are relative to `index.html`, such as `"assets/models/engine.glb"`.
- `position`, `rotation` and `scale` are objects: `{ "x": 0, "y": 1, "z": 0 }`.

## A small example

A box that falls when the page opens, and a button that hides it. It needs no other files: save it as `scene.json` next
to `index.html` and open the page.

```json
{
  "title": "Falling box",
  "bodies": [
    {
      "id": 1, "title": "Box", "type": "box", "color": "#4f8bb8", "opacity": 1,
      "position": { "x": 0, "y": 2, "z": 0 },
      "rotation": { "x": 0, "y": 0.5, "z": 0 },
      "scale": { "x": 0.5, "y": 0.5, "z": 0.5 },
      "isthrowable": true,
      "physics": { "mass": 1, "restitution": 0.4, "friction": 0.5 }
    },
    {
      "id": 2, "title": "Panel", "type": "info", "color": "#1d1d1d", "opacity": 0.8,
      "position": { "x": 1.5, "y": 1.2, "z": 0 },
      "rotation": { "x": -1.5708, "y": 0, "z": 0 },
      "scale": { "x": 1, "y": 1, "z": 1 },
      "informationData": [
        { "id": 21, "type": "text", "text": "Pick up the box and throw it" },
        { "id": 22, "type": "action", "text": "Hide it", "syncactions": [
          { "type": 1, "data": [{ "id": 1, "visibleState": false }] }
        ] }
      ]
    }
  ]
}
```

## Top level

| Key | What it holds |
|---|---|
| `title` | The scene's name: the page's title, also shown in the credits |
| `bodies` | Every object in the scene: see [Objects](#objects) |
| `lines` | Straight lines between two objects: `{ id, bodies: [idA, idB], color }` |
| `ropes` | Ropes between two objects: see [Ropes](#ropes) |
| `constraints` | Physical joints between two objects: see [Joints](#joints) |
| `snapCollections` | Parts that snap into place: see [Snapping](#snapping) |
| `sounds` | Where the sounds of Audio actions are: `{ "<url in the action>": "assets/sounds/…" }` |
| `credits` | Who made each file, shown by the © button: see [Credits](#credits) |

Only `bodies` is needed for something to show.

## Objects

Every object in `bodies` has an `id` (unique in the scene), a `title`, a `type`, a `position`, a `rotation` and a
`scale`.

| `type` | What it is | Its own fields |
|---|---|---|
| `box` | A cube with sides of 1 m, before `scale` | |
| `sphere` | A sphere, 1 m across | `segments` (32) |
| `cylinder` | A cylinder | `cylinder`: the options of Babylon.js's `CreateCylinder`, such as `{ "height": 1, "diameter": 1 }` |
| `3dobject` | A model from a file | `objpath`: a `.glb`, `.gltf`, `.obj`, `.stl`, `.ifc`, `.ply` or `.splat` file. `.ply` and `.splat` are shown as Gaussian splats |
| `info` | An information panel | `informationData`, `faceViewer`: see [Information panels](#information-panels) |
| `group` | An invisible parent for other objects | |
| `scorepanel` | The scoreboard of the scene's [targets](#targets) | |

Fields for any object:

| Field | Meaning |
|---|---|
| `color`, `opacity` | Its colour, and from 0 (invisible) to 1 (solid). A model keeps the colours of its file |
| `visibleState` | `false` hides the object at the start, until an [action](#actions) shows it. On a `group`, it hides all its objects |
| `group` | The id of the `group` object it belongs to. Its position is then relative to that group |
| `unmirrored` | `true` shows a model as it is in its file. Without it, a model has the mirrored look that older scenes were made with |
| `selecedPano` | An image or video on the object: see [Images and videos](#images-and-videos) |
| `clickActions` | The [actions](#actions) that run when it is clicked |
| `annotations` | Markers on the object: see [Annotations](#annotations) |
| `animations` | Movements that never stop: `{ "type": "speenObject", "enabled": true, "options": { "axis": "Y", "speed": 0.5 } }` turns it around itself, and `{ "type": "orbit", "enabled": true, "options": { "centerObject": { "id": 3 }, "axis": "Y", "orbitRadius": 2, "speed": 0.01 } }` takes it round another object. At speed 1, an object turns 6 radians per second around itself, or 60 round another. With `"usePeriod": true` an orbit takes its speed from `period` |
| `bakedAnimations` | The animations inside a model's file: `[{ "name": "Open", "playing": true }]`. Those not listed as playing wait for an action |
| `explode`, `exp_dist` | `true` lets action 6 pull the model's parts apart, and how far (2 m) |

### Physics

| Field | Meaning |
|---|---|
| `isgrabbable` | It can be picked up with a controller, or by touch in AR on a phone. Let go, it falls when its mass is above 0, and otherwise stays where it is |
| `isthrowable` | It can be picked up and thrown, and it falls and bounces |
| `isStaticObject` | It stays where it is, and other objects rest on it and bump into it |
| `isSolid` | For models that stay in place: `true` fills their openings, anything else keeps them. For targets: `false` lets objects pass through |
| `physics` | `{ mass, restitution, friction }`: its mass in kg (0 stays in place, but what can be thrown then weighs 0.9), how much it bounces and how much it slows down what slides on it, both up to 1 (0.5 when they are 0 or missing). Also `forces`: a list of the object's own [forces](#forces) that start with the scene |

Give an object only one of `isgrabbable`, `isthrowable` and `isStaticObject`. One with none of the fields above isn't
part of the physics. One that falls below the floor, or ends up more than 15 m from where it started, comes back to its
place.

### Images and videos

`selecedPano` (spelled this way in the format) puts an image or a video on a box, sphere, cylinder or information panel,
or a 360° view behind an object:

| Field | Meaning |
|---|---|
| `showPano` | `true` shows it on the object |
| `openportal` | `true` opens it as a 360° view through a door, when the object is selected in AR |
| `muted` | `false` lets a video play with sound when the viewer is near. Otherwise it waits for a click |
| `unmirrored` | `true` shows an image so that it reads right from outside |
| `pano.localPath` | The image or video file. For a portal it can also be a folder with the six pictures of a cube map: `px.jpg`, `nx.jpg`, `py.jpg`, `ny.jpg`, `pz.jpg`, `nz.jpg` |
| `pano.folder` | Set when it is such a folder |
| `pano.data.is360video` | `true` for a 360° video |

Videos are `.mp4`, `.webm` or `.ogg` files. One video plays at a time.

### Information panels

A panel is 1 m wide at a `scale` of 1, and as tall as its rows need. A rotation with an `x` of -1.5708 (-90°), or
without an `x`, stands it up; an `x` of 0 lays it on its back, with its front up. With `faceViewer: true` it stays in
its place and always turns its front to the viewer, wherever they stand. `informationData` is the list of its rows, from
top to bottom:

| Field | Meaning |
|---|---|
| `id` | Unique in the scene |
| `type` | `"text"`, `"action"` (a button) or `"document"` |
| `text` | What it says |
| `fontSize`, `textColor`, `background`, `borderColor` | Its look |
| `syncactions` | For a button: the [actions](#actions) it runs |
| `document` | For a document: `{ title, pages: ["assets/documents/…/0001.jpg", …] }`, one picture per page |

### Annotations

| Field | Meaning |
|---|---|
| `id` | Unique in the scene |
| `position` | Where the marker is on the object, in the object's own coordinates |
| `content` | The label's text |
| `color`, `background`, `fontSize`, `width`, `height` | The label's look |
| `offset` | How far above the marker the label floats (0.8 m) |
| `enabled` | `true` shows the label from the start; otherwise a click on the marker does |
| `media` | A picture, `{ "kind": "image", "localPath": "…" }`, or a document, `{ "kind": "document", "title": "…", "pages": ["…"] }`, in the label |

The marker's own picture is `assets/annotations/marker.png`.

### Targets

An object with `isTarget: true` counts the objects that touch it. `target` says how:

| Field | Meaning |
|---|---|
| `gameplaytype` | `"Collect items"`: each object counts once. `"Collect points"`: every hit gives points, for objects that are moving |
| `targetitems` | The ids of the objects that count |
| `targetPointObjects` | Points per object: `[{ "id": 5, "points": 10 }]`. Others give 1 |
| `points` | The points to reach |
| `title` | Its name on the scoreboard |
| `actionEnabled`, `action.syncactions` | The [actions](#actions) that run on contact |
| `completeActionEnabled`, `completeAction.syncactions` | The actions that run when the points are reached |

Without a `scorepanel` in the scene, each target shows its own score above it.

## Actions

An action list runs from first to last. Each action has a `type` and, for most, a `data` list with the objects it is
about (by `id`):

| `type` | Action | Fields |
|---|---|---|
| 1 | Show or hide objects, groups or ropes | `data: [{ id, visibleState }]`. A group's entry counts only when it changes the group's state |
| 2 | Wait | `delay`, in seconds |
| 3 | Resize objects | `scalefactor`; `data: [{ id, scaleSate: true }]` (spelled this way in the format) |
| 4 | Play or stop an animation of a model's file | `data: [{ ani_id, name, enabled }]`: the object's id, the animation's name, `false` to stop. One per action |
| 5 | Start or stop a [force](#forces) of an object, or push the object itself | `data: [{ id, force }]`, with `{ x, y, z }` as the `force` for a push. One per action |
| 6 | Explode every model with `explode: true`, or put it back together | |
| 7 | Switch a light on an object on or off | `data: [{ id, light: { enabled, intensity, color } }]` |
| 8 | Play a sound | `data: [{ url }]`: its key in `sounds` |
| 9 | Move an object | `targetObjectId`, `targetPosition`, `duration` in seconds. Parts that are snapped onto it go along. The next action waits for it |
| 10 | Feedback | This viewer doesn't show it |
| 11 | Explode chosen models | `explodeDistance` in metres (0 puts them back together), for a building (IFC) in its own metres; `data: [{ id, ifcExplode: true }]` |
| 12 | Open a 360° view, or close it again. Only from a panel's button | `openAs`: `"skybox"`, or `"portal"` for a door in AR; `data: [{ id, localPath, data: { is360video } }]` |
| 13 | Show an image or a video on a box, sphere or cylinder, or take it off again | `targetObjectId`; `data: [{ localPath, isVideo }]` |
| 14 | Reset the scene: everything goes back to how it was at the start | |

## Forces

A force moves every loose object around the place where its own object belongs. The object it belongs to needs no
physics itself, and what somebody holds is left alone.

| Field | Meaning |
|---|---|
| `id` | Unique among the object's forces. An action with the same `id` stops the one that started with the scene |
| `type` | 1: an impulse, which throws things away. 2: an explosion, the same with a sixtieth of the strength. 3: a field, which attracts. 4: an updraft, which lifts what is above its object. 5: a vortex, which turns things round its object |
| `radius` | How far it reaches, in metres |
| `height` | For 4 and 5: how far up it reaches |
| `strength` | The push grows with it, and with the distance from the object. With 1, an impulse gives 1 kg at 1 m almost 1 m/s |
| `falloff` | For 1 to 3: `"linear"` makes it weaker towards the `radius`, `"Constant"` doesn't |
| `timeout` | For 3, 4 and 5: how many seconds it lasts. 0 is until it is stopped |
| `replay` | For 1 and 2: `enabled` ones repeat every so many seconds (0 is never) |
| `enabled` | In an object's `physics.forces`: it starts with the scene. In an action: `false` stops a repeating force, and doesn't start a field |

An impulse or an explosion works every time its action runs. The others start the first time and stop the next.

## Ropes

| Field | Meaning |
|---|---|
| `id` | Unique in the scene |
| `startObjectId`, `endObjectId` | The objects it hangs between |
| `length` | In metres. 0 makes it as long as the distance between them |
| `diameter`, `segments`, `color` | Its thickness (0.05 m), number of parts (10, from 2 to 200) and colour |
| `groundCollide` | `true` keeps it above the floor |
| `noBounce` | `true` stops an object firmly when the rope is stretched to its full length; otherwise the rope pulls it back |
| `enabled` | The rope exists only when this is `true` |
| `visibleState` | `false` hides it at the start, until an [action](#actions) shows it |
| `group` | The id of the `group` object it is shown and hidden with |

## Joints

`{ "bodies": [idA, idB], "constraint": { "value": "HINGE", "data": { … } } }`

`value` is a name from Babylon.js's `PhysicsConstraintType`, such as `LOCK`, `BALL_AND_SOCKET`, `DISTANCE`, `HINGE` or
`PRISMATIC`, and `data` its parameters (`pivotA`, `pivotB`, `axisA`, `axisB`, `maxDistance`). Both objects must be part
of the [physics](#physics).

## Snapping

A snap collection is a set of parts and the place of each. A part that is let go, or lands,
within 0.3 m of its place snaps into it.

| Field | Meaning |
|---|---|
| `id`, `title` | The collection |
| `objects` | `[{ id, position, rotation }]`: the parts, and where each belongs |
| `prerequisites` | The ids of collections that must be complete first |
| `actionEnabled`, `action.syncactions` | The [actions](#actions) that run once all its parts are in place |

## Credits

One entry per file:

```json
{
  "title": "Steam engine",
  "label": "3D object",
  "license": {
    "own": false,
    "title": "Steam engine",
    "author": "Jane Doe",
    "source": "Sketchfab",
    "sourceUrl": "https://…",
    "licenceName": "CC BY 4.0",
    "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
    "changed": false
  }
}
```

`own: true` is for the creator's own work. Without `license`, the viewer shows "Licence not given".

If you host someone's scene, keep its credits: most licences ask for them.
