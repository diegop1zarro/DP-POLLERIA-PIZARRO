export type EmpanadaFlavor =
  | "Árabes"
  | "Saladas"
  | "Dulces"
  | "Capresse"
  | "Roquefort"
  | "Jamón y Queso";

export interface EmpanadaFlavorMeta {
  name: EmpanadaFlavor;
  image: string;
}

export const EMPANADA_FLAVORS_META: EmpanadaFlavorMeta[] = [
  { name: "Árabes", image: "/images/empanadas-arabes.jpg" },
  { name: "Saladas", image: "/images/empanadas-saladas.jpg" },
  { name: "Dulces", image: "/images/empanadas-dulces.png" },
  { name: "Capresse", image: "/images/empanadas-capresse.jpg" },
  { name: "Roquefort", image: "/images/empanadas-roquefort.jpg" },
  { name: "Jamón y Queso", image: "/images/empanadas-jamon-y-queso.jpg" }
];

export const EMPANADA_FLAVORS: EmpanadaFlavor[] = EMPANADA_FLAVORS_META.map((item) => item.name);

export const EMPANADA_PRICES = {
  unit: 1300,
  halfDozen: 7000,
  dozen: 14000
};

export type CrispySauce = "Salsa especial dulce" | "Ketchup" | "Mayonesa";

export const CRISPY_SAUCES: CrispySauce[] = [
  "Salsa especial dulce",
  "Ketchup",
  "Mayonesa"
];

export interface FlyerItem {
  id: string;
  title: string;
  subtitle: string;
  image: string;
}

export const STORE_FLYERS: FlyerItem[] = [
  {
    id: "flyer-bienvenida",
    title: "¡Bienvenidos a Pizarro! Hoy no cocines",
    subtitle: "Pedí tu comida online · Tocá para ver en grande",
    image: "/images/flyer-bienvenida.jpg"
  }
];

export interface MenuProduct {
  id: string;
  category: "pollo" | "combos" | "crispy";
  name: string;
  description: string;
  price: number;
  image: string;
  hasGarnishOption?: boolean;
  hasSauceOption?: boolean;
}

export const MENU_PRODUCTS: MenuProduct[] = [
  {
    id: "pollo-entero",
    category: "pollo",
    name: "Pollo Entero con Papas Fritas",
    description: "Pollo entero con papas fritas y salsa criolla o chimichurri.",
    price: 25000,
    image: "/images/pollo-asado.jpg",
    hasGarnishOption: true
  },
  {
    id: "medio-pollo",
    category: "pollo",
    name: "1/2 Pollo con Papas Fritas",
    description: "1/2 pollo con papas fritas y salsa criolla o chimichurri.",
    price: 14000,
    image: "/images/pollo-asado.jpg",
    hasGarnishOption: true
  },
  {
    id: "combo-medio",
    category: "combos",
    name: "Combo 1/2 Pollo + 6 Empanadas",
    description: "1/2 pollo con papas fritas + media docena de empanadas a elección.",
    price: 20000,
    image: "/images/combo-medio.jpg"
  },
  {
    id: "combo-entero",
    category: "combos",
    name: "Combo Familiar: Pollo Entero + 12 Empanadas",
    description: "Pollo entero con papas fritas + 1 docena de empanadas surtidas.",
    price: 37500,
    image: "/images/combo-familiar.jpg"
  },
  {
    id: "pollo-crispy",
    category: "crispy",
    name: "Pollo Crispy (Porción Completa)",
    description: "Porción completa de pollo frito crispy con papas y salsas a elección.",
    price: 14000,
    image: "/images/pollo-crispy.jpg",
    hasSauceOption: true
  }
];
