// Original minimalist MUJI frosted glass tube icon with Morandi mineral layers.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function hex(c) {
  return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
}

function blend(bg, fg, alpha) {
  return [
    Math.round(bg[0] * (1 - alpha) + fg[0] * alpha),
    Math.round(bg[1] * (1 - alpha) + fg[1] * alpha),
    Math.round(bg[2] * (1 - alpha) + fg[2] * alpha)
  ];
}

function drawIcon(n) {
  const bg = hex(0xf2efe8);
  const paper = hex(0xfbf9f4);
  const rim = hex(0x8e887b);
  const lip = hex(0xa9a295);
  const sage = hex(0x6d8c7b);
  const ochre = hex(0xc7aa74);
  const clay = hex(0xb87c68);
  const mist = hex(0x6b8199);

  const cx = n * 0.5;
  const tubeHalfW = n * 0.165;
  const tubeTop = n * 0.22;
  const tubeStraightBottom = n * 0.675;
  const tubeR = tubeHalfW;
  const strokeW = Math.max(2, n * 0.022);
  const innerR = tubeR - strokeW;

  const data = Buffer.alloc((n * 3 + 1) * n);

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let col = bg;

      const dx = Math.abs(px - cx);
      // Distance inside rounded bottom tube
      const inStraight = py >= tubeTop && py <= tubeStraightBottom && dx <= tubeHalfW;
      const dyCircle = py - tubeStraightBottom;
      const distBottom = Math.hypot(dx, dyCircle);
      const inRound = py > tubeStraightBottom && distBottom <= tubeR;
      const inTubeOuter = inStraight || inRound;

      const inInnerStraight = py >= tubeTop + strokeW * 0.4 && py <= tubeStraightBottom && dx <= innerR;
      const inInnerRound = py > tubeStraightBottom && distBottom <= innerR;
      const inTubeInner = inInnerStraight || inInnerRound;

      if (inTubeOuter) {
        col = rim;
      }
      if (inTubeInner) {
        col = paper;
        // 3 calm Morandi mineral layers inside
        if (py >= n * 0.66) col = clay;
        else if (py >= n * 0.52) col = ochre;
        else if (py >= n * 0.38) col = sage;
        else if (py >= n * 0.355) col = blend(paper, mist, 0.08);

        // Frosted satin vertical sheen on the left wall
        if (px < cx - innerR * 0.48 && px > cx - innerR * 0.72 && py > tubeTop + n * 0.04 && py < n * 0.75) {
          col = blend(col, [255, 255, 255], 0.34);
        }
        // Soft right wall shading
        if (px > cx + innerR * 0.58) {
          col = blend(col, [90, 86, 78], 0.1);
        }
      }

      // Frosted lip bar at mouth
      const lipW = tubeHalfW + n * 0.032;
      const lipTop = tubeTop - n * 0.025;
      const lipBottom = tubeTop + n * 0.018;
      if (dx <= lipW && py >= lipTop && py <= lipBottom) {
        const edge = dx > lipW - strokeW * 0.7 || py < lipTop + strokeW * 0.65 || py > lipBottom - strokeW * 0.65;
        col = edge ? lip : paper;
      }

      // Minimal wooden base line under the tube
      if (py >= n * 0.875 && py <= n * 0.90 && dx <= n * 0.28) {
        col = hex(0xcbb699);
      }

      const off = y * (n * 3 + 1) + 1 + x * 3;
      data[off] = col[0];
      data[off + 1] = col[1];
      data[off + 2] = col[2];
    }
  }

  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  writeFileSync('icons/app-' + n + '.png', drawIcon(n));
}
console.log('Generated Sand Sort icons (180, 192, 512).');
