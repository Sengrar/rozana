/**
 * Makes the app's home-screen icons from the drawing below:
 *   node scripts/make-icons.mjs
 *
 * Writes public/icons/app-192.png, app-512.png, app-maskable-512.png and
 * src/app/apple-icon.png. Run it again after changing the drawing, then
 * commit the PNG files. Uses sharp, which comes with Next.js.
 *
 * The drawing is a page of a bill book: ink-blue background, paper page,
 * red double margin, three ruled lines. The page stays inside the middle 80%,
 * so phones can cut the icon to a circle or rounded square ("maskable").
 */
import sharp from "sharp";

const INK_BLUE = "#1f4e8c";
const PAPER = "#fffdf7";
const MARGIN_RED = "#b42318";

/** @param {number} cornerRadius 0 for a full square (maskable, Apple) */
function drawing(cornerRadius) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${cornerRadius}" fill="${INK_BLUE}"/>
  <rect x="136" y="112" width="240" height="288" rx="18" fill="${PAPER}"/>
  <path d="M184 112v288M196 112v288" stroke="${MARGIN_RED}" stroke-width="6"/>
  <path d="M224 186h116M224 244h116M224 302h80" stroke="${INK_BLUE}"
        stroke-width="20" stroke-linecap="round"/>
</svg>`;
}

const outputs = [
  { file: "public/icons/app-192.png", size: 192, corner: 112 },
  { file: "public/icons/app-512.png", size: 512, corner: 112 },
  { file: "public/icons/app-maskable-512.png", size: 512, corner: 0 },
  { file: "src/app/apple-icon.png", size: 180, corner: 0 },
];

for (const { file, size, corner } of outputs) {
  await sharp(Buffer.from(drawing(corner)))
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(file);
  console.log(`wrote ${file} (${size} x ${size})`);
}
