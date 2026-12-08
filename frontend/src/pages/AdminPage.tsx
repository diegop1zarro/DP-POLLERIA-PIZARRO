import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

interface AdminOrderRow {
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

interface DailySummary {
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
  orders: AdminOrderRow[];
}

const tokenKey = "pizarro_admin_token";
const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3001";

function getLocalTodayDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function AdminPage() {
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem(tokenKey));
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [summary, setSummary] = useState<DailySummary | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalTodayDate());
  const [editingOrder, setEditingOrder] = useState<AdminOrderRow | null>(null);
  const [editNotes, setEditNotes] = useState("");
  const [editPayment, setEditPayment] = useState("Efectivo");
  const [editTotal, setEditTotal] = useState("");

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);

    fetch(`${apiUrl}/api/orders/today?date=${encodeURIComponent(selectedDate)}`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(async (response) => {
        if (response.status === 401) {
          sessionStorage.removeItem(tokenKey);
          if (active) {
            setToken(null);
            setSummary(null);
            setErrorMessage("Tu sesión expiró. Volvé a iniciar sesión.");
          }
          return null;
        }
        if (!response.ok) throw new Error("No se pudo cargar el resumen de ventas.");
        return (await response.json()) as DailySummary;
      })
      .then((data) => {
        if (active && data) {
          setSummary(data);
          setErrorMessage("");
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setErrorMessage(
            error instanceof Error
              ? `${error.message} Verificá que el backend esté iniciado.`
              : "No se pudo conectar con el servidor."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, refreshKey, selectedDate]);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    setLoading(true);

    try {
      const response = await fetch(`${apiUrl}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });
      const result = (await response.json()) as { token?: string; error?: string };
      if (!response.ok || !result.token) {
        setErrorMessage(result.error || "No se pudo iniciar sesión.");
        return;
      }

      sessionStorage.setItem(tokenKey, result.token);
      setToken(result.token);
      setPassword("");
    } catch (error) {
      console.error("Error iniciando sesión de administrador:", error);
      setErrorMessage("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem(tokenKey);
    setToken(null);
    setSummary(null);
    setErrorMessage("");
  };

  const openEditOrder = (order: AdminOrderRow) => {
    setEditingOrder(order);
    setEditNotes(order.notes ?? "");
    setEditPayment(order.payment || "Efectivo");
    setEditTotal(String(order.total));
  };

  const handleSaveOrderEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token || !editingOrder) return;

    const parsedTotal = Number(editTotal);
    try {
      const response = await fetch(
        `${apiUrl}/api/orders/${encodeURIComponent(editingOrder.id)}?date=${encodeURIComponent(selectedDate)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            notes: editNotes.trim(),
            payment: editPayment,
            total: Number.isFinite(parsedTotal) ? parsedTotal : editingOrder.total
          })
        }
      );
      if (!response.ok) throw new Error("No se pudo actualizar el pedido.");
      setSummary(await response.json() as DailySummary);
      setEditingOrder(null);
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "No se pudo actualizar el pedido.");
    }
  };

  const handleConfirmSale = async (orderId: string) => {
    if (!token) return;

    try {
      const response = await fetch(
        `${apiUrl}/api/orders/${encodeURIComponent(orderId)}/confirm?date=${encodeURIComponent(selectedDate)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({})
        }
      );
      if (!response.ok) throw new Error("No se pudo confirmar la venta.");
      setSummary(await response.json() as DailySummary);
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "No se pudo confirmar la venta.");
    }
  };

  const handleCancelSale = async (order: AdminOrderRow) => {
    if (!token) return;
    const reason = window.prompt("Motivo de anulación", "Venta no realizada / no confirmó por WhatsApp");
    if (reason === null) return;

    const originalAmount = order.total.toLocaleString("es-AR");
    const note = `ANULADA — Original: $${originalAmount}${reason.trim() ? ` — ${reason.trim()}` : ""}`;

    try {
      const response = await fetch(
        `${apiUrl}/api/orders/${encodeURIComponent(order.id)}?date=${encodeURIComponent(selectedDate)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ notes: note, total: 0 })
        }
      );
      if (!response.ok) throw new Error("No se pudo anular el pedido.");
      setSummary(await response.json() as DailySummary);
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "No se pudo anular el pedido.");
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!token) return;
    if (!window.confirm(`¿Seguro que querés eliminar el pedido ${orderId} del registro?`)) return;

    try {
      const response = await fetch(
        `${apiUrl}/api/orders/${encodeURIComponent(orderId)}?date=${encodeURIComponent(selectedDate)}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      if (!response.ok) throw new Error("No se pudo eliminar el pedido.");
      setSummary(await response.json() as DailySummary);
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "No se pudo eliminar el pedido.");
    }
  };

  const handleDownload = async () => {
    if (!token) return;
    setErrorMessage("");

    try {
      const response = await fetch(`${apiUrl}/api/orders/export`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.status === 401) {
        handleLogout();
        setErrorMessage("Tu sesión expiró. Volvé a iniciar sesión.");
        return;
      }
      if (!response.ok) {
        const result = (await response.json()) as { error?: string };
        throw new Error(result.error || "No se pudo descargar el Excel.");
      }

      const fileUrl = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = fileUrl;
      anchor.download = "ventas_pizarro.xlsx";
      anchor.click();
      URL.revokeObjectURL(fileUrl);
    } catch (error) {
      console.error("Error descargando el Excel:", error);
      setErrorMessage(
        error instanceof Error ? error.message : "No se pudo descargar el archivo de ventas."
      );
    }
  };

  return (
    <main className="min-h-screen bg-stone-100 p-4 text-stone-900 sm:p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm">
          <div>
            <h1 className="text-xl font-black text-amber-900">Panel Admin — Pollería Pizarro</h1>
            <p className="text-xs text-stone-500">Conteo diario y exportación a Excel</p>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/" className="text-xs font-semibold text-amber-700 hover:underline">
              ← Ir a la tienda
            </Link>
            {token && (
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border px-3 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-50"
              >
                Cerrar sesión
              </button>
            )}
          </div>
        </header>

        {!token ? (
          <form
            onSubmit={handleLogin}
            className="mx-auto max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-bold">Iniciar sesión</h2>
            {errorMessage && (
              <p role="alert" className="rounded-lg bg-red-50 p-2.5 text-xs text-red-700">
                {errorMessage}
              </p>
            )}
            <label className="block text-xs font-semibold text-stone-600">
              Usuario
              <input
                type="text"
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                required
                className="mt-1 w-full rounded-lg border p-2.5 text-sm font-normal"
              />
            </label>
            <label className="block text-xs font-semibold text-stone-600">
              Contraseña
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                className="mt-1 w-full rounded-lg border p-2.5 text-sm font-normal"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-amber-600 py-2.5 text-sm font-bold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              {loading ? "Ingresando..." : "Entrar al panel"}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <section className="rounded-2xl bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="admin-date" className="text-xs font-bold text-stone-600">
                    Fecha
                  </label>
                  <input
                    id="admin-date"
                    type="date"
                    value={selectedDate}
                    onChange={(event) => setSelectedDate(event.target.value)}
                    className="rounded-lg border px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedDate(getLocalTodayDate())}
                    className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900"
                  >
                    Hoy
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => setRefreshKey((key) => key + 1)}
                    className="rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-stone-50 disabled:opacity-50"
                  >
                    {loading ? "Actualizando..." : "Actualizar"}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDownload()}
                  className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  Descargar ventas (.xlsx)
                </button>
              </div>
            </section>

            {errorMessage && <p role="alert" className="text-sm text-red-600">{errorMessage}</p>}

            {summary && (
              <>
                <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  <SummaryCard label="Pedidos" value={summary.totalOrders} />
                  <SummaryCard label="Pollos enteros" value={summary.wholeChickens} />
                  <SummaryCard label="Medios pollos" value={summary.halfChickens} />
                  <SummaryCard label="Empanadas" value={summary.empanadasCount} />
                  <SummaryCard label="Pollo crispy" value={summary.crispyCount} />
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                    <span className="text-xs text-emerald-800">Caja total</span>
                    <p className="text-2xl font-black text-emerald-700">
                      ${summary.totalRevenue.toLocaleString("es-AR")}
                    </p>
                  </div>
                </section>

                <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl bg-white p-3 shadow-sm">
                    <span className="text-xs text-stone-500">Efectivo</span>
                    <p className="text-lg font-bold">${summary.cashRevenue.toLocaleString("es-AR")}</p>
                  </div>
                  <div className="rounded-xl bg-white p-3 shadow-sm">
                    <span className="text-xs text-stone-500">Transferencia</span>
                    <p className="text-lg font-bold">${summary.transferRevenue.toLocaleString("es-AR")}</p>
                  </div>
                  <div className="rounded-xl bg-white p-3 shadow-sm">
                    <span className="text-xs text-stone-500">Envíos</span>
                    <p className="text-lg font-bold">{summary.deliveryOrders}</p>
                  </div>
                  <div className="rounded-xl bg-white p-3 shadow-sm">
                    <span className="text-xs text-stone-500">Retiros</span>
                    <p className="text-lg font-bold">{summary.pickupOrders}</p>
                  </div>
                </section>

                <section className="rounded-2xl bg-white p-4 shadow-sm">
                  <h2 className="mb-3 text-lg font-bold">Pedidos registrados ({summary.date})</h2>
                  {summary.orders.length === 0 ? (
                    <p className="rounded-lg bg-stone-50 p-6 text-center text-sm text-stone-500">
                      No hay ventas registradas para esta fecha.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b text-xs uppercase text-stone-500">
                            <th className="py-2 pr-3">ID</th>
                            <th className="py-2 pr-3">Hora</th>
                            <th className="py-2 pr-3">Cliente</th>
                            <th className="py-2 pr-3">Entrega</th>
                            <th className="py-2 pr-3">Detalle</th>
                            <th className="py-2 pr-3">Pago</th>
                            <th className="py-2 pr-3">Notas</th>
                            <th className="py-2 text-right">Total</th>
                            <th className="py-2 pl-3 text-right">Acciones</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {summary.orders.map((order) => (
                            <tr key={order.id} className="align-top">
                              <td className="py-3 pr-3 font-mono text-xs font-bold">{order.id}</td>
                              <td className="py-3 pr-3 text-xs">{order.time}</td>
                              <td className="py-3 pr-3 font-semibold">{order.customer}</td>
                              <td className="py-3 pr-3 text-xs">
                                <span className="font-semibold">{order.delivery}</span>
                                {order.address !== "Retira en local" && (
                                  <div className="text-stone-500">{order.address}</div>
                                )}
                              </td>
                              <td className="py-3 pr-3 text-xs">{order.detail}</td>
                              <td className="py-3 pr-3 text-xs">{order.payment}</td>
                              <td className="py-3 pr-3 text-xs">
                                {(() => {
                                  const upperNotes = order.notes.toUpperCase();
                                  const isConfirmed = upperNotes.startsWith("CONFIRMADA");
                                  const isCancelled = upperNotes.startsWith("ANULADO") || upperNotes.startsWith("ANULADA");
                                  const isPending = !isConfirmed && !isCancelled;
                                  const style = isConfirmed
                                    ? "bg-emerald-100 text-emerald-800"
                                    : isCancelled
                                      ? "bg-red-100 text-red-700"
                                      : "bg-amber-100/80 text-amber-950";
                                  return (
                                    <span className={`inline-block rounded-lg px-2 py-1 font-semibold ${style}`}>
                                      {isPending ? "PENDIENTE" : order.notes}
                                    </span>
                                  );
                                })()}
                              </td>
                              <td className="py-3 text-right font-bold">
                                ${order.total.toLocaleString("es-AR")}
                              </td>
                              <td className="py-3 pl-3 text-right text-xs whitespace-nowrap">
                                {(() => {
                                  const upperNotes = order.notes.toUpperCase();
                                  const isConfirmed = upperNotes.startsWith("CONFIRMADA");
                                  const isCancelled = upperNotes.startsWith("ANULADO") || upperNotes.startsWith("ANULADA");
                                  return (
                                    <>
                                      {!isConfirmed && !isCancelled && (
                                        <button
                                          type="button"
                                          onClick={() => void handleConfirmSale(order.id)}
                                          className="mr-1.5 rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-700"
                                        >
                                          Confirmar venta
                                        </button>
                                      )}
                                      {!isCancelled && (
                                        <button
                                          type="button"
                                          onClick={() => void handleCancelSale(order)}
                                          className="mr-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 font-semibold text-red-700 hover:bg-red-100"
                                        >
                                          Anular
                                        </button>
                                      )}
                                    </>
                                  );
                                })()}
                                <button
                                  type="button"
                                  onClick={() => openEditOrder(order)}
                                  className="mr-1.5 rounded-lg border border-stone-300 px-2.5 py-1 font-semibold text-stone-700 hover:bg-stone-100"
                                >
                                  Editar / Nota
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteOrder(order.id)}
                                  className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 font-semibold text-red-700 hover:bg-red-100"
                                >
                                  Eliminar
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </>
            )}

            {editingOrder && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
                <form
                  onSubmit={(event) => void handleSaveOrderEdit(event)}
                  className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-2xl"
                >
                  <div>
                    <span className="text-xs font-bold uppercase text-stone-500">Pedido</span>
                    <h2 className="text-lg font-bold">Editar {editingOrder.id}</h2>
                  </div>

                  <label className="block text-xs font-semibold text-stone-600">
                    Nota / Estado
                    <textarea
                      value={editNotes}
                      onChange={(event) => setEditNotes(event.target.value)}
                      rows={3}
                      placeholder="DEVUELTO - reembolsado, cambio de entrega, aclaración..."
                      className="mt-1 w-full resize-y rounded-lg border p-2.5 text-sm font-normal"
                    />
                  </label>

                  <label className="block text-xs font-semibold text-stone-600">
                    Forma de pago
                    <select
                      value={editPayment}
                      onChange={(event) => setEditPayment(event.target.value)}
                      className="mt-1 w-full rounded-lg border p-2.5 text-sm font-normal"
                    >
                      <option>Efectivo</option>
                      <option>Transferencia</option>
                    </select>
                  </label>

                  <label className="block text-xs font-semibold text-stone-600">
                    Total
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={editTotal}
                      onChange={(event) => setEditTotal(event.target.value)}
                      className="mt-1 w-full rounded-lg border p-2.5 text-sm font-normal"
                    />
                  </label>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditingOrder(null)}
                      className="rounded-lg border px-3 py-2 text-sm font-semibold text-stone-600"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-bold text-white"
                    >
                      Guardar cambios
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border p-3">
      <span className="text-xs text-stone-500">{label}</span>
      <p className="text-2xl font-black">{value}</p>
    </div>
  );
}
