import ExcelJS from "exceljs";
import { access, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export interface OrderItemPayload {
  name: string;
  quantity: number;
  unitPrice: number;
  details?: string;
}

export interface OrderPayload {
  customerName: string;
  deliveryType: "envio" | "retiro";
  address?: string;
  paymentMethod: "efectivo" | "transferencia";
  cashAmount?: string | number;
  items: OrderItemPayload[];
  total: number;
}

export interface AdminOrderRow {
  id: string;
  time: string;
  customer: string;
  delivery: string;
  address: string;
  detail: string;
  payment: string;
  total: number;
  notes: string;
}

export interface OrderUpdatePayload {
  notes?: string;
  payment?: string;
  delivery?: string;
  address?: string;
  detail?: string;
  total?: number;
}

export interface DailySummary {
  date: string;
  totalOrders: number;
  totalRevenue: number;
  cashRevenue: number;
  transferRevenue: number;
  deliveryOrders: number;
  pickupOrders: number;
  wholeChickens: number;
  halfChickens: number;
  empanadasCount: number;
  crispyCount: number;
}

export interface DailyReportResponse {
  summary: DailySummary;
  orders: AdminOrderRow[];
}

const dataDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "../../data");
const workbookPath = resolve(dataDirectory, "ventas_pizarro.xlsx");
const headers = [
  "ID Pedido",
  "Hora",
  "Cliente",
  "Entrega",
  "Dirección",
  "Detalle del Pedido",
  "Pago",
  "Total ($)",
  "Notas / Estado"
];

let writeQueue: Promise<void> = Promise.resolve();

