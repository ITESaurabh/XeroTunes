import noiseTile from '../../assets/noise_asset.png';

// Redrawn faint because a background layer has no opacity of its own. Passed as a CSS
// variable because src/config also loads under plain Node, which can't import an image.
const NOISE_OPACITY = 0.03;

const img = new Image();
img.onload = () => {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.globalAlpha = NOISE_OPACITY;
  ctx.drawImage(img, 0, 0);
  document.documentElement.style.setProperty('--xt-acrylic-noise', `url(${canvas.toDataURL()})`);
};
img.src = noiseTile;
