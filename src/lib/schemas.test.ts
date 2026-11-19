import { describe, expect, it } from "vitest";
import { z } from "zod";
import { dbError, formObject, parseForm } from "./actions";
import { money, nonNegQty, nullify, opt, optDateTime, optMoney, optNonNegQty, posQty, req } from "./schemas";
import { toVnInput, vnDayEnd } from "./utils";

const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.append(k, v);
  return f;
};

describe("đọc form", () => {
  it("chuỗi rỗng thành undefined, bỏ trường nội bộ của Next", () => {
    expect(formObject(fd({ a: " x ", b: "", $ACTION_ID_1: "z" }))).toEqual({ a: "x", b: undefined });
  });

  it("số tiền nhập có dấu chấm/phẩy/khoảng trắng", () => {
    expect(money().parse("1.500.000.000")).toBe(1_500_000_000);
    expect(money().parse("2,000 000")).toBe(2_000_000);
    expect(optMoney.parse(undefined)).toBeUndefined();
    expect(() => money().parse(undefined)).toThrow();
    expect(() => money().parse("-5")).toThrow();
    expect(() => money().parse(".")).toThrow();
    expect(() => optMoney.parse(".")).toThrow();
  });

  it("số lượng hỗ trợ dấu phẩy và kiểm tra giới hạn", () => {
    expect(posQty().parse("1,5")).toBe(1.5);
    expect(() => posQty().parse("0")).toThrow();
    expect(nonNegQty().parse("0")).toBe(0);
    expect(() => nonNegQty().parse("-1")).toThrow();
    expect(optNonNegQty.parse(undefined)).toBeUndefined();
    expect(optNonNegQty.parse("2,5")).toBe(2.5);
  });

  it("ô datetime-local được hiểu là giờ Việt Nam", () => {
    expect(optDateTime.parse("2026-11-17T09:00")).toBe("2026-11-17T02:00:00.000Z");
    expect(optDateTime.parse(undefined)).toBeUndefined();
    expect(optDateTime.safeParse("not-a-date").success).toBe(false);
    expect(optDateTime.safeParse("2026-02-31T25:61").success).toBe(false);
    expect(toVnInput("2026-11-17T02:00:00.000Z")).toBe("2026-11-17T09:00");
  });

  it("cuối ngày theo giờ Việt Nam", () => {
    expect(vnDayEnd("2026-11-17").toISOString()).toBe("2026-11-17T16:59:59.999Z");
  });

  it("parseForm trả lỗi theo từng trường", () => {
    const schema = z.object({ name: req("Nhập tên"), phone: req("Nhập SĐT"), note: opt });
    const r = parseForm(schema, fd({ name: "", phone: "0912" }));
    expect(r.state?.fieldErrors).toEqual({ name: "Nhập tên" });
    expect(parseForm(schema, fd({ name: "A", phone: "1" })).data).toEqual({ name: "A", phone: "1", note: undefined });
  });

  it("nullify ghi null cho trường bị xóa trắng khi cập nhật", () => {
    const schema = z.object({ a: opt, b: opt });
    expect(nullify({ a: "x" }, schema.shape)).toEqual({ a: "x", b: null });
  });
});

describe("lỗi database thành tiếng Việt", () => {
  const err = (code: string, message: string) => ({ code, message, details: "", hint: "", name: "PostgrestError" }) as never;
  it("trùng số điện thoại", () => {
    expect(dbError(err("23505", 'duplicate key value violates unique constraint "customers_phone_unique"')).fieldErrors?.phone).toBeTruthy();
  });
  it("vi phạm RLS", () => {
    expect(dbError(err("42501", "new row violates row-level security policy")).error).toBe("Bạn không có quyền thực hiện thao tác này");
  });
  it("giữ nguyên thông báo nghiệp vụ từ trigger", () => {
    expect(dbError(err("P0001", "Cần nhập ngày ký trước khi kích hoạt hợp đồng")).error).toBe("Cần nhập ngày ký trước khi kích hoạt hợp đồng");
  });
});
