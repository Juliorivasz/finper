import { Currency } from "@/lib/currency/types";

export type InvestmentCategory = "savings" | "investment";

export type InvestmentAssetType =
  | "savings_account"
  | "fixed_term"
  | "fci"
  | "crypto"
  | "cedear_stock"
  | "bond"
  | "other";

export type InvestmentStatus = "active" | "closed";

export type InvestmentTxType = "buy" | "sell" | "yield" | "valuation";

export interface InvestmentTransaction {
  id: string;
  investment_id: string;
  user_id: string;
  type: InvestmentTxType;
  amount: number;
  quantity?: number | null;
  currency: Currency;
  exchange_rate: number;
  usd_reference_rate: number;
  amount_ars: number;
  amount_usd: number;
  affects_balance: boolean;
  date: string;
  notes?: string | null;
  created_at: string;
}

export interface Investment {
  id: string;
  user_id: string;
  name: string;
  ticker?: string | null;
  category: InvestmentCategory;
  asset_type: InvestmentAssetType;
  platform?: string | null;
  currency: Currency;
  quantity: number;
  invested_amount: number;
  current_value: number;
  invested_amount_ars: number;
  invested_amount_usd: number;
  expected_tna?: number | null;
  maturity_date?: string | null;
  status: InvestmentStatus;
  notes?: string | null;
  created_at: string;
  updated_at: string;
  investment_transactions?: InvestmentTransaction[];
}

export interface TnaProjection {
  tna: number;
  dailyYieldNative: number;
  monthlyYieldNative: number;
  annualYieldNative: number;
  dailyYieldArs: number;
  monthlyYieldArs: number;
  annualYieldArs: number;
  dailyYieldUsd: number;
  monthlyYieldUsd: number;
  annualYieldUsd: number;
  daysSinceLastEvent: number;
  accruedEstimatedNative: number;
  accruedEstimatedArs: number;
  accruedEstimatedUsd: number;
  daysUntilMaturity: number | null;
  isMatured: boolean;
}

export interface LiveCryptoEstimate {
  ticker: string;
  unitPriceUsd: number;
  quantity: number;
  estimatedValueNative: number;
  estimatedValueArs: number;
  estimatedValueUsd: number;
  deltaNative: number;
  deltaPct: number;
  needsSync: boolean;
}

export interface ProcessedInvestment extends Investment {
  currentValueArs: number;
  currentValueUsd: number;
  // Ganancia en la moneda propia del activo
  nativeGain: number;
  nativeGainPct: number;
  // Ganancia nominal en ARS (actual ARS vs invertido histórico ARS)
  nominalGainArs: number;
  nominalGainPct: number;
  // Ganancia REAL en USD (poder adquisitivo actual vs USD congelados al invertir)
  realGainUsd: number;
  realGainPct: number;
  totalYieldsNative: number;
  transactionsCount: number;
  // Fase 2: Proyección de TNA y Valuación en Vivo Binance
  tnaProjection?: TnaProjection | null;
  liveCryptoEstimate?: LiveCryptoEstimate | null;
}

export interface PortfolioSummary {
  totalCurrentArs: number;
  totalCurrentUsd: number;
  totalSavingsArs: number;
  totalInvestmentsArs: number;
  totalInvestedArs: number;
  totalInvestedUsd: number;
  nominalGainArs: number;
  nominalGainPct: number;
  realGainUsd: number;
  realGainPct: number;
  arsExposurePct: number;
  hardCurrencyExposurePct: number;
  activeCount: number;
  closedCount: number;
}

export const ASSET_TYPE_CONFIG: Record<
  InvestmentAssetType,
  { label: string; shortLabel: string; defaultCategory: InvestmentCategory; placeholder: string }
> = {
  savings_account: {
    label: "Ahorro / Reserva",
    shortLabel: "Ahorro",
    defaultCategory: "savings",
    placeholder: "Ej: Fondo de emergencia, Dólares billete...",
  },
  fixed_term: {
    label: "Plazo Fijo",
    shortLabel: "Plazo Fijo",
    defaultCategory: "investment",
    placeholder: "Ej: Plazo Fijo Galicia 30 días...",
  },
  fci: {
    label: "FCI / Remunerada",
    shortLabel: "FCI / Cuenta",
    defaultCategory: "investment",
    placeholder: "Ej: Mercado Pago, Ualá, FCI Balanz...",
  },
  crypto: {
    label: "Criptomonedas",
    shortLabel: "Cripto",
    defaultCategory: "investment",
    placeholder: "Ej: Bitcoin, Ethereum, USDT Staking...",
  },
  cedear_stock: {
    label: "CEDEAR / Acciones",
    shortLabel: "CEDEAR",
    defaultCategory: "investment",
    placeholder: "Ej: S&P 500 (SPY), Apple, MercadoLibre...",
  },
  bond: {
    label: "Bonos / ONs",
    shortLabel: "Bonos / ON",
    defaultCategory: "investment",
    placeholder: "Ej: Bono AL30, ON YPF, Lecaps...",
  },
  other: {
    label: "Otra Inversión",
    shortLabel: "Otro",
    defaultCategory: "investment",
    placeholder: "Ej: Inmueble, Negocio, Préstamo privado...",
  },
};

export type SavingsGoalCategory =
  | "emergency"
  | "travel"
  | "housing"
  | "vehicle"
  | "retirement"
  | "tech"
  | "other";

export type SavingsGoalTrackingMode =
  | "all_savings"
  | "all_portfolio"
  | "investment"
  | "manual";

export type SavingsGoalStatus = "active" | "completed";

export interface SavingsGoal {
  id: string;
  user_id: string;
  name: string;
  category: SavingsGoalCategory;
  target_amount: number;
  currency: Currency;
  tracking_mode: SavingsGoalTrackingMode;
  linked_investment_id?: string | null;
  manual_amount: number;
  target_date?: string | null;
  status: SavingsGoalStatus;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProcessedSavingsGoal extends SavingsGoal {
  currentAmountNative: number;
  remainingNative: number;
  progressPct: number;
  isReached: boolean;
  linkedInvestmentName?: string | null;
  monthsUntilTarget: number | null;
  requiredMonthlyNative: number | null;
  estimatedMonthsAtCurrentPace: number | null;
}

export const GOAL_CATEGORY_CONFIG: Record<
  SavingsGoalCategory,
  { label: string; emoji: string }
> = {
  emergency: { label: "Fondo de Emergencia", emoji: "🛡️" },
  travel: { label: "Viaje / Vacaciones", emoji: "✈️" },
  housing: { label: "Vivienda / Mudanza", emoji: "🏠" },
  vehicle: { label: "Auto / Moto", emoji: "🚗" },
  retirement: { label: "Retiro / Largo Plazo", emoji: "🌱" },
  tech: { label: "Tecnología / Equipo", emoji: "💻" },
  other: { label: "Otro Objetivo", emoji: "🎯" },
};

export const GOAL_TRACKING_LABELS: Record<SavingsGoalTrackingMode, string> = {
  all_savings: "Todos mis Ahorros",
  all_portfolio: "Toda mi Cartera (Ahorros + Inversiones)",
  investment: "Una posición específica",
  manual: "Progreso manual",
};
