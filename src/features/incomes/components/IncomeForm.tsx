"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useCreateIncome } from "../hooks/useIncomes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { FormField } from "@/components/ui/form-field";
import { AnimatedAmountInput } from "@/components/ui/animated-amount-input";
import { CurrencySelector } from "@/components/ui/currency-selector";
import { convertToArs } from "@/lib/currency/ratesService";
import { Currency, RateSource } from "@/lib/currency/types";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

const formSchema = z.object({
  amount: z.number().positive("El monto debe ser mayor a 0"),
  currency: z.enum(["ARS", "USD", "USDT", "USDC"]).optional(),
  exchange_rate: z.number().positive().optional(),
  rate_type: z.string().optional(),
  description: z.string().min(1, "La descripción es requerida"),
  category: z.string().min(1, "La categoría es requerida"),
  date: z.string().min(1, "La fecha es requerida"),
});

type IncomeFormValues = z.infer<typeof formSchema>;

const CATEGORY_OPTIONS = [
  { value: "Sueldo", label: "Sueldo" },
  { value: "Honorarios", label: "Honorarios" },
  { value: "Ventas", label: "Ventas" },
  { value: "Rendimientos", label: "Rendimientos" },
  { value: "Transferencias", label: "Transferencias" },
  { value: "Otros", label: "Otros" },
];

interface IncomeFormProps {
  onSuccessCallback?: () => void;
}

export function IncomeForm({ onSuccessCallback }: IncomeFormProps) {
  const { mutate: createIncome, isPending } = useCreateIncome();

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<IncomeFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      amount: "" as unknown as number,
      currency: "ARS",
      exchange_rate: 1,
      rate_type: "ars",
      date: new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split("T")[0],
      category: "",
      description: "",
    },
  });

  const currency = watch("currency") as Currency;
  const exchangeRate = watch("exchange_rate") || 1;
  const rateType = watch("rate_type") as RateSource;
  const amount = Number(watch("amount")) || 0;

  const onSubmit = (data: IncomeFormValues) => {
    const rate = Number(data.exchange_rate) || 1;
    const amountNum = Number(data.amount);
    const amountArs = convertToArs(amountNum, data.currency as Currency, rate);

    createIncome(
      {
        ...data,
        amount: amountNum,
        amount_ars: amountArs,
        currency: data.currency as Currency,
        exchange_rate: rate,
        rate_type: data.rate_type as RateSource,
        date: new Date(data.date).toISOString(),
      },
      {
        onSuccess: () => {
          toast.success("Ingreso registrado con éxito");
          reset();
          if (onSuccessCallback) onSuccessCallback();
        },
        onError: (error) => {
          toast.error(`Error al registrar el ingreso: ${error.message}`);
        },
      }
    );
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      {/* Selector de Moneda y Tipo de Cambio */}
      <CurrencySelector
        currency={currency}
        onCurrencyChange={(c) => setValue("currency", c)}
        exchangeRate={exchangeRate}
        onExchangeRateChange={(r) => setValue("exchange_rate", r)}
        rateType={rateType}
        onRateTypeChange={(t) => setValue("rate_type", t)}
        amount={amount}
      />

      {/* Monto */}
      <FormField label="Monto" error={errors.amount?.message} required>
        <Controller
          name="amount"
          control={control}
          render={({ field }) => (
            <AnimatedAmountInput 
              value={field.value} 
              onChange={field.onChange} 
              autoFocus 
            />
          )}
        />
      </FormField>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        {/* Fecha */}
        <FormField label="Fecha" error={errors.date?.message} required>
          <Input type="date" {...register("date")} />
        </FormField>

        {/* Categoría */}
        <FormField label="Categoría" error={errors.category?.message} required>
          <Select
            options={CATEGORY_OPTIONS}
            placeholder="Selecciona..."
            {...register("category")}
          />
        </FormField>
      </div>

      {/* Descripción */}
      <FormField label="Descripción" error={errors.description?.message} required>
        <Input 
          placeholder="Ej: Sueldo mensual..." 
          {...register("description")} 
        />
      </FormField>

      <Button type="submit" className="w-full mt-1 cursor-pointer" disabled={isPending}>
        {isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Guardando...
          </>
        ) : (
          "Guardar Ingreso"
        )}
      </Button>
    </form>
  );
}
