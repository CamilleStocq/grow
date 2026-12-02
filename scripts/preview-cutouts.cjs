// Composes all cut-outs on a mint background for visual review.
const sharp = require('../node_modules/@imgly/background-removal-node/node_modules/sharp');
const fs = require('fs');
(async () => {
  const files = fs.readdirSync('public/plants').filter((f) => f.endsWith('.webp'));
  const tiles = [];
  for (let i = 0; i < files.length; i++) {
    const img = await sharp('public/plants/' + files[i]).resize(240, 280, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    const label = Buffer.from(`<svg width="260" height="310"><text x="10" y="302" font-size="15" font-family="Arial" fill="#333">${files[i].replace('.webp', '')}</text></svg>`);
    tiles.push({ input: img, left: (i % 5) * 260 + 10, top: Math.floor(i / 5) * 310 + 6 }, { input: label, left: (i % 5) * 260, top: Math.floor(i / 5) * 310 });
  }
  await sharp({ create: { width: 1300, height: Math.ceil(files.length / 5) * 310, channels: 3, background: '#e3f1d6' } }).composite(tiles).jpeg({ quality: 75 }).toFile(process.argv[2]);
})();
