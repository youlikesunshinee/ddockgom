// 파비콘·오픈그래프 배경 만들기 (선생님 그림을 자르고 줄이기만 함)
//   node scripts/make-brand-images.mjs
import sharp from "sharp";

// 1) 파비콘: 출입증 속 똑곰이 배지(public/art/pass-bear.png)를 동그랗게 오려 냄
const SRC = "public/art/pass-bear.png";
const circle = (n) =>
  Buffer.from(`<svg width="${n}" height="${n}"><circle cx="${n / 2}" cy="${n / 2}" r="${n / 2}" fill="#fff"/></svg>`);
async function roundIcon(size, out) {
  await sharp(SRC)
    .resize(size, size)
    .composite([{ input: circle(size), blend: "dest-in" }])
    .png()
    .toFile(out);
  console.log("✓", out);
}
await roundIcon(64, "src/app/icon.png");
// 아이폰 홈 화면용은 둥근 모서리를 기기가 알아서 씌우므로 크림색 바탕에 꽉 차게
await sharp({ create: { width: 180, height: 180, channels: 4, background: "#fdf5e8" } })
  .composite([{ input: await sharp(SRC).resize(164, 164).composite([{ input: circle(164), blend: "dest-in" }]).png().toBuffer(), top: 8, left: 8 }])
  .png()
  .toFile("src/app/apple-icon.png");
console.log("✓ src/app/apple-icon.png");

// 2) 오픈그래프 배경: 로봇 친구들 마을 그림을 1200x630 으로 (글씨는 opengraph-image.tsx 에서 얹음)
await sharp("public/art/start-village-robots.webp")
  .resize(1200, 675)
  .extract({ left: 0, top: 30, width: 1200, height: 630 })
  .jpeg({ quality: 85 })
  .toFile("src/app/og-bg.jpg");
console.log("✓ src/app/og-bg.jpg");
