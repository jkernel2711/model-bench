// Draws the test pictures from scratch, so the right answers are known exactly.
import zlib from 'node:zlib';
const W = 480, H = 320;
const COLOURS = { red: [214, 40, 40], blue: [35, 90, 200], green: [30, 140, 70], yellow: [240, 190, 20], black: [20, 20, 20] };
function canvas() {
  const px = Buffer.alloc(W * H * 3, 255);
  const dot = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) px.set(COLOURS[c], (y * W + x) * 3); };
  return {
    rect(x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) dot(i, j, c); },
    circle(cx, cy, r, c) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r) dot(cx + i, cy + j, c); },
    png() {
      const raw = Buffer.alloc(H * (W * 3 + 1));
      for (let y = 0; y < H; y++) px.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
      const chunk = (type, data) => {
        const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
        out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(zlib.crc32(body), body.length + 4);
        return out;
      };
      const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2;
      return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]).toString('base64');
    },
  };
}
const GLYPHS = { 2: '11110001000111110001000011111', 7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'], 4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], 9: ['01110', '10001', '10001', '01111', '00001', '00001', '01110'], 3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'] };
GLYPHS[2] = ['01110', '10001', '00001', '00110', '01000', '10000', '11111'];
export const pictures = {
  shapes() {
    const c = canvas();
    for (const [x, y] of [[60, 60], [190, 90], [330, 60], [120, 230], [420, 240]]) c.circle(x, y, 28, 'red');
    for (const [x, y] of [[230, 200], [380, 130], [20, 130]]) c.rect(x, y, 52, 52, 'blue');
    for (const [x, y] of [[270, 60], [330, 260]]) c.circle(x, y, 22, 'blue');
    return c.png();
  },
  digits() {
    const c = canvas();
    [...'74932'].forEach((d, n) => GLYPHS[d].forEach((row, y) => [...row].forEach((on, x) => { if (on === '1') c.rect(40 + n * 84 + x * 12, 110 + y * 14, 12, 14, 'black'); })));
    return c.png();
  },
  bars() {
    const c = canvas();
    [['red', 150], ['green', 95], ['blue', 205], ['yellow', 180]].forEach(([col, h], i) => c.rect(60 + i * 95, 280 - h, 60, h, col));
    c.rect(40, 280, 400, 3, 'black');
    return c.png();
  },
};