export function getTodaySheetName(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidDateSheetName(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

async function openWorkbook(): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  try {
    await access(workbookPath);
    await workbook.xlsx.readFile(workbookPath);
  } catch (error) {
    if (
      !(error instanceof Error) ||
      !("code" in error) ||
      error.code !== "ENOENT"
    ) {
      throw error;
    }
  }
  return workbook;
}

function getOrCreateSheet(workbook: ExcelJS.Workbook, sheetName: string): ExcelJS.Worksheet {
  const sheet = workbook.getWorksheet(sheetName) ?? workbook.addWorksheet(sheetName);
  if (sheet.rowCount === 0) {
    sheet.columns = [
      { header: headers[0], key: "id", width: 14 },
      { header: headers[1], key: "time", width: 10 },
      { header: headers[2], key: "customer", width: 22 },
      { header: headers[3], key: "delivery", width: 16 },
      { header: headers[4], key: "address", width: 32 },
      { header: headers[5], key: "detail", width: 48 },
      { header: headers[6], key: "payment", width: 18 },
      { header: headers[7], key: "total", width: 14 },
      { header: headers[8], key: "notes", width: 28 }
    ];
    sheet.getRow(1).font = { bold: true };
  } else {
    sheet.getCell("I1").value = headers[8];
    sheet.getColumn(9).width = 28;
  }
  return sheet;
}

async function appendOrder(order: OrderPayload): Promise<{ orderId: string; sheet: string }> {
  await mkdir(dataDirectory, { recursive: true });
  const workbook = await openWorkbook();
  const sheetName = getTodaySheetName();
  const sheet = getOrCreateSheet(workbook, sheetName);

  if (sheet.lastRow?.getCell(1).value === "TOTAL DEL DÍA") {
    sheet.spliceRows(sheet.lastRow.number, 1);
  }

  const orderCount = Math.max(0, sheet.rowCount - 1);
  const orderId = `PZ-${String(orderCount + 1).padStart(3, "0")}`;
  const time = new Intl.DateTimeFormat("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(new Date());
  const details = order.items
    .map((item) => `${item.quantity}x ${item.name}${item.details ? ` (${item.details})` : ""}`)
    .join(" | ");
  const total = order.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);

  sheet.addRow([
    orderId,
    time,
    order.customerName.trim() || "Cliente Web",
    order.deliveryType === "envio" ? "Envío" : "Retiro en local",
    order.deliveryType === "envio" ? order.address?.trim() || "-" : "Retira en local",
    details,
    order.paymentMethod === "transferencia" ? "Transferencia" : "Efectivo",
    total,
    "PENDIENTE"
  ]);

  const lastOrderRow = sheet.rowCount;
  let dailyTotal = 0;
  for (let rowNumber = 2; rowNumber <= lastOrderRow; rowNumber += 1) {
    const rowTotal = sheet.getRow(rowNumber).getCell(8).value;
    if (typeof rowTotal === "number") dailyTotal += rowTotal;
  }
  const totalRow = sheet.addRow(["TOTAL DEL DÍA", "", `${orderCount + 1} pedidos`, "", "", "", "", "", ""]);
  totalRow.getCell(8).value = {
    formula: `SUM(H2:H${lastOrderRow})`,
    result: dailyTotal
  };
  totalRow.font = { bold: true };
  totalRow.getCell(8).numFmt = '"$"#,##0.00';

  await workbook.xlsx.writeFile(workbookPath);
  return { orderId, sheet: sheetName };
}

export function appendOrderToExcel(order: OrderPayload): Promise<{ orderId: string; sheet: string }> {
  const operation = writeQueue.then(() => appendOrder(order));
  writeQueue = operation.then(
    () => undefined,
    () => undefined
  );
  return operation;
}

function extractNumericRowTotal(cellValue: unknown): number {
  if (typeof cellValue === "number") return Number.isFinite(cellValue) ? cellValue : 0;
  if (cellValue && typeof cellValue === "object" && "result" in cellValue) {
    const result = Number((cellValue as { result?: unknown }).result);
    return Number.isFinite(result) ? result : 0;
  }
  const parsed = Number(cellValue ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function getReportByDateFromExcel(dateInput?: string): Promise<DailyReportResponse> {
  const sheetName = dateInput && isValidDateSheetName(dateInput)
    ? dateInput
    : getTodaySheetName();
  const summary: DailySummary = {
    date: sheetName,
    totalOrders: 0,
    totalRevenue: 0,
    cashRevenue: 0,
    transferRevenue: 0,
    deliveryOrders: 0,
    pickupOrders: 0,
    wholeChickens: 0,
    halfChickens: 0,
    empanadasCount: 0,
    crispyCount: 0
  };
  const orders: AdminOrderRow[] = [];

  const workbook = await openWorkbook();
  const sheet = workbook.getWorksheet(sheetName);
  if (!sheet) return { summary, orders };

  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const id = String(row.getCell(1).value ?? "").trim();
    if (!id || id === "TOTAL DEL DÍA") return;

    const time = String(row.getCell(2).value ?? "");
    const customer = String(row.getCell(3).value ?? "");
    const delivery = String(row.getCell(4).value ?? "");
    const address = String(row.getCell(5).value ?? "");
    const detail = String(row.getCell(6).value ?? "");
    const payment = String(row.getCell(7).value ?? "");
    const rowTotal = extractNumericRowTotal(row.getCell(8).value);
    const rawNotes = String(row.getCell(9).value ?? "").trim();
    const notes = rawNotes || "PENDIENTE";
    const upperNotes = notes.toUpperCase();
    const isCancelled = upperNotes.startsWith("ANULADO") || upperNotes.startsWith("ANULADA");
    const isConfirmed = upperNotes.startsWith("CONFIRMADA");

    orders.push({ id, time, customer, delivery, address, detail, payment, total: rowTotal, notes });

    if (isCancelled || !isConfirmed) return;

    summary.totalOrders += 1;
    summary.totalRevenue += rowTotal;
    if (payment.toLowerCase().includes("transferencia")) summary.transferRevenue += rowTotal;
    else summary.cashRevenue += rowTotal;
    if (delivery.toLowerCase().includes("envío") || delivery.toLowerCase().includes("envio")) {
      summary.deliveryOrders += 1;
    } else {
      summary.pickupOrders += 1;
    }

    const lowerDetail = detail.toLowerCase();
    const products = lowerDetail.split(/\s+\|\s+/);
    for (const product of products) {
      const quantityMatch = product.match(/^(\d+)x\s+/);
      const quantity = quantityMatch ? Number(quantityMatch[1]) : 1;
      if (!Number.isFinite(quantity) || quantity <= 0) continue;

      const name = product.replace(/^\d+x\s+/, "");
      if (name.includes("pollo asado completo") || name.includes("pollo completo")) {
        summary.wholeChickens += quantity;
      } else if (name.includes("medio pollo asado") || name.includes("1/2 pollo")) {
        summary.halfChickens += quantity;
      }
      if (name.includes("pollo crispy")) summary.crispyCount += quantity;

      const packMatch = name.match(/pack de (\d+) empanadas/);
      const comboMatch = name.match(/\+\s*(6|12)\s*empanadas/);
      const empanadaPack = name.includes("docena de empanadas surtidas")
        ? 12
        : name.includes("media docena de empanadas")
          ? 6
          : packMatch
            ? Number(packMatch[1])
            : comboMatch
              ? Number(comboMatch[1])
              : 0;
      summary.empanadasCount += empanadaPack * quantity;
    }

  });

  return { summary, orders };
}

function recalculateDailyTotalRow(sheet: ExcelJS.Worksheet): void {
  const lastRow = sheet.lastRow;
  if (lastRow && String(lastRow.getCell(1).value ?? "") === "TOTAL DEL DÍA") {
    sheet.spliceRows(lastRow.number, 1);
  }

  let confirmedRowsCount = 0;
  let dailyTotal = 0;
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const id = String(row.getCell(1).value ?? "").trim();
    if (!id || id === "TOTAL DEL DÍA") return;
    const notes = String(row.getCell(9).value ?? "").toUpperCase();
    if (!notes.startsWith("CONFIRMADA") || notes.startsWith("ANULADA") || notes.startsWith("ANULADO")) return;
    confirmedRowsCount += 1;
    dailyTotal += extractNumericRowTotal(row.getCell(8).value);
  });

  const lastDataRow = sheet.rowCount;
  const totalRow = sheet.addRow(["TOTAL DEL DÍA", "", `${confirmedRowsCount} pedidos confirmados`, "", "", "", "", "", ""]);
  totalRow.getCell(8).value = {
    formula: `SUMIF(I2:I${lastDataRow},"CONFIRMADA*",H2:H${lastDataRow})`,
    result: dailyTotal
  };
  totalRow.font = { bold: true };
  totalRow.getCell(8).numFmt = '"$"#,##0.00';
}

