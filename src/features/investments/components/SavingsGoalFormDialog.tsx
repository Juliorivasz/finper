"use client";

import { useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Target } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { FormField } from "@/components/ui/form-field";
import { AnimatedAmountInput } from "@/components/ui/animated-amount-input";
import { Currency } from "@/lib/currency/types";
import {
  GOAL_CATEGORY_CONFIG,
  GOAL_TRACKING_LABELS,
  ProcessedInvestment,
  SavingsGoal,
  SavingsGoalCategory,
  SavingsGoalTrackingMode,
} from "../types";
import {
  savingsGoalSchema,
  SavingsGoalFormValues,
} from "../schemas/savingsGoalSchema";
import { useUpsertSavingsGoal } from "../hooks/useSavingsGoals";

interface SavingsGoalFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goalToEdit?: SavingsGoal | null;
  investments: ProcessedInvestment[];
}

const CATEGORY_OPTIONS = Object.entries(GOAL_CATEGORY_CONFIG).map(([value, cfg]) => ({
  value,
  label: `${cfg.emoji} ${cfg.label}`,
}));

const CURRENCY_OPTIONS = [
  { value: "USD", label: "USD (Dólares)" },
  { value: "ARS", label: "ARS (Pesos)" },
  { value: "USDT", label: "USDT" },
  { value: "USDC", label: "USDC" },
];

const TRACKING_OPTIONS = Object.entries(GOAL_TRACKING_LABELS).map(([value, label]) => ({
  value,
  label,
}));

export function SavingsGoalFormDialog({
  open,
  onOpenChange,
  goalToEdit,
  investments,
}: SavingsGoalFormDialogProps) {
  const { mutate: upsertGoal, isPending } = useUpsertSavingsGoal();

  const activeInvOptions = [
    { value: "", label: "Selecciona una posición..." },
    ...investments
      .filter((i) => i.status === "active")
      .map((i) => ({
        value: i.id,
        label: `${i.name} (${i.currency})`,
      })),
  ];

  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    formState: { errors },
  } = useForm<SavingsGoalFormValues>({
    resolver: zodResolver(savingsGoalSchema) as any,
    defaultValues: {
      name: "",
      category: "emergency",
      target_amount: "" as unknown as number,
      currency: "USD",
      tracking_mode: "all_savings",
      linked_investment_id: "",
      manual_amount: 0,
      target_date: "",
      notes: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    if (goalToEdit) {
      reset({
        name: goalToEdit.name,
        category: goalToEdit.category,
        target_amount: Number(goalToEdit.target_amount),
        currency: (goalToEdit.currency as Currency) || "USD",
        tracking_mode: goalToEdit.tracking_mode,
        linked_investment_id: goalToEdit.linked_investment_id || "",
        manual_amount: Number(goalToEdit.manual_amount) || 0,
        target_date: goalToEdit.target_date || "",
        notes: goalToEdit.notes || "",
      });
    } else {
      reset({
        name: "",
        category: "emergency",
        target_amount: "" as unknown as number,
        currency: "USD",
        tracking_mode: "all_savings",
        linked_investment_id: "",
        manual_amount: 0,
        target_date: "",
        notes: "",
      });
    }
  }, [open, goalToEdit, reset]);

  const trackingMode = watch("tracking_mode") as SavingsGoalTrackingMode;

  const onSubmit = (data: SavingsGoalFormValues) => {
    if (data.tracking_mode === "investment" && !data.linked_investment_id) {
      toast.error("Selecciona la inversión que alimentará esta meta");
      return;
    }

    upsertGoal(
      {
        id: goalToEdit?.id,
        name: data.name,
        category: data.category as SavingsGoalCategory,
        target_amount: Number(data.target_amount),
        currency: data.currency as Currency,
        tracking_mode: data.tracking_mode,
        linked_investment_id:
          data.tracking_mode === "investment" ? data.linked_investment_id : null,
        manual_amount: data.tracking_mode === "manual" ? Number(data.manual_amount) || 0 : 0,
        target_date: data.target_date || null,
        status: goalToEdit?.status || "active",
        notes: data.notes || null,
      },
      {
        onSuccess: () => {
          toast.success(goalToEdit ? "Meta actualizada" : "Meta de ahorro creada");
          onOpenChange(false);
        },
        onError: (err) => {
          toast.error(`Error al guardar meta: ${err.message}`);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md overflow-x-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Target className="w-4 h-4 text-primary" />
            {goalToEdit ? "Editar Meta de Ahorro" : "Nueva Meta de Ahorro"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <FormField label="Nombre de la meta" error={errors.name?.message} required>
              <Input placeholder="Ej: Fondo de emergencia" {...register("name")} />
            </FormField>
            <FormField label="Categoría" error={errors.category?.message}>
              <Select options={CATEGORY_OPTIONS} {...register("category")} />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <FormField label="Moneda objetivo" error={errors.currency?.message} required>
              <Select options={CURRENCY_OPTIONS} {...register("currency")} />
            </FormField>
            <FormField label="Fecha límite" hint="Opc.">
              <Input type="date" {...register("target_date")} />
            </FormField>
          </div>

          <FormField label="Monto objetivo" error={errors.target_amount?.message} required>
            <Controller
              name="target_amount"
              control={control}
              render={({ field }) => (
                <AnimatedAmountInput value={field.value} onChange={field.onChange} autoFocus />
              )}
            />
          </FormField>

          <FormField label="Cómo medir el avance">
            <Select options={TRACKING_OPTIONS} {...register("tracking_mode")} />
          </FormField>

          {trackingMode === "investment" && (
            <FormField label="Posición vinculada" required>
              <Select options={activeInvOptions} {...register("linked_investment_id")} />
            </FormField>
          )}

          {trackingMode === "manual" && (
            <FormField label="Ahorro acumulado actual" error={errors.manual_amount?.message}>
              <Input
                type="number"
                step="any"
                min="0"
                placeholder="0.00"
                {...register("manual_amount", { valueAsNumber: true })}
              />
            </FormField>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="cursor-pointer"
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending} className="cursor-pointer">
              {isPending && <Loader2 className="w-4 h-4 animate-spin mr-1.5" />}
              {goalToEdit ? "Guardar cambios" : "Crear meta"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
