'use strict';

/**
 * Renders the Homey store PNGs from an inline SVG using sharp.
 *   npm run images
 *
 * App images:    assets/images/small.png (250x175), large.png (500x350)
 * Driver images: drivers/itc308/assets/images/small.png (75x75), large.png (500x500)
 */

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const ROOT = path.join(__dirname, '..');

// White thermometer + warm/cool marks, centred in a `size`x`size` box.
function iconGroup(cx, cy, scale) {
  return `
    <g transform="translate(${cx} ${cy}) scale(${scale}) translate(-128 -128)">
      <g fill="none" stroke="#ffffff" stroke-width="14" stroke-linecap="round" stroke-linejoin="round">
        <path d="M128 42 a26 26 0 0 1 26 26 v76 a40 40 0 1 1 -52 0 v-76 a26 26 0 0 1 26 -26 z"/>
        <line x1="128" y1="92" x2="128" y2="158"/>
      </g>
      <circle cx="128" cy="178" r="22" fill="#ffffff"/>
      <path d="M196 70 q16 16 0 32 q-16 -16 0 -32 z" fill="#FFD1C2"/>
      <g stroke="#CDEBFA" stroke-width="7" stroke-linecap="round">
        <line x1="60" y1="78" x2="60" y2="106"/>
        <line x1="47" y1="85" x2="73" y2="99"/>
        <line x1="73" y1="85" x2="47" y2="99"/>
      </g>
    </g>`;
}

function bgSvg(w, h, cx, cy, scale) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#00B9E3"/>
        <stop offset="1" stop-color="#007B9E"/>
      </linearGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#g)"/>
    ${iconGroup(cx, cy, scale)}
  </svg>`;
}

async function render(svg, w, h, outFile) {
  await fs.promises.mkdir(path.dirname(outFile), { recursive: true });
  await sharp(Buffer.from(svg)).resize(w, h).png().toFile(outFile);
  console.log('wrote', path.relative(ROOT, outFile), `(${w}x${h})`);
}

async function main() {
  // App images (landscape)
  await render(bgSvg(250, 175, 125, 87, 0.52), 250, 175, path.join(ROOT, 'assets/images/small.png'));
  await render(bgSvg(500, 350, 250, 175, 1.05), 500, 350, path.join(ROOT, 'assets/images/large.png'));

  // Driver images (square)
  await render(bgSvg(75, 75, 37.5, 37.5, 0.22), 75, 75, path.join(ROOT, 'drivers/itc308/assets/images/small.png'));
  await render(bgSvg(500, 500, 250, 250, 1.5), 500, 500, path.join(ROOT, 'drivers/itc308/assets/images/large.png'));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
