import "server-only";
import QRCode from "qrcode";
import { cn } from "@/lib/utils";

/** Mã QR dạng SVG, tạo trên server (in sắc nét, không cần dịch vụ ngoài). */
export async function QrCode({ value, className, label }: { value: string; className?: string; label: string }) {
  const svg = await QRCode.toString(value, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#202124", light: "#ffffff" } });
  return <div role="img" aria-label={label} className={cn("[&>svg]:w-full [&>svg]:h-auto bg-white", className)} dangerouslySetInnerHTML={{ __html: svg }} />;
}
