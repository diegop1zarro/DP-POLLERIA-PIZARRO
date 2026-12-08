import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { EMPANADA_PRICES, type EmpanadaFlavor } from "../data/menu.ts";

export interface CartItem {
  uid: string;
  name: string;
  quantity: number;
  unitPrice: number;
  details?: string;
}

export interface CheckoutInfo {
  customerName: string;
  deliveryType: "envio" | "retiro";
  address: string;
  paymentMethod: "efectivo" | "transferencia";
  cashAmount: string;
  whatsappPhone: string;
}

interface CartState {
  items: CartItem[];
  checkout: CheckoutInfo;
  isDrawerOpen: boolean;
  nextItemId: number;
}

const initialState: CartState = {
  items: [],
  checkout: {
    customerName: "",
    deliveryType: "envio",
    address: "",
    paymentMethod: "transferencia",
    cashAmount: "",
    whatsappPhone: import.meta.env.VITE_WHATSAPP_PHONE || "5493516137592"
  },
  isDrawerOpen: false,
  nextItemId: 1
};

export function calculateEmpanadasPrice(totalUnits: number): number {
  const dozens = Math.floor(totalUnits / 12);
  const remainderAfterDozens = totalUnits % 12;
  const halfDozens = Math.floor(remainderAfterDozens / 6);
  const looseUnits = remainderAfterDozens % 6;

  return (
    dozens * EMPANADA_PRICES.dozen +
    halfDozens * EMPANADA_PRICES.halfDozen +
    looseUnits * EMPANADA_PRICES.unit
  );
}

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    addItem(state, action: PayloadAction<CartItem>) {
      const existing = state.items.find(
        (item) => item.name === action.payload.name && item.details === action.payload.details
      );
      if (existing) {
        existing.quantity += action.payload.quantity;
      } else {
        state.items.push({ ...action.payload, uid: `item-${state.nextItemId}` });
        state.nextItemId += 1;
      }
    },
    addCustomEmpanadas(state, action: PayloadAction<Record<EmpanadaFlavor, number>>) {
      const entries = Object.entries(action.payload).filter(([, quantity]) => quantity > 0);
      const totalUnits = entries.reduce((sum, [, quantity]) => sum + quantity, 0);
      if (totalUnits === 0) return;

      const name =
        totalUnits === 12
          ? "Docena de Empanadas Surtidas"
          : totalUnits === 6
            ? "Media Docena de Empanadas"
            : `Pack de ${totalUnits} Empanadas`;
      const details = entries.map(([flavor, quantity]) => `${quantity} ${flavor}`).join(", ");
      state.items.push({
        uid: `item-${state.nextItemId}`,
        name,
        quantity: 1,
        unitPrice: calculateEmpanadasPrice(totalUnits),
        details
      });
      state.nextItemId += 1;
    },
    removeItem(state, action: PayloadAction<string>) {
      state.items = state.items.filter((item) => item.uid !== action.payload);
      if (state.items.length === 0) state.isDrawerOpen = false;
    },
    updateCheckout(state, action: PayloadAction<Partial<CheckoutInfo>>) {
      state.checkout = { ...state.checkout, ...action.payload };
    },
    setDrawerOpen(state, action: PayloadAction<boolean>) {
      state.isDrawerOpen = action.payload;
    },
    clearCart(state) {
      state.items = [];
      state.isDrawerOpen = false;
    }
  }
});

export const {
  addItem,
  addCustomEmpanadas,
  removeItem,
  updateCheckout,
  setDrawerOpen,
  clearCart
} = cartSlice.actions;
export default cartSlice.reducer;
