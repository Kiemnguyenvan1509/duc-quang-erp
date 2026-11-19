import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // build:check build vào thư mục riêng để không đụng dev server (.next)
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // Thư viện chỉ chạy phía server: nạp trực tiếp từ node_modules, không đóng gói
  // (tránh lỗi "Cannot find module ./vendor-chunks/exceljs.js" của dev server).
  serverExternalPackages: ["exceljs", "qrcode"],
};

export default nextConfig;
