import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // cacheComponents 는 끕니다: 사용자 24명 규모라 캐시 이득이 작고,
  // 켜 두면 로그인 정보를 읽는 화면마다 Suspense·캐시 지시어가 필요해 코드가 복잡해집니다.
  // 교사 어휘 엑셀 올리기 (약 0.3MB) 여유
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  // 학습 데이터 원본(data/seed/*.json)을 버셀 서버에도 함께 올림
  outputFileTracingIncludes: { "/**": ["./data/seed/*.json", "./src/app/og-bg.jpg"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
