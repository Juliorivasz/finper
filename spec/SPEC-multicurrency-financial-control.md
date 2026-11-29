# Technical Specification: Multi-Currency Financial Control (ARS, USD, USDT, USDC)

**Document ID**: SPEC-MULTICURRENCY-01  
**Status**: DRAFT  
**Author**: Finper Engineering Team  
**Date**: 2026-11-28  
**Scope**: Full System (Expenses, Incomes, Debts, Dashboard Balance, Rates Service)

---

## 1. Executive Summary & Business Intent

Finper is introducing native multi-currency support to allow users to register, track, and analyze finances in foreign currency (**USD**, **USDT**, **USDC**) while maintaining full historical parity and consolidated metrics in Argentine Pesos (**ARS**).

### Key User Requirements:
1. **Direct Binance API integration** for crypto-dollars:
   - USDT: `https://api.binance.com/api/v3/ticker/price?symbol=USDTARS`
   - USDC: `https://api.binance.com/api/v3/ticker/price?symbol=USDCARS`
2. **DolarApi integration** for traditional currency rates:
   - Dólar Blue, Dólar Oficial, Dólar MEP (Bolsa).
3. **Manual Rate Flexibility**: Users can adjust the exchange rate if their actual transaction was done at a custom price.
4. **Historical Price Stability**: The conversion at the moment of creation is permanently recorded (`amount_ars`, `exchange_rate`, `rate_type`), preventing past records from fluctuating unpredictably as the currency moves.
5. **Dual Currency Visualization**:
   - In lists: Show original currency amount with real-time or recorded ARS conversion subtitle.
   - Global view switcher (Dashboard / KPIs): Toggle between **ARS ($)** and **USD (US$)** consolidated views.

---

## 2. Architecture & Data Layer

### 2.1 Database Schema Migration
Tables `expenses`, `incomes`, `debts`, and `debt_payments` will be altered with backward-compatible defaults:

```sql
-- Migration: 20261128200000_add_multicurrency_support.sql

-- 1. Gastos (expenses)
ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'ARS' CHECK (currency IN ('ARS', 'USD', 'USDT', 'USDC')),
  ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC(12, 2) DEFAULT 1.00,
  ADD COLUMN IF NOT EXISTS amount_ars NUMERIC(12, 2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS rate_type TEXT DEFAULT NULL;

UPDATE public.expenses SET amount_ars = amount WHERE amount_ars IS NULL;

-- 2. Ingresos (incomes)
ALTER TABLE public.incomes
  ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'ARS' CHECK (currency IN ('ARS', 'USD', 'USDT', 'USDC')),
  ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC(12, 2) DEFAULT 1.00,
  ADD COLUMN IF NOT EXISTS amount_ars NUMERIC(12, 2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS rate_type TEXT DEFAULT NULL;

UPDATE public.incomes SET amount_ars = amount WHERE amount_ars IS NULL;

-- 3. Deudas (debts)
ALTER TABLE public.debts
  ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'ARS' CHECK (currency IN ('ARS', 'USD', 'USDT', 'USDC')),
  ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC(12, 2) DEFAULT 1.00,
  ADD COLUMN IF NOT EXISTS amount_ars NUMERIC(12, 2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS rate_type TEXT DEFAULT NULL;

UPDATE public.debts SET amount_ars = amount WHERE amount_ars IS NULL;

-- 4. Pagos de Deudas (debt_payments)
ALTER TABLE public.debt_payments
  ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'ARS' CHECK (currency IN ('ARS', 'USD', 'USDT', 'USDC')),
  ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC(12, 2) DEFAULT 1.00,
  ADD COLUMN IF NOT EXISTS amount_ars NUMERIC(12, 2) DEFAULT NULL;

UPDATE public.debt_payments SET amount_ars = amount WHERE amount_ars IS NULL;
```

---

## 3. Real-Time Rates Service (`src/lib/currency/`)

### 3.1 Rate Sources:
- **Binance Official REST API** (Fast, no captcha, CORS-friendly, zero auth required):
  - `GET https://api.binance.com/api/v3/ticker/price?symbol=USDTARS`
  - `GET https://api.binance.com/api/v3/ticker/price?symbol=USDCARS`
- **DolarApi**:
  - `GET https://dolarapi.com/v1/dolares` -> filters `blue`, `oficial`, `bolsa`

### 3.2 Service contract:
```typescript
export type Currency = 'ARS' | 'USD' | 'USDT' | 'USDC';
export type RateSource = 'binance_usdt' | 'binance_usdc' | 'blue' | 'oficial' | 'mep' | 'custom';

export interface LiveRates {
  blue: number;
  oficial: number;
  mep: number;
  usdt: number;
  usdc: number;
  lastUpdated: string;
}
```

---

## 4. UI / UX Design & Modals

### 4.1 Currency Selector Component (`CurrencySelector.tsx`)
A tactile segmented control placed right above or next to the amount input:
`[ ARS $ ] [ USD US$ ] [ USDT ] [ USDC ]`

### 4.2 Dynamic Exchange Rate Helper
When a foreign currency is selected:
- Shows the current rate pill (e.g. `Binance: $1.752,50` or `Blue: $1.695,00`).
- Provides a "Tasa personalizada" toggle for manual adjustment.
- Real-time conversion badge:
  `100 USDT = $175.250 ARS (Tasa: $1.752,50)`

### 4.3 Consolidated View Switcher
A currency badge/switcher in the navigation header:
- `[ Moneda: ARS | USD ]`
- Recalculates total balance and monthly totals dynamically based on selected presentation currency.

---

## 5. Implementation Roadmap
1. Create SQL migration file.
2. Build rates service and React hook with caching (`useExchangeRates.ts`).
3. Build `CurrencySelector` component following Finper Design System.
4. Upgrade `ExpenseForm`, `IncomeForm`, and `DebtForm` with multi-currency fields.
5. Upgrade `useBalance` and list tables to display original & converted amounts.
6. Verify with TypeScript and production build.
