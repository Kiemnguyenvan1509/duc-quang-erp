import { describe, expect, it } from "vitest";
import { crc16, transferNote, vietQrPayload } from "./vietqr";

describe("VietQR", () => {
  it("CRC16-CCITT đúng chuẩn (vector kiểm thử 123456789 → 29B1)", () => {
    expect(crc16("123456789")).toBe("29B1");
  });

  it("nội dung chuyển khoản bỏ dấu và ký tự đặc biệt", () => {
    expect(transferNote("Thanh toán CN26-00012 (Đức Quang)")).toBe("Thanh toan CN2600012 Duc");
  });

  it("tạo chuỗi có số tiền, nội dung và CRC hợp lệ", () => {
    const s = vietQrPayload({ bin: "970436", account: "0123456789", amount: 1500000, note: "CN26-00012" });
    expect(s.startsWith("000201010212")).toBe(true);
    expect(s).toContain("0010A000000727");
    expect(s).toContain("0006970436");
    expect(s).toContain("01100123456789");
    expect(s).toContain("54071500000");
    expect(s).toContain("5303704");
    expect(s).toContain("0809CN2600012");
    expect(s.slice(-4)).toBe(crc16(s.slice(0, -4)));
  });

  it("không có số tiền → mã tĩnh (11)", () => {
    expect(vietQrPayload({ bin: "970418", account: "123" }).slice(6, 12)).toBe("010211");
  });

  it("từ chối BIN sai", () => {
    expect(() => vietQrPayload({ bin: "97", account: "1" })).toThrow();
  });
});
