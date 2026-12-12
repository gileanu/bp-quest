import { deflateSync } from "node:zlib"

// A tiny bitmap alphabet avoids a font/Sharp/drawtext dependency. The local FFmpeg
// build has no drawtext filter. Only generated pixels, never user filter syntax, enter FFmpeg.
const GLYPHS: Record<string, string> = {
  A: "01110 10001 10001 11111 10001 10001 10001",
  B: "11110 10001 10001 11110 10001 10001 11110",
  C: "01111 10000 10000 10000 10000 10000 01111",
  D: "11110 10001 10001 10001 10001 10001 11110",
  E: "11111 10000 10000 11110 10000 10000 11111",
  F: "11111 10000 10000 11110 10000 10000 10000",
  G: "01111 10000 10000 10111 10001 10001 01111",
  H: "10001 10001 10001 11111 10001 10001 10001",
  I: "11111 00100 00100 00100 00100 00100 11111",
  J: "00111 00010 00010 00010 10010 10010 01100",
  K: "10001 10010 10100 11000 10100 10010 10001",
  L: "10000 10000 10000 10000 10000 10000 11111",
  M: "10001 11011 10101 10101 10001 10001 10001",
  N: "10001 11001 10101 10011 10001 10001 10001",
  O: "01110 10001 10001 10001 10001 10001 01110",
  P: "11110 10001 10001 11110 10000 10000 10000",
  Q: "01110 10001 10001 10001 10101 10010 01101",
  R: "11110 10001 10001 11110 10100 10010 10001",
  S: "01111 10000 10000 01110 00001 00001 11110",
  T: "11111 00100 00100 00100 00100 00100 00100",
  U: "10001 10001 10001 10001 10001 10001 01110",
  V: "10001 10001 10001 10001 10001 01010 00100",
  W: "10001 10001 10001 10101 10101 10101 01010",
  X: "10001 10001 01010 00100 01010 10001 10001",
  Y: "10001 10001 01010 00100 00100 00100 00100",
  Z: "11111 00001 00010 00100 01000 10000 11111",
  "0": "01110 10001 10011 10101 11001 10001 01110",
  "1": "00100 01100 00100 00100 00100 00100 01110",
  "2": "01110 10001 00001 00010 00100 01000 11111",
  "3": "11110 00001 00001 01110 00001 00001 11110",
  "4": "00010 00110 01010 10010 11111 00010 00010",
  "5": "11111 10000 10000 11110 00001 00001 11110",
  "6": "01110 10000 10000 11110 10001 10001 01110",
  "7": "11111 00001 00010 00100 01000 01000 01000",
  "8": "01110 10001 10001 01110 10001 10001 01110",
  "9": "01110 10001 10001 01111 00001 00001 01110",
  "!": "00100 00100 00100 00100 00100 00000 00100",
  ":": "00000 00100 00100 00000 00100 00100 00000",
  "-": "00000 00000 00000 11111 00000 00000 00000",
  ".": "00000 00000 00000 00000 00000 00100 00100",
  "/": "00001 00001 00010 00100 01000 10000 10000",
  "?": "01110 10001 00001 00010 00100 00000 00100",
}
function crc32(data: Buffer) {
  let crc = 0xffffffff
  for (const byte of data) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++)
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
  }
  return (crc ^ 0xffffffff) >>> 0
}
function chunk(type: string, data: Buffer) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const payload = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(payload))
  return Buffer.concat([length, payload, crc])
}
export function textOverlay(title: string, subtitle: string): Buffer {
  const width = 720,
    height = 1280
  const pixels = Buffer.alloc(width * height * 4)
  function box(x: number, y: number, w: number, h: number, color: number[]) {
    for (let row = y; row < Math.min(height, y + h); row++)
      for (let col = x; col < Math.min(width, x + w); col++) {
        const offset = (row * width + col) * 4
        for (let c = 0; c < 4; c++) pixels[offset + c] = color[c]
      }
  }
  function text(
    value: string,
    x: number,
    y: number,
    scale: number,
    color = [255, 255, 255, 255]
  ) {
    const ascii = value
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
    for (const char of ascii) {
      const glyph = GLYPHS[char]?.split(" ")
      if (glyph)
        for (let row = 0; row < 7; row++)
          for (let col = 0; col < 5; col++)
            if (glyph[row][col] === "1")
              box(x + col * scale, y + row * scale, scale, scale, color)
      x += 6 * scale
    }
  }
  box(24, 32, 672, 80, [12, 16, 26, 220])
  text("BEACH, PLEASE! / CREATOR", 44, 57, 4)
  box(24, 972, 672, 254, [12, 16, 26, 235])
  box(44, 996, 95, 8, [191, 255, 85, 255])
  const cleanTitle = title.replace(/[^\x20-\x7E\u00C0-\u024F]/g, " ").trim()
  text(cleanTitle.slice(0, 25), 44, 1030, 4)
  text(cleanTitle.slice(25, 50), 44, 1074, 4)
  text(subtitle.slice(0, 34), 44, 1140, 3, [191, 255, 85, 255])
  text("DEMO EXPORT / 9:16", 44, 1180, 3, [190, 195, 205, 255])
  const scanlines = Buffer.alloc((width * 4 + 1) * height)
  for (let row = 0; row < height; row++)
    pixels.copy(
      scanlines,
      row * (width * 4 + 1) + 1,
      row * width * 4,
      (row + 1) * width * 4
    )
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(scanlines)),
    chunk("IEND", Buffer.alloc(0)),
  ])
}
