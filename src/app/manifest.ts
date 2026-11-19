import type { MetadataRoute } from "next";

/** Cài đặt lên điện thoại (PWA): kỹ thuật viên mở thẳng màn hình "Việc của tôi". */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Đức Quang Elevator ERP",
    short_name: "Đức Quang",
    description: "Quản lý bảo trì, sửa chữa thang máy Đức Quang",
    start_url: "/tong-quan",
    scope: "/",
    display: "standalone",
    background_color: "#f6f6f4",
    theme_color: "#202124",
    lang: "vi",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
