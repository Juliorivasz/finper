"use client";

import { useState, useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAddDebtCharge } from "../hooks/useDebts";
import { Debt } from "../types";
import { getCardDisplayTitle } from "../utils/debtCalculations";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { AnimatedAmountInput } from "@/components/ui/animated-amount-input";
import { Currency } from "@/lib/currency/types";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import {
  getDefaultCardTaxPct,
  isFloatingUsdCardDebt,
  parseCardTaxPctFromRateType,
} from "@/lib/currency/ratesService";
import { cn, formatCurrency } from "@/lib/utils";
import { Loader2, PlusCircle, History } from "lucide-react";
import { toast } from "sonner";

interface DebtAddChargeDialogProps {
  debt: Debt | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type ChargeRateMode =
  | "tarjeta"
  | "blue"
  | "mep"
  | "oficial"
  | "binance_usdt"
  | "binance_usdc"
  | "previous"
  | "custom";

const addChargeSchema = z.object({
  amount: z.number().positive("El monto debe ser mayor a 0"),
  description: z.string().min(1, "El concepto o comercio es obligatorio"),
});

type FormValues = z.infer<typeof addChargeSchema>;

export function DebtAddChargeDialog({ debt, open, onOpenChange }: DebtAddChargeDialogProps) {
  const { mutate: addCharge, isPending } = useAddDebtCharge();
  const { rates } = useExchangeRates();

  const currency: Currency = (debt?.currency as Currency) || "ARS";
  const isForeign = currency !== "ARS";
  const isCard = debt?.modality === "credit_card";
  const isUsdCard = Boolean(debt && isFloatingUsdCardDebt(debt));
  const previousRate = Number(debt?.exchange_rate) || 1;
  const defaultTaxPct = getDefaultCardTaxPct(rates);

  const [cardTaxPct, setCardTaxPct] = useState<number>(defaultTaxPct);
  const [rateMode, setRateMode] = useState<ChargeRateMode>("blue");
  const [exchangeRate, setExchangeRate] = useState<number>(1);

  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(addChargeSchema),
    defaultValues: {
      amount: "" as unknown as number,
      description: "",
    },
  });

  // Inicializar tasa sugerida al abrir el diálogo según moneda y modalidad de la deuda
  useEffect(() => {
    if (!open || !debt) return;
    reset({ amount: "" as unknown as number, description: "" });

    if (currency === "ARS") {
      setExchangeRate(1);
      return;
    }

    if (isUsdCard) {
      const pct = parseCardTaxPctFromRateType(debt.rate_type, rates);
      setCardTaxPct(pct);
      setRateMode("tarjeta");
      setExchangeRate(Number(((rates.oficial || 1625) * (1 + pct / 100)).toFixed(2)));
    } else if (currency === "USDT") {
      setRateMode("binance_usdt");
      setExchangeRate(rates.usdt || previousRate);
    } else if (currency === "USDC") {
      setRateMode("binance_usdc");
      setExchangeRate(rates.usdc || previousRate);
    } else {
      // USD no tarjeta: respeta el tipo de cambio elegido originalmente (blue/mep/oficial) en su valor actual
      const rt = debt.rate_type;
      if (rt === "mep") {
        setRateMode("mep");
        setExchangeRate(rates.mep || previousRate);
      } else if (rt === "oficial") {
        setRateMode("oficial");
        setExchangeRate(rates.oficial || previousRate);
      } else {
        setRateMode("blue");
        setExchangeRate(rates.blue || previousRate);
      }
    }
  }, [open, debt, currency, isUsdCard, rates, previousRate, reset]);

  if (!debt) return null;

  const watchedAmount = Number(watch("amount")) || 0;
  const title = isCard ? "Agregar Consumo con Tarjeta" : "Sumar Deuda / Ampliar Capital";
  const calcTarjetaRate = (pct: number) =>
    Number(((rates.oficial || 1625) * (1 + pct / 100)).toFixed(2));

  const handleSelectMode = (mode: ChargeRateMode, rate: number) => {
    setRateMode(mode);
    setExchangeRate(rate);
  };

  const handleTaxChange = (pct: number) => {
    const safePct = Math.max(0, Math.min(300, pct));
    setCardTaxPct(safePct);
    setRateMode("tarjeta");
    setExchangeRate(calcTarjetaRate(safePct));
  };

  const pillClass = (active: boolean) =>
    cn(
      "px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap",
      active
        ? "bg-primary text-primary-foreground border-primary"
        : "bg-background text-muted-foreground border-border hover:text-foreground"
    );

  const onSubmit = (data: FormValues) => {
    const effectiveRate = isForeign ? Number(exchangeRate) || 0 : 1;
    if (isForeign && effectiveRate <= 0) {
      toast.error("Ingresa una cotización válida mayor a 0");
      return;
    }

    const rateTag =
      rateMode === "tarjeta"
        ? cardTaxPct > 0
          ? `Oficial + ${cardTaxPct}%`
          : "Oficial"
        : rateMode === "blue"
        ? "Blue"
        : rateMode === "mep"
        ? "MEP"
        : rateMode === "oficial"
        ? "Oficial"
        : rateMode === "binance_usdt" || rateMode === "binance_usdc"
        ? "Binance"
        : rateMode === "previous"
        ? "Tasa anterior"
        : "Manual";

    const finalDescription = isForeign
      ? `${data.description.trim()} · ${rateTag} ($${formatCurrency(effectiveRate)})`
      : data.description.trim();

    addCharge(
      {
        debt_id: debt.id,
        amount: Number(data.amount),
        description: finalDescription,
        currentDebtAmount: Number(debt.amount),
        currency,
        exchange_rate: effectiveRate,
        currentDebtAmountArs: debt.amount_ars,
      },
      {
        onSuccess: () => {
          toast.success(isCard ? "Consumo registrado en la tarjeta" : "Capital ampliado con éxito");
          reset();
          onOpenChange(false);
        },
        onError: (err) => {
          toast.error(`Error al registrar: ${err.message}`);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[92dvh] overflow-y-auto overflow-x-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <PlusCircle className="w-5 h-5 text-primary" />
            {title}
          </DialogTitle>
          <p className="text-xs text-muted-foreground truncate">
            {getCardDisplayTitle(debt)} {isForeign ? `(${currency})` : ""}
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3 pt-1">
          <FormField
            label={isForeign ? `Monto a sumar (${currency})` : "Monto a sumar"}
            error={errors.amount?.message}
            required
          >
            <Controller
              name="amount"
              control={control}
              render={({ field }) => (
                <AnimatedAmountInput value={field.value} onChange={field.onChange} autoFocus />
              )}
            />
          </FormField>

          {/* Selector de tasa histórica al momento de sumar deuda en moneda extranjera */}
          {isForeign && (
            <div className="p-2.5 rounded-xl bg-muted/20 border border-border/70 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-muted-foreground flex items-center gap-1">
                  <History className="w-3.5 h-3.5 text-primary shrink-0" />
                  Tasa histórica de esta deuda
                </span>
                {previousRate > 1 && (
                  <span className="text-[11px] text-muted-foreground shrink-0">
                    Prom. prev.: ${formatCurrency(previousRate)}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-1">
                {currency === "USD" && (
                  <>
                    {isUsdCard && (
                      <button
                        type="button"
                        onClick={() => handleSelectMode("tarjeta", calcTarjetaRate(cardTaxPct))}
                        className={pillClass(rateMode === "tarjeta")}
                      >
                        Of.+Imp. (${formatCurrency(calcTarjetaRate(cardTaxPct))})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleSelectMode("blue", rates.blue)}
                      className={pillClass(rateMode === "blue")}
                    >
                      Blue (${formatCurrency(rates.blue)})
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectMode("mep", rates.mep)}
                      className={pillClass(rateMode === "mep")}
                    >
                      MEP (${formatCurrency(rates.mep)})
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectMode("oficial", rates.oficial)}
                      className={pillClass(rateMode === "oficial")}
                    >
                      Oficial (${formatCurrency(rates.oficial)})
                    </button>
                  </>
                )}

                {currency === "USDT" && (
                  <button
                    type="button"
                    onClick={() => handleSelectMode("binance_usdt", rates.usdt)}
                    className={pillClass(rateMode === "binance_usdt")}
                  >
                    Binance (${formatCurrency(rates.usdt)})
                  </button>
                )}

                {currency === "USDC" && (
                  <button
                    type="button"
                    onClick={() => handleSelectMode("binance_usdc", rates.usdc)}
                    className={pillClass(rateMode === "binance_usdc")}
                  >
                    Binance (${formatCurrency(rates.usdc)})
                  </button>
                )}

                {previousRate > 1 && (
                  <button
                    type="button"
                    onClick={() => handleSelectMode("previous", previousRate)}
                    className={pillClass(rateMode === "previous")}
                  >
                    Tasa anterior (${formatCurrency(previousRate)})
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleSelectMode("custom", exchangeRate)}
                  className={pillClass(rateMode === "custom")}
                >
                  Manual
                </button>
              </div>

              {rateMode === "tarjeta" && isUsdCard && (
                <div className="flex items-center justify-between gap-1.5 flex-wrap pt-1 border-t border-border/50">
                  <span className="text-[11px] text-muted-foreground">Impuestos s/ Oficial:</span>
                  <div className="flex items-center gap-1">
                    {[defaultTaxPct, 51, 0].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => handleTaxChange(pct)}
                        className={cn(
                          "px-1.5 py-0.5 rounded text-[10px] font-medium border cursor-pointer",
                          cardTaxPct === pct
                            ? "bg-amber-500 text-white border-amber-500"
                            : "bg-background text-muted-foreground border-border"
                        )}
                      >
                        {pct > 0 ? `+${pct}%` : "0%"}
                      </button>
                    ))}
                    <Input
                      type="number"
                      min={0}
                      max={300}
                      step="0.5"
                      value={cardTaxPct}
                      onChange={(e) => handleTaxChange(Number(e.target.value) || 0)}
                      className="h-6 w-14 px-1.5 text-[11px] bg-background"
                    />
                  </div>
                </div>
              )}

              {rateMode === "custom" && (
                <Input
                  type="number"
                  step="0.01"
                  min="1"
                  placeholder="Cotización de 1 USD en ARS"
                  value={exchangeRate || ""}
                  onChange={(e) => setExchangeRate(Number(e.target.value) || 0)}
                  className="h-8 bg-background text-xs"
                />
              )}

              <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 border-t border-border/50">
                <span>Registro histórico guardado:</span>
                <strong className="text-foreground">
                  {watchedAmount > 0
                    ? `$${formatCurrency(watchedAmount * (exchangeRate || 1))} ARS`
                    : `$${formatCurrency(exchangeRate || 1)} / ${currency}`}
                </strong>
              </div>
            </div>
          )}

          <FormField
            label={isCard ? "Comercio / Detalle de la compra" : "Motivo de la ampliación"}
            error={errors.description?.message}
            required
          >
            <Input
              placeholder={isCard ? "Ej: Amazon, Spotify, Pasajes..." : "Ej: Préstamo adicional..."}
              {...register("description")}
            />
          </FormField>

          <div className="flex gap-2.5 pt-1">
            <Button
              type="button"
              variant="outline"
              className="w-1/2 h-11 rounded-xl cursor-pointer"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              className="w-1/2 h-11 font-semibold rounded-xl shadow-md shadow-primary/20 hover:shadow-primary/30 cursor-pointer"
              disabled={isPending}
            >
              {isPending ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : "Sumar al Saldo"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
