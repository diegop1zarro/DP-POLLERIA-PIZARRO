import express, { type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import { access } from "node:fs/promises";
import {
  appendOrderToExcel,
  confirmOrderInExcel,
  deleteOrderFromExcel,
  getExcelFilePath,
  getReportByDateFromExcel,
  isValidDateSheetName,
  updateOrderInExcel,
  type OrderPayload
} from "./services/excelService.ts";
import {
  generateAdminToken,
  isAdminAuthConfigured,
  requireAdmin,
  verifyAdminCredentials
} from "./middleware/authAdmin.ts";
const app = express();
app.set("trust proxy", 1);
const port = Number(process.env.PORT || 3001);
const frontendOrigin = process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";

app.use((request, response, next) => {
  const origin = request.get("origin");
  response.vary("Origin");
  if (origin === frontendOrigin) {
    response.setHeader("Access-Control-Allow-Origin", frontendOrigin);
  }
  response.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (request.method === "OPTIONS") {
    if (origin && origin !== frontendOrigin) {
      response.sendStatus(403);
      return;
    }
    response.sendStatus(204);
    return;
  }
  next();
});
app.use(express.json({ limit: "100kb" }));

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Demasiados intentos. Esperá unos minutos y volvé a intentar." }
});

app.post("/api/admin/login", adminLoginLimiter, (request: Request, response: Response) => {
  if (!isAdminAuthConfigured()) {
    response.status(503).json({ error: "El acceso de administrador no está configurado" });
    return;
  }

  const body: unknown = request.body;
  if (!body || typeof body !== "object") {
    response.status(400).json({ error: "Usuario y contraseña son obligatorios" });
    return;
  }

  const credentials = body as Record<string, unknown>;
  if (
    typeof credentials.username !== "string" ||
    typeof credentials.password !== "string" ||
    !verifyAdminCredentials(credentials.username, credentials.password)
  ) {
    response.status(401).json({ error: "Usuario o contraseña incorrectos" });
    return;
  }

  response.json({ token: generateAdminToken() });
});

function isOrderPayload(value: unknown): value is OrderPayload {
  if (!value || typeof value !== "object") return false;
  const order = value as Record<string, unknown>;
  if (
    typeof order.customerName !== "string" ||
    (order.deliveryType !== "envio" && order.deliveryType !== "retiro") ||
    (order.paymentMethod !== "efectivo" && order.paymentMethod !== "transferencia") ||
    !Array.isArray(order.items) ||
    order.items.length === 0 ||
    !Number.isFinite(order.total)
  ) {
    return false;
  }
  if (order.deliveryType === "envio" && (typeof order.address !== "string" || !order.address.trim())) {
    return false;
  }
  return order.items.every((item: unknown) => {
    if (!item || typeof item !== "object") return false;
    const product = item as Record<string, unknown>;
    return (
      typeof product.name === "string" &&
      product.name.trim().length > 0 &&
      Number.isInteger(product.quantity) &&
      Number(product.quantity) > 0 &&
      Number.isFinite(product.unitPrice) &&
      Number(product.unitPrice) >= 0 &&
      (product.details === undefined || typeof product.details === "string")
    );
  });
}

app.get("/api/orders/today", requireAdmin, async (request: Request, response: Response) => {
  const rawDate = typeof request.query.date === "string" ? request.query.date : undefined;
  if (rawDate && !isValidDateSheetName(rawDate)) {
    response.status(400).json({ error: "Formato de fecha inválido (usar YYYY-MM-DD)" });
    return;
  }

  try {
    const report = await getReportByDateFromExcel(rawDate);
    response.json({ ...report.summary, orders: report.orders });
  } catch (error) {
    console.error("Error leyendo resumen del Excel:", error);
    response.status(500).json({ error: "No se pudo leer el resumen de ventas" });
  }
});

