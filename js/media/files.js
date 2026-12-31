// What kind of media a file is.

export const isVideoFile = (url) => /\.(mp4|webm|ogg)$/i.test(url);

export const is360Video = (picture) => picture.data?.is360video === true;
