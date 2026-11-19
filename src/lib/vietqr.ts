/**
 * Chuỗi VietQR (chuẩn NAPAS / EMVCo) cho chuyển khoản nhanh 24/7.
 * Mọi app ngân hàng Việt Nam quét được, tự điền số tài khoản, số tiền, nội dung.
 * Tạo ngay trên server — không gửi số tài khoản / số tiền ra dịch vụ bên ngoài.
 */

const tlv = (id: string, value: string) => `${id}${String(value.length).padStart(2, "0")}${value}`;

/** CRC16-CCITT (FALSE): đa thức 0x1021, giá trị đầu 0xFFFF. */
export function crc16(s: string): string {
  let crc = 0xffff;
  for (const ch of Buffer.from(s, "utf8")) {
    crc ^= ch << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** Nội dung chuyển khoản an toàn: bỏ dấu, chỉ chữ số + chữ cái + khoảng trắng, tối đa 25 ký tự. */
export function transferNote(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, (c) => (c === "đ" ? "d" : "D"))
    .replace(/[^A-Za-z0-9 ]/g, "").replace(/\s+/g, " ").trim().slice(0, 25).trim();
}

interface VietQrInput { bin: string; account: string; amount?: number; note?: string }

export function vietQrPayload({ bin, account, amount, note }: VietQrInput): string {
  if (!/^\d{6}$/.test(bin)) throw new Error("Mã BIN ngân hàng phải gồm 6 chữ số");
  if (!/^[0-9A-Za-z]{1,19}$/.test(account)) throw new Error("Số tài khoản không hợp lệ");
  const merchant = tlv("00", "A000000727") + tlv("01", tlv("00", bin) + tlv("01", account)) + tlv("02", "QRIBFTTA");
  let s = tlv("00", "01") + tlv("01", amount ? "12" : "11") + tlv("38", merchant) + tlv("53", "704");
  if (amount) s += tlv("54", String(Math.round(amount)));
  s += tlv("58", "VN");
  const n = note ? transferNote(note) : "";
  if (n) s += tlv("62", tlv("08", n));
  s += "6304";
  return s + crc16(s);
}
