"use client";

import { create } from 'zustand';

interface CurrencyStore {
  displayCurrency: 'ARS' | 'USD';
  setDisplayCurrency: (currency: 'ARS' | 'USD') => void;
  toggleDisplayCurrency: () => void;
}

export const useCurrencyStore = create<CurrencyStore>((set) => ({
  displayCurrency: 'ARS',
  setDisplayCurrency: (currency) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('finper_display_currency', currency);
    }
    set({ displayCurrency: currency });
  },
  toggleDisplayCurrency: () =>
    set((state) => {
      const next = state.displayCurrency === 'ARS' ? 'USD' : 'ARS';
      if (typeof window !== 'undefined') {
        localStorage.setItem('finper_display_currency', next);
      }
      return { displayCurrency: next };
    }),
}));
