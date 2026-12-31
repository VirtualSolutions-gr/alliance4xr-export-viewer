// A VR or AR headset's own browser, not a phone or a computer
export const isHeadset = /OculusBrowser|Quest|Pico|Wolvic|ViveBrowser/i.test(navigator.userAgent);
