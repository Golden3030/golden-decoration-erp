import type { NextConfig } from "next";
// @ts-ignore
import withPWAInit from "next-pwa";

const withPWA = withPWAInit({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
  register: true,
  skipWaiting: true,
  publicExcludes: ["!packages/**/*"], // ملفات الباقات ماتتحملش مسبقاً على كل جهاز
});

const nextConfig: NextConfig = {
  reactStrictMode: true,
  
  // فحص الأنواع شغال: أي خطأ بيوقف الرفع والنسخة القديمة تفضل على الموقع
};

export default withPWA(nextConfig);