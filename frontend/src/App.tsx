import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { CartDrawer } from "./components/CartDrawer.tsx";
import { EmpanadaBuilder } from "./components/EmpanadaBuilder.tsx";
import { CRISPY_SAUCES, MENU_PRODUCTS, STORE_FLYERS, type FlyerItem, type MenuProduct } from "./data/menu.ts";
import { addItem, setDrawerOpen } from "./store/cartSlice.ts";
import type { AppDispatch, RootState } from "./store/store.ts";
import { AdminPage } from "./pages/AdminPage.tsx";

export type SaucePlacement = "Encima del pollo" | "Separado en tarritos";

const SAUCE_PLACEMENTS: SaucePlacement[] = [
  "Encima del pollo",
  "Separado en tarritos"
];

// Guarniciones disponibles anteriormente; se mantienen comentadas mientras el pollo incluye papas fritas.
// const GARNISHES = ["Sin guarnición", "Papas fritas", "Ensalada mixta", "Ensalada rusa"] as const;

function SafeImage({ src, alt, className = "", fallbackText = "Pollería Pizarro" }: { src: string; alt: string; className?: string; fallbackText?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return <div className={`flex items-center justify-center bg-stone-900 px-4 text-center text-sm font-bold text-amber-400 ${className}`}>{fallbackText}</div>;
  }
  return <img src={src} alt={alt} onError={() => setFailed(true)} className={className} />;
}

