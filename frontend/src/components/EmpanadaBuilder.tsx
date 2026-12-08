import { useState } from "react";
import { useDispatch } from "react-redux";
import { EMPANADA_FLAVORS_META, EMPANADA_PRICES, type EmpanadaFlavor } from "../data/menu.ts";
import { addCustomEmpanadas, calculateEmpanadasPrice } from "../store/cartSlice.ts";
import type { AppDispatch } from "../store/store.ts";

const createEmptyCounts = (): Record<EmpanadaFlavor, number> => ({
  Árabes: 0,
  Saladas: 0,
  Dulces: 0,
  Capresse: 0,
  Roquefort: 0,
  "Jamón y Queso": 0
});

function FlavorThumb({ src, name }: { src: string; name: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/15 text-xs font-black text-amber-400">
        {name.replace(/^Empanadas\s+(de\s+)?/i, "").slice(0, 3).toUpperCase()}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      onError={() => setFailed(true)}
      className="h-14 w-14 shrink-0 rounded-xl border border-amber-500/30 bg-white object-cover"
    />
  );
}

export function EmpanadaBuilder() {
  const dispatch = useDispatch<AppDispatch>();
  const [counts, setCounts] = useState(createEmptyCounts);
  const totalUnits = Object.values(counts).reduce((sum, quantity) => sum + quantity, 0);
  const calculatedPrice = calculateEmpanadasPrice(totalUnits);

  const updateFlavor = (flavor: EmpanadaFlavor, delta: number) => {
    setCounts((current) => ({ ...current, [flavor]: Math.max(0, current[flavor] + delta) }));
  };

  const fillHalfDozen = () => {
    setCounts(Object.fromEntries(EMPANADA_FLAVORS_META.map((item) => [item.name, 1])) as Record<EmpanadaFlavor, number>);
  };

  const fillDozen = () => {
    setCounts(Object.fromEntries(EMPANADA_FLAVORS_META.map((item) => [item.name, 2])) as Record<EmpanadaFlavor, number>);
  };

  const handleClear = () => setCounts(createEmptyCounts());

  const handleAdd = () => {
    if (totalUnits === 0) return;
    dispatch(addCustomEmpanadas(counts));
    setCounts(createEmptyCounts());
  };

  return (
    <section className="rounded-3xl border border-amber-500/30 bg-[#141414] p-5 shadow-2xl sm:p-8" aria-labelledby="empanadas-title">
      <div className="flex flex-col justify-between gap-5 border-b border-stone-800 pb-6 lg:flex-row lg:items-end">
        <div>
          <span className="inline-block rounded-lg bg-[#f59e0b] px-3.5 py-1 text-xs font-black uppercase tracking-wider text-black">
            A tu gusto · Surtidas o por variedad
          </span>
          <h2 id="empanadas-title" className="mt-3 text-2xl font-black tracking-tight text-white sm:text-3xl">
            Armá tus empanadas
          </h2>
          <p className="mt-2 text-base text-stone-300">
            Unidad <strong className="font-extrabold text-amber-400">${EMPANADA_PRICES.unit.toLocaleString("es-AR")}</strong>
            {" · 1/2 docena "}<strong className="font-extrabold text-amber-400">${EMPANADA_PRICES.halfDozen.toLocaleString("es-AR")}</strong>
            {" · Docena "}<strong className="font-extrabold text-amber-400">${EMPANADA_PRICES.dozen.toLocaleString("es-AR")}</strong>
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
          <button type="button" onClick={fillHalfDozen} className="rounded-xl border border-amber-500/50 bg-amber-500/10 px-4 py-2.5 text-sm font-bold text-amber-300 transition hover:bg-amber-500 hover:text-black">
            Surtir 1/2 docena (6)
          </button>
          <button type="button" onClick={fillDozen} className="rounded-xl border border-amber-500/50 bg-amber-500/10 px-4 py-2.5 text-sm font-bold text-amber-300 transition hover:bg-amber-500 hover:text-black">
            Surtir docena (12)
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {EMPANADA_FLAVORS_META.map(({ name: flavor, image }) => {
          const quantity = counts[flavor];
          const active = quantity > 0;
          return (
            <div key={flavor} className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 transition-all ${active ? "border-amber-400 bg-[#1f1a10] ring-2 ring-amber-400/25" : "border-stone-800 bg-[#1b1b1b] hover:border-amber-500/50"}`}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <FlavorThumb src={image} name={flavor} />
                  <div className="min-w-0">
                    <span className="block truncate text-base font-extrabold text-white sm:text-lg">{flavor}</span>
                    {active && (
                      <span className="text-xs font-bold text-amber-400">
                        {quantity} {quantity === 1 ? "unidad" : "unidades"}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-stone-700 bg-black p-1">
                  <button type="button" onClick={() => updateFlavor(flavor, -1)} disabled={quantity === 0} aria-label={`Restar una ${flavor}`} className="flex h-9 w-9 items-center justify-center rounded-full text-lg font-black text-stone-200 transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-30">−</button>
                  <span className="w-7 text-center text-base font-black tabular-nums text-white">{quantity}</span>
                  <button type="button" onClick={() => updateFlavor(flavor, 1)} aria-label={`Sumar una ${flavor}`} className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f59e0b] text-lg font-black text-black transition hover:bg-amber-400">+</button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button type="button" onClick={() => updateFlavor(flavor, 6)} className="rounded-xl border border-amber-500/40 bg-black/60 px-3 py-2 text-sm font-bold text-amber-300 transition hover:border-amber-400 hover:bg-amber-500/20">+6 · 1/2 doc.</button>
                <button type="button" onClick={() => updateFlavor(flavor, 12)} className="rounded-xl border border-amber-500/40 bg-black/60 px-3 py-2 text-sm font-bold text-amber-300 transition hover:border-amber-400 hover:bg-amber-500/20">+12 · Docena</button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex flex-col justify-between gap-4 rounded-2xl border border-amber-500/30 bg-black p-4 sm:flex-row sm:items-center sm:px-6">
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
          <span className="text-base font-medium text-stone-300">Seleccionadas: <strong className="text-xl font-black tabular-nums text-white">{totalUnits}</strong></span>
          <span className="text-base font-medium text-stone-300">Subtotal: <strong className="text-2xl font-black tabular-nums text-[#f59e0b]">${calculatedPrice.toLocaleString("es-AR")}</strong></span>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" disabled={totalUnits === 0} onClick={handleClear} className="rounded-xl border border-stone-700 bg-[#1c1c1c] px-4 py-3 text-sm font-semibold text-stone-300 transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-40">Limpiar</button>
          <button type="button" disabled={totalUnits === 0} onClick={handleAdd} className="flex-1 rounded-xl bg-[#c2410c] px-6 py-3 text-base font-bold text-white shadow-lg transition hover:bg-[#ea580c] disabled:cursor-not-allowed disabled:opacity-40 sm:flex-initial">Agregar al carrito</button>
        </div>
      </div>
    </section>
  );
}