app.patch("/api/orders/:orderId", requireAdmin, async (request: Request, response: Response) => {
  const orderId = typeof request.params.orderId === "string" ? request.params.orderId : "";
  const rawDate = typeof request.query.date === "string" ? request.query.date : undefined;
  if (rawDate && !isValidDateSheetName(rawDate)) {
    response.status(400).json({ error: "Formato de fecha inválido (usar YYYY-MM-DD)" });
    return;
  }

  const body = request.body && typeof request.body === "object"
    ? request.body as Record<string, unknown>
    : {};

  try {
    const updated = await updateOrderInExcel(rawDate, orderId, {
      notes: typeof body.notes === "string" ? body.notes : undefined,
      payment: typeof body.payment === "string" ? body.payment : undefined,
      delivery: typeof body.delivery === "string" ? body.delivery : undefined,
      address: typeof body.address === "string" ? body.address : undefined,
      detail: typeof body.detail === "string" ? body.detail : undefined,
      total: typeof body.total === "number" && Number.isFinite(body.total) ? body.total : undefined
    });
    if (!updated) {
      response.status(404).json({ error: "Pedido no encontrado" });
      return;
    }
    const report = await getReportByDateFromExcel(rawDate);
    response.json({ ...report.summary, orders: report.orders });
  } catch (error) {
    console.error("Error actualizando el pedido:", error);
    response.status(500).json({ error: "No se pudo actualizar el pedido" });
  }
});

app.post("/api/orders/:orderId/confirm", requireAdmin, async (request: Request, response: Response) => {
  const orderId = typeof request.params.orderId === "string" ? request.params.orderId : "";
  const rawDate = typeof request.query.date === "string" ? request.query.date : undefined;
  if (rawDate && !isValidDateSheetName(rawDate)) {
    response.status(400).json({ error: "Formato de fecha inválido (usar YYYY-MM-DD)" });
    return;
  }

  const body = request.body && typeof request.body === "object"
    ? request.body as Record<string, unknown>
    : {};
  const comment = typeof body.comment === "string" ? body.comment : undefined;

  try {
    const confirmed = await confirmOrderInExcel(rawDate, orderId, comment);
    if (!confirmed) {
      response.status(404).json({ error: "Pedido no encontrado" });
      return;
    }
    const report = await getReportByDateFromExcel(rawDate);
    response.json({ ...report.summary, orders: report.orders });
  } catch (error) {
    console.error("Error confirmando la venta:", error);
    response.status(500).json({ error: "No se pudo confirmar la venta" });
  }
});

app.delete("/api/orders/:orderId", requireAdmin, async (request: Request, response: Response) => {
  const orderId = typeof request.params.orderId === "string" ? request.params.orderId : "";
  const rawDate = typeof request.query.date === "string" ? request.query.date : undefined;
  if (rawDate && !isValidDateSheetName(rawDate)) {
    response.status(400).json({ error: "Formato de fecha inválido (usar YYYY-MM-DD)" });
    return;
  }

  try {
    const deleted = await deleteOrderFromExcel(rawDate, orderId);
    if (!deleted) {
      response.status(404).json({ error: "Pedido no encontrado" });
      return;
    }
    const report = await getReportByDateFromExcel(rawDate);
    response.json({ ...report.summary, orders: report.orders });
  } catch (error) {
    console.error("Error eliminando el pedido:", error);
    response.status(500).json({ error: "No se pudo eliminar el pedido" });
  }
});

app.post("/api/orders", async (request: Request, response: Response) => {
  if (!isOrderPayload(request.body)) {
    response.status(400).json({ error: "Los datos del pedido son inválidos" });
    return;
  }

  try {
    const result = await appendOrderToExcel(request.body);
    response.status(201).json({ ok: true, ...result });
  } catch (error) {
    console.error("Error guardando el pedido en Excel:", error);
    response.status(500).json({ error: "No se pudo registrar el pedido en Excel" });
  }
});

app.get("/api/orders/export", requireAdmin, async (_request: Request, response: Response) => {
  const filePath = getExcelFilePath();
  try {
    await access(filePath);
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      response.status(404).json({ error: "Todavía no hay ventas registradas" });
      return;
    }
    console.error("Error comprobando el archivo Excel:", error);
    response.status(500).json({ error: "No se pudo acceder al archivo de ventas" });
    return;
  }

  response.download(filePath, "ventas_pizarro.xlsx", (error) => {
    if (error) {
      console.error("Error descargando el archivo Excel:", error);
      if (!response.headersSent) {
        response.status(500).json({ error: "No se pudo descargar el archivo de ventas" });
      }
    }
  });
});

app.listen(port, () => {
  console.log(`API Pollería Pizarro corriendo en http://localhost:${port}`);
});
