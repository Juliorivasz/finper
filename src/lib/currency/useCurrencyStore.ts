"use client";

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createClient } from '@/lib/supabase/client';

interface CurrencyStore {
  displayCurrency: 'ARS' | 'USD';
  setDisplayCurrency: (currency: 'ARS' | 'USD') => void;
  toggleDisplayCurrency: () => void;
  syncWithUserMetadata: () => Promise<void>;
}

export const useCurrencyStore = create<CurrencyStore>()(
  persist(
    (set, get) => ({
      displayCurrency: 'ARS',
      setDisplayCurrency: (currency) => {
        set({ displayCurrency: currency });
        // Sincronizar en segundo plano con Supabase si hay sesión activa
        try {
          const supabase = createClient();
          supabase.auth.getUser().then(({ data: { user } }) => {
            if (user) {
              supabase.auth.updateUser({
                data: { preferred_currency: currency },
              }).catch(() => {});
            }
          });
        } catch {}
      },
      toggleDisplayCurrency: () => {
        const next = get().displayCurrency === 'ARS' ? 'USD' : 'ARS';
        get().setDisplayCurrency(next);
      },
      syncWithUserMetadata: async () => {
        try {
          const supabase = createClient();
          const { data: { user } } = await supabase.auth.getUser();
          if (user?.user_metadata?.preferred_currency) {
            const pref = user.user_metadata.preferred_currency;
            if (pref === 'ARS' || pref === 'USD') {
              set({ displayCurrency: pref });
            }
          }
        } catch {}
      },
    }),
    {
      name: 'finper-display-currency-pref',
    }
  )
);
