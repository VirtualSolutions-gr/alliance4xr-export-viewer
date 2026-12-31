// What the rest of the viewer needs to know about AR.
export const session = {
  isAR: false, // in AR, on a headset or a phone
  isOnPhone: false, // in AR on a phone, where the scene is placed in the room
};

// Whether selecting this object opens a portal: in AR, with "Open with portal" and a 360° picture or video to show
export function opensPortal(data) {
  return session.isAR && Boolean(data?.selecedPano?.openportal && data.selecedPano.pano?.localPath);
}
