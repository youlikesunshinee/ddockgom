// 시작 화면 마을 그림(start-village.webp) 위 동물 친구들 자리에
// 선생님이 그린 최초 로봇 모습(cat/rabbit/dog/sparrow-robot.png)을 덮어 새 그림을 만듭니다.
//   node scripts/make-start-village.mjs
import sharp from "sharp";

const BG = "public/art/start-village.webp";
const OUT = "public/art/start-village-robots.webp";

// [그림, 가운데 x, 발 y, 높이] — 마을 그림(1344×756) 기준
const PLACES = [
  ["dog", 283, 582, 182],
  ["cat", 716, 584, 196],
  ["rabbit", 826, 584, 226],
  ["sparrow", 990, 582, 172],
];

const layers = [];
for (const [name, cx, footY, h] of PLACES) {
  const buf = await sharp(`public/art/${name}-robot.png`).resize({ height: h }).png().toBuffer();
  const { width } = await sharp(buf).metadata();
  layers.push({ input: buf, left: Math.round(cx - width / 2), top: footY - h });
}
await sharp(BG).composite(layers).webp({ quality: 90 }).toFile(OUT);
console.log("ok", OUT);
