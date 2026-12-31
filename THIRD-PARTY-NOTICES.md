# Third-party notices

## In this repository

| Part | Where | Origin | Licence |
|---|---|---|---|
| IFC loader | `js/objects/ifc-loader.js` | Adapted from [web-ifc-babylon](https://github.com/polyramus/web-ifc-babylon) by Anders Lundgren, Copyright (c) 2020-2021 web-ifc contributors | [Mozilla Public License 2.0](licenses/MPL-2.0.txt) |
| The door of the AR portal | `js/xr/portal/door.js` | Adapted from the "AR Portal" WebXR demo in the [Babylon.js documentation](https://doc.babylonjs.com/features/featuresDeepDive/webXR/webXRDemos) | [Apache License 2.0](licenses/Apache-2.0.txt) |
| Icons play-fill, pause-fill, volume-up-fill and volume-mute-fill | `ICONS` in `js/media/sound-buttons.js` | [Bootstrap Icons](https://icons.getbootstrap.com), Copyright (c) 2019-2024 The Bootstrap Authors | [MIT License](licenses/MIT-bootstrap-icons.txt) |
| The EU flag with "Co-funded by the European Union" | `docs/eu-funding.png` | The [European flag](https://european-union.europa.eu/principles-countries-history/symbols/european-flag_en) of the European Union | Not under this repository's licence: the EU's own rules for the use of its flag apply |

What was changed is noted next to the code. `js/objects/ifc-loader.js` stays under the Mozilla Public License 2.0 as a
whole, with the changes made to it.

## Loaded by the page

These are not in the repository. The page loads them from public servers.

| Library | Version | Loaded from | Licence |
|---|---|---|---|
| [Babylon.js](https://github.com/BabylonJS/Babylon.js), its loaders and GUI | 8.50.2 | cdn.jsdelivr.net | Apache License 2.0 |
| [web-ifc](https://github.com/ThatOpen/engine_web-ifc) | 0.0.71 | cdn.jsdelivr.net; its WebAssembly files are in the export's `assets/wasm/` | Mozilla Public License 2.0 |
| [Havok Physics for Babylon.js](https://www.npmjs.com/package/@babylonjs/havok) | as served | cdn.babylonjs.com | MIT License |
| [Draco](https://github.com/google/draco) decoder, only for models compressed with it | as served | cdn.babylonjs.com | Apache License 2.0 |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) decoder, only for models compressed with it | as served | cdn.babylonjs.com | MIT License |
| KTX2 decoder of Babylon.js, only for textures compressed with it | as served | cdn.babylonjs.com | Apache License 2.0 |
| Controller models of [WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles), only in VR and AR | as served | immersive-web.github.io | MIT License |
| Hand models, and controller models for when the ones above don't load, of [Babylon.js Assets](https://github.com/BabylonJS/Assets), only in VR and AR | as served | assets.babylonjs.com, controllers.babylonjs.com | Creative Commons Attribution 4.0 International, unless a model's own folder says otherwise |
