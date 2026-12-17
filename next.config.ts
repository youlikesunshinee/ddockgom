import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // cacheComponents 는 끕니다: 사용자 24명 규모라 캐시 이득이 작고,
  // 켜 두면 로그인 정보를 읽는 화면마다 Suspense·캐시 지시어가 필요해 코드가 복잡해집니다.
  // 교사 어휘 엑셀 올리기 (약 0.3MB) 여유
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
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