function ProductCard({ product }: { product: MenuProduct }) {
  const dispatch = useDispatch<AppDispatch>();
  const isChickenDish = product.category === "pollo" || product.category === "combos";
  const [saucePlacement, setSaucePlacement] = useState<SaucePlacement>("Encima del pollo");
  const [sauces, setSauces] = useState<string[]>([...CRISPY_SAUCES]);
  const hasSelection =
    (isChickenDish && saucePlacement !== "Encima del pollo") ||
    (product.hasSauceOption && sauces.length > 0);

  const toggleSauce = (sauce: string) => {
    setSauces((selected) =>
      selected.includes(sauce) ? selected.filter((item) => item !== sauce) : [...selected, sauce]
    );
  };

  const clearSelection = () => {
    if (isChickenDish) setSaucePlacement("Encima del pollo");
    if (product.hasSauceOption) setSauces([]);
  };

  const addProduct = () => {
    const options = [
      isChickenDish
        ? `Con papas fritas · Salsa criolla/chimichurri: ${saucePlacement}`
        : "",
      product.hasSauceOption
        ? sauces.length > 0
          ? `Salsas: ${sauces.join(", ")}`
          : "Sin salsas"
        : ""
    ].filter(Boolean);
    dispatch(
      addItem({
        uid: "",
        name: product.name,
        quantity: 1,
        unitPrice: product.price,
        details: options.join(" · ")
      })
    );
  };

  return (
    <article className="flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-amber-500/25 bg-[#141414] shadow-xl transition hover:border-amber-400/60">
      <div>
        <div className="relative h-56 w-full overflow-hidden bg-stone-900 sm:h-64">
          <SafeImage src={product.image} alt={product.name} className="h-full w-full object-cover transition duration-300 hover:scale-105" fallbackText={product.name} />
          <span className="absolute right-3 top-3 rounded-xl bg-[#f59e0b] px-4 py-1.5 text-lg font-black tabular-nums text-black shadow-lg">
            ${product.price.toLocaleString("es-AR")}
          </span>
        </div>
        <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-xl font-black tracking-tight text-white sm:text-2xl">{product.name}</h3>
        </div>
        <p className="mt-2 text-base leading-relaxed text-stone-300">{product.description}</p>

        {isChickenDish && (
          <div className="mt-4 space-y-2.5">
            <div className="inline-flex items-center rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-emerald-300">
              ✓ Incluye papas fritas
            </div>

            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-amber-400">
                Salsa criolla o chimichurri
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {SAUCE_PLACEMENTS.map((option) => {
                  const active = saucePlacement === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setSaucePlacement(option)}
                      className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${active ? "border-amber-500/80 bg-amber-950/70 text-amber-200" : "border-stone-700 bg-[#1c1c1c] text-stone-300 hover:border-stone-500"}`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {product.hasSauceOption && (
          <div className="mt-4">
            <span className="block text-xs font-bold uppercase tracking-wider text-amber-400">
              Salsas incluidas (tocá para quitar o sumar)
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {CRISPY_SAUCES.map((sauce) => {
                const checked = sauces.includes(sauce);
                return (
                  <button
                    key={sauce}
                    type="button"
                    onClick={() => toggleSauce(sauce)}
                    className={`rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${checked ? "border-amber-500/80 bg-amber-950/70 text-amber-200" : "border-stone-800 bg-[#181818] text-stone-400 line-through hover:border-stone-600"}`}
                  >
                    {checked ? "✓ " : "+ "}{sauce}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        </div>
      </div>

      <div className="flex items-center gap-2.5 border-t border-stone-800/90 px-5 py-4 sm:px-6">
        <button type="button" onClick={addProduct} className="flex-1 rounded-xl bg-[#c2410c] py-3.5 text-base font-bold text-white transition hover:bg-[#ea580c]">
          Agregar al carrito
        </button>
        {(isChickenDish || product.hasSauceOption) && (
          <button type="button" onClick={clearSelection} disabled={!hasSelection} className="rounded-xl border border-stone-700 bg-[#1c1c1c] px-4 py-3.5 text-sm font-semibold text-stone-300 transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-40">
            Limpiar
          </button>
        )}
      </div>
    </article>
  );
}

function SectionHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
      <h2 className="inline-block w-fit max-w-full rounded-xl bg-[#f59e0b] px-4 py-1.5 text-xl font-black leading-tight uppercase tracking-wide text-black shadow-md sm:text-2xl">{title}</h2>
      <p className="text-sm font-medium text-stone-300 sm:text-base">{subtitle}</p>
    </div>
  );
}

function StorefrontPage() {
  const dispatch = useDispatch<AppDispatch>();
  const items = useSelector((state: RootState) => state.cart.items);
  const [activeFlyer, setActiveFlyer] = useState<FlyerItem | null>(null);
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  return (
    <div className={`min-h-screen overflow-x-hidden bg-[#0a0a0a] text-stone-100 ${totalCount > 0 ? "pb-28" : "pb-16"}`}>
      <header className="sticky top-0 z-30 border-b border-amber-500/30 bg-black/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3 sm:gap-5">
            <SafeImage
              src="/images/logo-pizarro.jpg"
              alt="Logo Pollería Pizarro"
              className="h-16 w-16 shrink-0 rounded-full bg-white object-contain sm:h-24 sm:w-24 lg:h-32 lg:w-32"
              fallbackText="PIZARRO"
            />
            <div className="min-w-0 flex-1">
              <span className="inline-block max-w-full rounded-md bg-[#f59e0b] px-2.5 py-0.5 text-[11px] font-black uppercase leading-snug tracking-wide text-black sm:text-xs">
                Pollo con fritas · Empanadas caseras · Pollo Crispy
              </span>
              <h1 className="mt-1 text-xl font-black leading-tight tracking-tight text-white sm:text-4xl">
                Pollería Pizarro
              </h1>
              <p className="mt-0.5 text-xs leading-snug text-stone-300 sm:text-sm">
                De las Colonias Rurales 4276 · B° Carcano · Pedidos por WhatsApp
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => dispatch(setDrawerOpen(true))}
            className="flex w-full shrink-0 items-center justify-center gap-2.5 rounded-2xl border border-amber-500/40 bg-[#1e1e1e] px-4 py-2.5 text-base font-bold text-stone-100 shadow-lg transition hover:border-amber-400 hover:bg-[#262626] sm:w-auto sm:px-5 sm:py-3"
          >
            <span>Mi pedido</span>
            <span className="rounded-full bg-[#c2410c] px-2.5 py-0.5 text-sm font-black tabular-nums text-white">
              {totalCount}
            </span>
            {totalAmount > 0 && (
              <span className="border-l border-stone-700 pl-2.5 text-sm font-extrabold tabular-nums text-amber-400 sm:text-base">
                ${totalAmount.toLocaleString("es-AR")}
              </span>
            )}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-12 px-4 py-8 sm:px-6 sm:py-10">
        <section className="mx-auto w-full max-w-5xl">
          {STORE_FLYERS.map((flyer) => (
            <button
              key={flyer.id}
              type="button"
              onClick={() => setActiveFlyer(flyer)}
              className="group block w-full overflow-hidden rounded-3xl border border-amber-500/35 bg-[#141414] shadow-xl transition hover:border-amber-400"
            >
              <div className="aspect-[16/9] w-full overflow-hidden bg-black">
                <SafeImage
                  src={flyer.image}
                  alt={flyer.title}
                  fallbackText={flyer.title}
                  className="h-full w-full object-contain transition duration-300 group-hover:scale-[1.01]"
                />
              </div>
            </button>
          ))}
        </section>

        <EmpanadaBuilder />

        <section>
          <SectionHeading title="Pollos asados" subtitle="Enteros o medios pollos recién hechos" />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {MENU_PRODUCTS.filter((product) => product.category === "pollo").map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>

        <section>
          <SectionHeading title="Combos" subtitle="Opciones pensadas para compartir" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {MENU_PRODUCTS.filter((product) => product.category === "combos").map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>

        <section>
          <SectionHeading title="Pollo crispy" subtitle="Porción completa con salsa especial dulce, ketchup y mayonesa" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {MENU_PRODUCTS.filter((product) => product.category === "crispy").map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>

        <footer className="mt-12 border-t border-amber-500/25 bg-black py-8 text-center text-sm text-stone-400">
          <p className="font-bold text-stone-200">Pollería Pizarro · De las Colonias Rurales 4276, B° Carcano</p>
          <p className="mt-1">Viernes 19 a 23hs · Sábados 11 a 14hs y 19 a 23hs · Domingos 11 a 14hs</p>
        </footer>
      </main>

      {activeFlyer && (
        <div
          onClick={() => setActiveFlyer(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-xs sm:p-6"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="relative max-h-[92vh] w-full max-w-4xl overflow-hidden rounded-3xl border border-amber-500/40 bg-[#141414] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-stone-800 px-4 py-3 sm:px-6">
              <div className="min-w-0">
                <h3 className="truncate text-base font-black text-amber-400 sm:text-lg">
                  {activeFlyer.title}
                </h3>
                <p className="truncate text-xs text-stone-300 sm:text-sm">
                  {activeFlyer.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveFlyer(null)}
                className="shrink-0 rounded-xl bg-[#f59e0b] px-3.5 py-1.5 text-sm font-black text-black shadow-md transition hover:bg-amber-400"
              >
                Cerrar ✕
              </button>
            </div>

            <div className="flex max-h-[80vh] items-center justify-center bg-black p-2 sm:p-4">
              <SafeImage
                src={activeFlyer.image}
                alt={activeFlyer.title}
                className="max-h-[75vh] w-auto max-w-full object-contain"
                fallbackText={activeFlyer.title}
              />
            </div>
          </div>
        </div>
      )}

      {totalCount > 0 && (
        <div className="fixed bottom-5 left-0 right-0 z-40 px-4">
          <div className="mx-auto max-w-2xl">
            <button
              type="button"
              onClick={() => dispatch(setDrawerOpen(true))}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-[#141414] px-5 py-4 text-white shadow-[0_14px_35px_rgb(0,0,0,0.28)] transition hover:border-amber-400"
            >
              <span className="flex items-center gap-2.5">
                <span className="rounded-xl bg-[#f59e0b] px-3 py-1 text-sm font-black tabular-nums text-black">
                  {totalCount}
                </span>
                <span className="text-sm font-bold sm:text-base">Ver pedido</span>
              </span>
              <span className="text-base font-black tabular-nums text-amber-400">
                ${totalAmount.toLocaleString("es-AR")}
              </span>
            </button>
          </div>
        </div>
      )}

      <CartDrawer />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<StorefrontPage />} />
        <Route path="/admin" element={<AdminPage />} />
      </Routes>
    </BrowserRouter>
  );
}
