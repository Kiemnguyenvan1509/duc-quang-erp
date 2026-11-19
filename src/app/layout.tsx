import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";

const beVietnam = Be_Vietnam_Pro({
  variable: "--font-be-vietnam",
  subsets: ["latin", "vietnamese"],
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: { default: "Đức Quang Elevator ERP", template: "%s · Đức Quang ERP" },
  description: "Hệ thống quản lý dịch vụ thang máy Đức Quang",
  applicationName: "Đức Quang ERP",
  // Thêm ra màn hình chính iPhone/Android, mở toàn màn hình như ứng dụng
  appleWebApp: { capable: true, title: "Đức Quang", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#202124", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <head>
        {/* display=block: icon font không hiện tên icon dạng chữ khi đang tải */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font, @next/next/google-font-display */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=block"
        />
      </head>
      <body className={`${beVietnam.variable} antialiased`}>{children}</body>
    </html>
  );
}
