import { Currency, RateSource } from "@/lib/currency/types";

export interface Income {
  id: string;
  user_id: string;
  amount: number;
  currency?: Currency;
  exchange_rate?: number;
  amount_ars?: number;
  rate_type?: RateSource;
  description: string;
  category: string;
  date: string;
  created_at: string;
}

export interface CreateIncomeInput {
  amount: number;
  currency?: Currency;
  exchange_rate?: number;
  amount_ars?: number;
  rate_type?: RateSource;
  description: string;
  category?: string;
  date: string;
}