async function updateOrder(dateInput: string | undefined, orderId: string, updates: OrderUpdatePayload): Promise<boolean> {
  if (!(await access(workbookPath).then(() => true, () => false))) return false;

  const sheetName = dateInput && isValidDateSheetName(dateInput) ? dateInput : getTodaySheetName();
  const workbook = await openWorkbook();
  const sheet = workbook.getWorksheet(sheetName);
  if (!sheet) return false;

  let targetRowNumber: number | null = null;
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    if (String(row.getCell(1).value ?? "").trim() === orderId) targetRowNumber = rowNumber;
  });
  if (targetRowNumber === null) return false;

  const row = sheet.getRow(targetRowNumber);
  if (typeof updates.delivery === "string") row.getCell(4).value = updates.delivery;
  if (typeof updates.address === "string") row.getCell(5).value = updates.address;
  if (typeof updates.detail === "string") row.getCell(6).value = updates.detail;
  if (typeof updates.payment === "string") row.getCell(7).value = updates.payment;
  if (typeof updates.total === "number" && Number.isFinite(updates.total)) row.getCell(8).value = updates.total;
  if (typeof updates.notes === "string") row.getCell(9).value = updates.notes;

  recalculateDailyTotalRow(sheet);
  await workbook.xlsx.writeFile(workbookPath);
  return true;
}

export function updateOrderInExcel(dateInput: string | undefined, orderId: string, updates: OrderUpdatePayload): Promise<boolean> {
  const operation = writeQueue.then(() => updateOrder(dateInput, orderId, updates));
  writeQueue = operation.then(() => undefined, () => undefined);
  return operation;
}

async function deleteOrder(dateInput: string | undefined, orderId: string): Promise<boolean> {
  if (!(await access(workbookPath).then(() => true, () => false))) return false;

  const sheetName = dateInput && isValidDateSheetName(dateInput) ? dateInput : getTodaySheetName();
  const workbook = await openWorkbook();
  const sheet = workbook.getWorksheet(sheetName);
  if (!sheet) return false;

  let targetRowNumber: number | null = null;
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    if (String(row.getCell(1).value ?? "").trim() === orderId) targetRowNumber = rowNumber;
  });
  if (targetRowNumber === null) return false;

  sheet.spliceRows(targetRowNumber, 1);
  recalculateDailyTotalRow(sheet);
  await workbook.xlsx.writeFile(workbookPath);
  return true;
}

async function confirmOrder(dateInput: string | undefined, orderId: string, comment?: string): Promise<boolean> {
  if (!(await access(workbookPath).then(() => true, () => false))) return false;

  const sheetName = dateInput && isValidDateSheetName(dateInput) ? dateInput : getTodaySheetName();
  const workbook = await openWorkbook();
  const sheet = workbook.getWorksheet(sheetName);
  if (!sheet) return false;

  let targetRowNumber: number | null = null;
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    if (String(row.getCell(1).value ?? "").trim() === orderId) targetRowNumber = rowNumber;
  });
  if (targetRowNumber === null) return false;

  const nowTime = new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });
  const extra = comment?.trim() ? ` — ${comment.trim()}` : "";
  const row = sheet.getRow(targetRowNumber);
  row.getCell(9).value = `CONFIRMADA (${nowTime})${extra}`;

  recalculateDailyTotalRow(sheet);
  await workbook.xlsx.writeFile(workbookPath);
  return true;
}

export function confirmOrderInExcel(dateInput: string | undefined, orderId: string, comment?: string): Promise<boolean> {
  const operation = writeQueue.then(() => confirmOrder(dateInput, orderId, comment));
  writeQueue = operation.then(() => undefined, () => undefined);
  return operation;
}

export function deleteOrderFromExcel(dateInput: string | undefined, orderId: string): Promise<boolean> {
  const operation = writeQueue.then(() => deleteOrder(dateInput, orderId));
  writeQueue = operation.then(() => undefined, () => undefined);
  return operation;
}

export async function getTodaySummaryFromExcel(): Promise<DailySummary> {
  const report = await getReportByDateFromExcel();
  return report.summary;
}

export function getExcelFilePath(): string {
  return workbookPath;
}
