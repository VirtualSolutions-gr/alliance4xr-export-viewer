// A still picture of a video, for as long as it doesn't play. Made in the browser, once for each video.

const MAX_WIDTH = 2048;
const TIMEOUT_MS = 20000;
const AT_ONCE = 2;

const pictures = new Map(); // video address -> promise of { image: the picture's blob: address or null, isMissing }
const waiting = [];
let running = 0;

// A JPEG of what the video shows now
export function pictureOfFrame(video) {
  const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
  canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error("No picture"))),
      "image/jpeg",
      0.85
    );
  });
}

// Many videos start with a black frame
function isDark(video) {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 16;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(video, 0, 0, 32, 16);
  const { data } = context.getImageData(0, 0, 32, 16);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2];
  return sum / (32 * 16 * 3) < 20;
}

function goTo(video, seconds) {
  return new Promise((resolve) => {
    video.onseeked = resolve;
    video.currentTime = seconds;
  });
}

// The first frame, which costs only the start of the file. When it is black, one a tenth of the way in, at most 5 s.
async function takePicture(video) {
  await goTo(video, 0.001); // loads the frame
  if (isDark(video)) {
    const length = isFinite(video.duration) ? video.duration : 0;
    await goTo(video, length ? Math.min(Math.max(length * 0.1, 0.5), 5, length) : 1);
  }
  return pictureOfFrame(video);
}

async function makePicture(url) {
  const video = document.createElement("video");
  video.crossOrigin = "anonymous";
  video.muted = true;
  video.playsInline = true;
  video.preload = "metadata"; // "auto" would go on loading the video
  try {
    return await new Promise((resolve) => {
      setTimeout(() => resolve({ image: null, isMissing: false }), TIMEOUT_MS);
      video.onerror = () => resolve({ image: null, isMissing: true });
      video.onloadedmetadata = () =>
        takePicture(video).then(
          (image) => resolve({ image, isMissing: false }),
          () => resolve({ image: null, isMissing: false })
        );
      video.src = url;
    });
  } finally {
    video.onerror = null;
    video.removeAttribute("src");
    video.load(); // stops the download
  }
}

async function makeNext() {
  if (running >= AT_ONCE || !waiting.length) return;
  running++;
  const { url, done } = waiting.shift();
  done(await makePicture(url));
  running--;
  makeNext();
}

export function videoPicture(url) {
  if (!pictures.has(url)) {
    pictures.set(url, new Promise((done) => waiting.push({ url, done })));
    makeNext();
  }
  return pictures.get(url);
}
