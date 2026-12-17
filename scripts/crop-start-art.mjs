// 선생님이 준 참조 그림(시작 화면 시안, 1344×756)에서 출입증 똑곰이 얼굴과 금색 배지를 잘라 냅니다.
//   node scripts/crop-start-art.mjs "<시안 그림 경로>" public/art
import sharp from "sharp";

const [src, out] = process.argv.slice(2);
await sharp(src)
  .extract({ left: 873, top: 183, width: 78, height: 78 })
  .resize(192, 192, { kernel: "lanczos3" })
  .png()
  .toFile(`${out}/pass-bear.png`);
await sharp(src)
  .extract({ left: 1146, top: 176, width: 76, height: 84 })
  .resize(152, 168, { kernel: "lanczos3" })
  .png()
  .toFile(`${out}/pass-badge.png`);
console.log("ok");
