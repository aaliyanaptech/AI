import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

// Generates a crisp 256x256 obsidian + amber LeadForge AI PNG and Windows ICO (zero external dependencies)
const SIZE = 256;
const raw = Buffer.alloc((SIZE * 4 + 1) * SIZE);

for (let y = 0; y < SIZE; y++) {
  const rowStart = y * (SIZE * 4 + 1);
  raw[rowStart] = 0; // PNG filter type 0
  for (let x = 0; x < SIZE; x++) {
    const px = rowStart + 1 + x * 4;
    const dx = x - SIZE / 2;
    const dy = y - SIZE / 2;
    const rOuter = 112;
    const dist = Math.hypot(dx, dy);

    // Rounded square mask
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    const corner = 44;
    const half = 118;
    let inside = false;
    if (ax <= half - corner || ay <= half - corner) {
      inside = ax <= half && ay <= half;
    } else {
      inside = Math.hypot(ax - (half - corner), ay - (half - corner)) <= corner;
    }

    if (!inside) {
      raw[px] = 0;
      raw[px + 1] = 0;
      raw[px + 2] = 0;
      raw[px + 3] = 0;
      continue;
    }

    // Obsidian gradient card background with warm amber radial glow
    const glow = Math.max(0, 1 - dist / rOuter);
    let R = Math.round(14 + glow * 45);
    let G = Math.round(14 + glow * 20);
    let B = Math.round(20 + glow * 8);

    // Bold amber flame/L emblem in the center
    const inStem = x >= 84 && x <= 116 && y >= 62 && y <= 192;
    const inFoot = x >= 84 && x <= 178 && y >= 162 && y <= 192;
    const inSpark = Math.hypot(x - 166, y - 86) <= 22;

    if (inStem || inFoot) {
      R = 249;
      G = 115;
      B = 22;
    } else if (inSpark) {
      R = 16;
      G = 185;
      B = 129;
    }

    raw[px] = R;
    raw[px + 1] = G;
    raw[px + 2] = B;
    raw[px + 3] = 255;
  }
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const idat = zlib.deflateSync(raw, { level: 9 });
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  pngChunk("IHDR", ihdr),
  pngChunk("IDAT", idat),
  pngChunk("IEND", Buffer.alloc(0)),
]);

// Wrap 256x256 PNG inside standard Windows Vista+ ICO container
const icoHeader = Buffer.alloc(6);
icoHeader.writeUInt16LE(0, 0); // reserved
icoHeader.writeUInt16LE(1, 2); // icon type
icoHeader.writeUInt16LE(1, 4); // image count

const icoEntry = Buffer.alloc(16);
icoEntry[0] = 0; // 0 = 256px width
icoEntry[1] = 0; // 0 = 256px height
icoEntry[2] = 0; // color palette
icoEntry[3] = 0; // reserved
icoEntry.writeUInt16LE(1, 4); // color planes
icoEntry.writeUInt16LE(32, 6); // bits per pixel
icoEntry.writeUInt32LE(png.length, 8); // image size
icoEntry.writeUInt32LE(22, 12); // image offset (6 + 16)

const ico = Buffer.concat([icoHeader, icoEntry, png]);

const outDir = path.join(process.cwd(), "build");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "icon.png"), png);
fs.writeFileSync(path.join(outDir, "icon.ico"), ico);
console.log("Generated build/icon.png and build/icon.ico (256x256)");
