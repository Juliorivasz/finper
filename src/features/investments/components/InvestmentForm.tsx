"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { FormField } from "@/components/ui/form-field";
import { AnimatedAmountInput } from "@/components/ui/animated-amount-input";
import { CurrencySelector } from "@/components/ui/currency-selector";
import { Currency, RateSource } from "@/lib/currency/types";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import { formatCurrency } from "@/lib/utils";
import { investmentSchema, InvestmentFormValues } from "../schemas/investmentSchema";
import { useCreateInvestment } from "../hooks/useInvestments";
import { ASSET_TYPE_CONFIG, InvestmentAssetType } from "../types";

const ASSET_TYPE_OPTIONS = Object.entries(ASSET_TYPE_CONFIG).map(([value, cfg]) => ({
  value,
  label: cfg.label,
}));

interface InvestmentFormProps {
  onSuccessCallback?: () => void;
}

export function InvestmentForm({ onSuccessCallback }: InvestmentFormProps) {
  const { mutate: createInvestment, isPending } = useCreateInvestment();
  const { rates } = useExchangeRates();

  const todayStr = new Date(
    new Date().getTime() - new Date().getTimezoneOffset() * 60000
  )
    .toISOString()
    .split("T")[0];

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<InvestmentFormValues>({
    resolver: zodResolver(investmentSchema),
    defaultValues: {
      asset_type: "savings_account",
      name: "",
      ticker: "",
      platform: "",
      currency: "ARS",
      exchange_rate: 1,
      rate_type: "ars",
      amount: "" as unknown as number,
      quantity: undefined,
      expected_tna: undefined,
      maturity_date: "",
      date: todayStr,
      affects_balance: true,
      notes: "",
    },
  });

  const assetType = watch("asset_type") as InvestmentAssetType;
  const currency = (watch("currency") || "ARS") as Currency;
  const exchangeRate = watch("exchange_rate") || 1;
  const rateType = (watch("rate_type") || "blue") as RateSource;
  const amount = Number(watch("amount")) || 0;

  const isMarketAsset = assetType === "crypto" || assetType === "cedear_stock";
  const isFixedYieldAsset =
    assetType === "fixed_term" || assetType === "fci" || assetType === "bond";

  const blueRate = rates.blue || 1350;
  const approxUsdFromArs = currency === "ARS" && amount > 0 ? amount / blueRate : 0;

  const onSubmit = (data: InvestmentFormValues) => {
    const chosenCurrency = (data.currency || "ARS") as Currency;
    const rate = chosenCurrency === "ARS" ? 1 : Number(data.exchange_rate) || blueRate;

    createInvestment(
      {
        name: data.name,
        ticker: data.ticker || null,
        asset_type: data.asset_type,
        platform: data.platform || null,
        currency: chosenCurrency,
        exchange_rate: rate,
        usd_blue_rate: blueRate,
        amount: Number(data.amount),
        quantity: data.quantity ? Number(data.quantity) : null,
        expected_tna: data.expected_tna ? Number(data.expected_tna) : null,
        maturity_date: data.maturity_date || null,
        date: data.date,
        affects_balance: data.affects_balance,
        notes: data.notes || null,
      },
      {
        onSuccess: () => {
          toast.success(
            data.affects_balance
              ? "Posición registrada y descontada de tu saldo disponible"
              : "Posición histórica registrada en tu cartera"
          );
          reset();
          onSuccessCallback?.();
        },
        onError: (err) => {
          toast.error(`Error al registrar: ${err.message}`);
        },
      }
    );
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-2.5">
      {/* Tipo de activo + Fecha */}
      <div className="grid grid-cols-2 gap-2.5">
        <FormField label="Instrumento" error={errors.asset_type?.message} required>
          <Select options={ASSET_TYPE_OPTIONS} {...register("asset_type")} />
        </FormField>
        <FormField label="Fecha" error={errors.date?.message} required>
          <Input type="date" {...register("date")} />
        </FormField>
      </div>

      {/* Moneda y Cotización */}
      <CurrencySelector
        currency={currency}
        onCurrencyChange={(c) => setValue("currency", c)}
        exchangeRate={exchangeRate}
        onExchangeRateChange={(r) => setValue("exchange_rate", r)}
        rateType={rateType}
        onRateTypeChange={(t) => setValue("rate_type", t)}
        amount={amount}
      />

      {/* Monto Inicial */}
      <FormField label="Monto inicial" error={errors.amount?.message} required>
        <Controller
          name="amount"
          control={control}
          render={({ field }) => (
            <AnimatedAmountInput value={field.value} onChange={field.onChange} autoFocus />
          )}
        />
      </FormField>

      {/* Referencia anti-inflación automática en USD cuando ahorras en ARS */}
      {currency === "ARS" && approxUsdFromArs > 0 && (
        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-muted/25 border border-border/60 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            Referencia histórica (Blue ${formatCurrency(blueRate)}):
          </span>
          <strong className="text-foreground">US$ {formatCurrency(approxUsdFromArs)}</strong>
        </div>
      )}

      {/* Nombre + Plataforma */}
      <div className="grid grid-cols-2 gap-2.5">
        <FormField label="Nombre" error={errors.name?.message} required>
          <Input
            placeholder={ASSET_TYPE_CONFIG[assetType].placeholder}
            {...register("name")}
          />
        </FormField>
        <FormField label="Plataforma / Banco" hint="Opc.">
          <Input placeholder="Ej: Binance, Galicia, MP..." {...register("platform")} />
        </FormField>
      </div>

      {/* Campos dinámicos según tipo */}
      {isMarketAsset && (
        <div className="grid grid-cols-2 gap-2.5">
          <FormField label="Ticker" hint="Ej: BTC, AAPL">
            <Input
              placeholder="BTC, ETH, SPY..."
              className="uppercase"
              {...register("ticker")}
            />
          </FormField>
          <FormField label="Cantidad" hint="Opcional">
            <Input
              type="number"
              step="any"
              min="0"
              placeholder="Ej: 0.015"
              {...register("quantity", {
                setValueAs: (v) => (v === "" || v === null ? undefined : Number(v)),
              })}
            />
          </FormField>
        </div>
      )}

      {isFixedYieldAsset && (
        <div className="grid grid-cols-2 gap-2.5">
          <FormField label="TNA % estimada" hint="Opcional">
            <Input
              type="number"
              step="0.01"
              min="0"
              placeholder="Ej: 38.5"
              {...register("expected_tna", {
                setValueAs: (v) => (v === "" || v === null ? undefined : Number(v)),
              })}
            />
          </FormField>
          <FormField label="Vencimiento" hint="Opcional">
            <Input type="date" {...register("maturity_date")} />
          </FormField>
        </div>
      )}

      {/* Descontar del Saldo Disponible (activado por defecto) */}
      <div className="flex items-center gap-2 pt-0.5">
        <Checkbox id="inv_affects_balance" defaultChecked {...register("affects_balance")} />
        <Label
          htmlFor="inv_affects_balance"
          className="text-xs cursor-pointer font-normal text-muted-foreground select-none"
        >
          Descontar este aporte de mi Saldo Disponible
        </Label>
      </div>

      <Button type="submit" className="w-full mt-1 cursor-pointer" disabled={isPending}>
        {isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Guardando...
          </>
        ) : (
          "Guardar en Cartera"
        )}
      </Button>
    </form>
  );
}
