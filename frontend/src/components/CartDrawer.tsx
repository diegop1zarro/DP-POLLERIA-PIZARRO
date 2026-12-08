import { useState, type FormEvent } from "react";
import { useDispatch, useSelector } from "react-redux";
import type { RootState, AppDispatch } from "../store/store.ts";
import {
  clearCart,
  removeItem,
  setDrawerOpen,
  updateCheckout
} from "../store/cartSlice.ts";

const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3001";
const formatPrice = (amount: number) =>
  amount.toLocaleString("es-AR", { maximumFractionDigits: 0 });

export function CartDrawer() {
  const dispatch = useDispatch<AppDispatch>();
  const { items, checkout, isDrawerOpen } = useSelector((state: RootState) => state.cart);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  if (!isDrawerOpen) return null;

  const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

  const handleConfirmOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    if (items.length === 0) return;
    if (checkout.deliveryType === "envio" && !checkout.address.trim()) {
      setErrorMessage("Ingresá la dirección de envío para continuar.");
      return;
    }

    const phone = checkout.whatsappPhone.replace(/\D/g, "");
    if (!phone) {
      setErrorMessage("Configurá el número de WhatsApp de la pollería antes de continuar.");
      return;
    }

    const whatsappWindow = window.open("about:blank", "_blank");
    if (!whatsappWindow) {
      setErrorMessage("Permití las ventanas emergentes para abrir WhatsApp y volver a intentar.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${apiUrl}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: checkout.customerName,
          deliveryType: checkout.deliveryType,
          address: checkout.address,
          paymentMethod: checkout.paymentMethod,
          cashAmount: checkout.cashAmount,
          items,
          total
        })
      });
      const result = (await response.json()) as { orderId?: string; error?: string };
      if (!response.ok || !result.orderId) {
        throw new Error(result.error || "No se pudo registrar el pedido.");
      }

      const lines = [
        `*NUEVO PEDIDO - POLLERÍA PIZARRO* (${result.orderId})`,
        checkout.customerName.trim() ? `*Cliente:* ${checkout.customerName.trim()}` : "",
        "--------------------------------",
        ...items.map(
          (item) =>
            `• *${item.quantity}x ${item.name}* ($${formatPrice(item.unitPrice * item.quantity)})${
              item.details ? `\n   _${item.details}_` : ""
            }`
        ),
        "--------------------------------",
        `*TOTAL:* $${formatPrice(total)}`,
        `*Entrega:* ${
          checkout.deliveryType === "envio"
            ? `Envío a domicilio -> ${checkout.address.trim()}`
            : "Retiro en el local"
        }`,
        `*Forma de pago:* ${
          checkout.paymentMethod === "transferencia"
            ? "Transferencia bancaria"
            : `Efectivo${checkout.cashAmount ? ` (abona con $${checkout.cashAmount})` : ""}`
        }`
      ].filter(Boolean);

      whatsappWindow.location.href = `https://wa.me/${phone}?text=${encodeURIComponent(
        lines.join("\n")
      )}`;
      dispatch(clearCart());
    } catch (error) {
      whatsappWindow.close();
      const message =
        error instanceof Error ? error.message : "Ocurrió un error inesperado al registrar el pedido.";
      setErrorMessage(`${message} Revisá que el backend esté iniciado y volvé a intentar.`);
      console.error("No se pudo confirmar el pedido:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <aside className="fixed inset-0 z-50 flex justify-end bg-black/70" aria-label="Carrito de compras">
      <button
        type="button"
        aria-label="Cerrar carrito"
        className="absolute inset-0 cursor-default"
        onClick={() => dispatch(setDrawerOpen(false))}
      />
      <form
        onSubmit={handleConfirmOrder}
        className="relative flex h-full w-full max-w-md flex-col border-l border-amber-500/30 bg-[#141414] p-5 text-stone-100 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-stone-800 pb-3">
          <h2 className="rounded-lg bg-[#f59e0b] px-3.5 py-1.5 text-xl font-black text-black">Tu pedido</h2>
          <button
            type="button"
            onClick={() => dispatch(setDrawerOpen(false))}
            className="rounded-lg border border-stone-700 px-3 py-1.5 text-sm font-bold text-stone-300 hover:bg-stone-800"
          >
            Cerrar ✕
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto py-4">
          {items.length === 0 ? (
            <p className="py-8 text-center text-stone-400">Tu carrito está vacío.</p>
          ) : (
            items.map((item) => (
              <div key={item.uid} className="flex items-start justify-between rounded-xl border border-stone-700 bg-black p-3">
                <div>
                  <p className="font-semibold text-white">{item.quantity}x {item.name}</p>
                  {item.details && <p className="text-xs text-stone-300">{item.details}</p>}
                  <p className="mt-1 text-sm font-bold text-amber-400">
                    ${formatPrice(item.unitPrice * item.quantity)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => dispatch(removeItem(item.uid))}
                  className="rounded-lg border border-red-500/30 px-2 py-1 text-xs font-bold text-red-400 hover:bg-red-500/10"
                >
                  Quitar
                </button>
              </div>
            ))
          )}

          <div className="space-y-3 border-t border-stone-800 pt-4">
            <label className="block text-sm font-medium">
              Tu nombre
              <input
                type="text"
                autoComplete="name"
                value={checkout.customerName}
                onChange={(event) => dispatch(updateCheckout({ customerName: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-stone-700 bg-black p-2.5 text-base font-normal text-white"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => dispatch(updateCheckout({ deliveryType: "envio" }))}
                className={`rounded-lg border p-2 text-sm font-semibold ${
                  checkout.deliveryType === "envio" ? "border-amber-400 bg-[#f59e0b] text-black" : "border-stone-700 bg-black text-stone-300"
                }`}
              >
                Envío
              </button>
              <button
                type="button"
                onClick={() => dispatch(updateCheckout({ deliveryType: "retiro" }))}
                className={`rounded-lg border p-2 text-sm font-semibold ${
                  checkout.deliveryType === "retiro" ? "border-amber-400 bg-[#f59e0b] text-black" : "border-stone-700 bg-black text-stone-300"
                }`}
              >
                Retiro en local
              </button>
            </div>

            {checkout.deliveryType === "envio" && (
              <label className="block text-sm font-medium">
                Dirección de envío *
                <input
                  type="text"
                  autoComplete="street-address"
                  required
                  value={checkout.address}
                  onChange={(event) => dispatch(updateCheckout({ address: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-stone-700 bg-black p-2.5 text-base font-normal text-white"
                />
              </label>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => dispatch(updateCheckout({ paymentMethod: "transferencia" }))}
                className={`rounded-lg border p-2 text-sm font-semibold ${
                  checkout.paymentMethod === "transferencia"
                    ? "border-amber-400 bg-[#f59e0b] text-black"
                    : "border-stone-700 bg-black text-stone-300"
                }`}
              >
                Transferencia
              </button>
              <button
                type="button"
                onClick={() => dispatch(updateCheckout({ paymentMethod: "efectivo" }))}
                className={`rounded-lg border p-2 text-sm font-semibold ${
                  checkout.paymentMethod === "efectivo"
                    ? "border-amber-400 bg-[#f59e0b] text-black"
                    : "border-stone-700 bg-black text-stone-300"
                }`}
              >
                Efectivo
              </button>
            </div>

            {checkout.paymentMethod === "efectivo" && (
              <label className="block text-sm font-medium">
                ¿Con cuánto abonás? (opcional)
                <input
                  type="number"
                  min="0"
                  value={checkout.cashAmount}
                  onChange={(event) => dispatch(updateCheckout({ cashAmount: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-stone-700 bg-black p-2.5 text-base font-normal text-white"
                />
              </label>
            )}
          </div>
        </div>

        <div className="border-t border-stone-800 pt-3">
          {errorMessage && (
            <p role="alert" className="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
              {errorMessage}
            </p>
          )}
          <div className="mb-3 flex justify-between text-lg font-bold">
            <span>Total</span>
            <span>${formatPrice(total)}</span>
          </div>
          <button
            type="submit"
            disabled={loading || items.length === 0}
            className="w-full rounded-xl bg-[#f59e0b] py-3.5 text-base font-black text-black hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Registrando pedido..." : "Confirmar y enviar por WhatsApp"}
          </button>
        </div>
      </form>
    </aside>
  );
}
