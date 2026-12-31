// Gaussian splats. A headset sorts all splats for each eye, so of a big model it gets only the most visible ones
// (opacity × surface), up to a limit. PCs and phones get every splat. ?splatBudget=N in the page's address sets the
// limit, 0 for none.

import { isHeadset } from "../scene/device.js";
import { scene } from "../scene/engine.js";
import { fresh } from "../scene/scene-data.js";

const HEADSET_LIMIT = 300000;
const BYTES_PER_SPLAT = 32; // position and scale as 6 floats, then colour with opacity, and rotation, as 8 bytes
const OPACITY_BYTE = 27;
const BINS = 4096;

function splatLimit() {
  const asked = parseInt(new URLSearchParams(location.search).get("splatBudget"), 10);
  if (asked >= 0) return asked;
  return isHeadset ? HEADSET_LIMIT : 0;
}

// How visible each splat is, on a logarithmic scale
function splatWeights(bytes, count) {
  const floats = new Float32Array(bytes.buffer, bytes.byteOffset, count * 8);
  const weights = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const x = Math.abs(floats[8 * i + 3]);
    const y = Math.abs(floats[8 * i + 4]);
    const z = Math.abs(floats[8 * i + 5]);
    const opacity = bytes[BYTES_PER_SPLAT * i + OPACITY_BYTE] / 255;
    const weight = Math.log2(opacity * (x * y + y * z + z * x) + 1e-30);
    weights[i] = isFinite(weight) ? weight : -100;
  }
  return weights;
}

// The numbers of the `limit` most visible splats, in the file's order
function mostVisible(weights, limit) {
  let lowest = Infinity;
  let highest = -Infinity;
  for (const weight of weights) {
    lowest = Math.min(lowest, weight);
    highest = Math.max(highest, weight);
  }
  const range = highest - lowest || 1;
  const binOf = (weight) => Math.min(BINS - 1, Math.floor(((weight - lowest) / range) * BINS));

  const counts = new Uint32Array(BINS);
  for (const weight of weights) counts[binOf(weight)]++;
  // All splats in the bins above `edge` are kept, and as many of the edge's own as there is room for
  let edge = BINS - 1;
  let above = 0;
  while (edge > 0 && above + counts[edge] < limit) above += counts[edge--];
  let roomAtEdge = limit - above;

  const kept = new Uint32Array(limit);
  let next = 0;
  for (let i = 0; i < weights.length && next < limit; i++) {
    const bin = binOf(weights[i]);
    if (bin > edge || (bin === edge && roomAtEdge-- > 0)) kept[next++] = i;
  }
  return kept;
}

function pickRecords(source, size, kept, length) {
  const picked = new Uint8Array(length);
  kept.forEach((from, to) => picked.set(source.subarray(size * from, size * (from + 1)), size * to));
  return picked;
}

const asBytes = (data) =>
  ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : new Uint8Array(data);

// The file arrives after the mesh is made, so the limit is in place before the loader hands the splats over
function limitSplats(mesh, limit) {
  const { updateData } = mesh;
  mesh.updateData = function (data, sphericalHarmonics, ...rest) {
    const bytes = asBytes(data);
    const count = Math.floor(bytes.byteLength / BYTES_PER_SPLAT);
    if (count <= limit) return updateData.call(this, data, sphericalHarmonics, ...rest);
    const kept = mostVisible(splatWeights(bytes, count), limit);
    const splats = pickRecords(bytes, BYTES_PER_SPLAT, kept, limit * BYTES_PER_SPLAT);
    // Each of these textures holds 16 bytes per splat, in full rows
    const rowWidth = this.getEngine().getCaps().maxTextureSize;
    const textureSize = Math.ceil(limit / rowWidth) * rowWidth * 16;
    const textures = sphericalHarmonics?.map((texture) => pickRecords(asBytes(texture), 16, kept, textureSize));
    return updateData.call(this, splats.buffer, textures, ...rest);
  };
}

export async function loadSplat(data) {
  const mesh = new BABYLON.GaussianSplattingMesh(
    data.title || `splat_${data.id}`,
    fresh(data.objpath),
    scene,
    null,
    null,
    false
  );
  mesh.isSplat = true;
  const limit = splatLimit();
  if (limit > 0) limitSplats(mesh, limit);
  await mesh._loadingPromise; // the loader turns the splat upright when it is done: the object's scale comes after that
  return mesh;
}
