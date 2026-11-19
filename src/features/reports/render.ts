import "server-only";
import ExcelJS from "exceljs";
import { type Column, type Row, totalsRow } from "./definitions";

const VN_OFFSET = 7 * 3600 * 1000;

function excelValue(c: Column, v: Row[string]): ExcelJS.CellValue {
  if (v == null || v === "") return null;
  if (c.type === "date") {
    const s = String(v);
    // Ngày thuần → nửa đêm UTC; timestamp → quy về ngày giờ Việt Nam
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00Z`) : new Date(new Date(s).getTime() + VN_OFFSET);
  }
  if (c.type === "datetime") return new Date(new Date(String(v)).getTime() + VN_OFFSET);
  if (c.type && c.type !== "text") return Number(v);
  return String(v);
}

const NUM_FMT: Partial<Record<NonNullable<Column["type"]>, string>> = {
  money: "#,##0", qty: "#,##0.##", int: "#,##0", percent: "0.0%", date: "dd/mm/yyyy", datetime: "dd/mm/yyyy hh:mm",
};

export async function buildWorkbook(opts: { title: string; subtitle: string; columns: Column[]; rows: Row[] }): Promise<Buffer> {
  const { title, subtitle, columns, rows } = opts;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Đức Quang Elevator ERP";
  wb.created = new Date();
  const ws = wb.addWorksheet(title.slice(0, 31), { views: [{ state: "frozen", ySplit: 4 }], pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 } });

  ws.mergeCells(1, 1, 1, columns.length);
  ws.getCell(1, 1).value = `ĐỨC QUANG ELEVATOR · ${title.toUpperCase()}`;
  ws.getCell(1, 1).font = { bold: true, size: 14 };
  ws.mergeCells(2, 1, 2, columns.length);
  ws.getCell(2, 1).value = subtitle;
  ws.getCell(2, 1).font = { italic: true, color: { argb: "FF6B7280" } };

  const header = ws.getRow(4);
  columns.forEach((c, i) => {
    const cell = header.getCell(i + 1);
    cell.value = c.label;
    cell.font = { bold: true, color: { argb: "FF202124" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD6B34A" } };
    cell.alignment = { vertical: "middle", wrapText: true };
    cell.border = { bottom: { style: "thin" } };
    ws.getColumn(i + 1).width = c.width ?? (c.type === "datetime" ? 17 : c.type === "date" ? 12 : c.type === "money" ? 16 : 12);
    if (c.type && NUM_FMT[c.type]) ws.getColumn(i + 1).numFmt = NUM_FMT[c.type]!;
  });
  header.height = 22;

  for (const r of rows) ws.addRow(columns.map((c) => excelValue(c, r[c.key])));
  const t = totalsRow(columns, rows);
  if (t) {
    const row = ws.addRow(columns.map((c) => excelValue(c, t[c.key])));
    row.font = { bold: true };
    row.eachCell((cell) => { cell.border = { top: { style: "thin" } }; });
  }
  if (rows.length) ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: columns.length } };
  return Buffer.from(await wb.xlsx.writeBuffer());
}
