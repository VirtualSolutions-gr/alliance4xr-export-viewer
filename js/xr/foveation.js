// Fixed foveation (less detail at the edges of the view), only when a headset can't keep up with the scene. It starts
// 3 s into a session and measures second by second: under 85 % of the headset's frame rate twice in a row is one step
// of a third, under 60 % once is two steps. It is never lowered again during the session.

const START_MS = 3000;
const AFTER_CHANGE_MS = 1500;
const MEASURE_MS = 1000;
const SLOW = 0.85;
const VERY_SLOW = 0.6;
const STEP = 1 / 3;
const LOWEST_RATE = 72; // of headsets that don't tell theirs

export function adaptFoveation(sessionManager) {
  let measuringFrom = 0;
  let frames = 0;
  let slowSeconds = 0;
  let best = 0;
  let level = null;

  const measureAfter = (delay) => {
    measuringFrom = performance.now() + delay;
    frames = 0;
  };

  sessionManager.onXRSessionInit.add(() => {
    slowSeconds = 0;
    best = 0;
    level = null;
    measureAfter(START_MS);
  });

  sessionManager.onXRFrameObservable.add(() => {
    const elapsed = performance.now() - measuringFrom;
    if (elapsed < 0) return;
    frames++;
    if (elapsed < MEASURE_MS) return;
    const rate = (frames * 1000) / elapsed;
    measureAfter(0);
    best = Math.max(best, rate);
    if (!sessionManager.isFixedFoveationSupported) return;
    level = level ?? sessionManager.session.renderState.baseLayer?.fixedFoveation ?? 0;

    const share = rate / (sessionManager.currentFrameRate || Math.max(LOWEST_RATE, Math.round(best)));
    slowSeconds = share < SLOW ? slowSeconds + 1 : 0;
    if (level >= 1 || !(share < VERY_SLOW || slowSeconds >= 2)) return;
    level = Math.min(1, level + (share < VERY_SLOW ? 2 : 1) * STEP);
    sessionManager.fixedFoveation = level;
    slowSeconds = 0;
    measureAfter(AFTER_CHANGE_MS);
  });
}
