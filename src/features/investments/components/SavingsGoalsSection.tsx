"use client";

import { useState } from "react";
import {
  Target,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  CalendarClock,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/currency/ratesService";
import { Currency } from "@/lib/currency/types";
import { cn, parseLocalDate } from "@/lib/utils";
import {
  GOAL_CATEGORY_CONFIG,
  GOAL_TRACKING_LABELS,
  ProcessedInvestment,
  ProcessedSavingsGoal,
  SavingsGoal,
} from "../types";
import {
  useDeleteSavingsGoal,
  useUpsertSavingsGoal,
} from "../hooks/useSavingsGoals";
import { SavingsGoalFormDialog } from "./SavingsGoalFormDialog";

interface SavingsGoalsSectionProps {
  goals: ProcessedSavingsGoal[];
  investments: ProcessedInvestment[];
  tableMissing?: boolean;
}

export function SavingsGoalsSection({
  goals,
  investments,
  tableMissing = false,
}: SavingsGoalsSectionProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);

  const { mutate: deleteGoal } = useDeleteSavingsGoal();
  const { mutate: upsertGoal } = useUpsertSavingsGoal();

  const handleOpenCreate = () => {
    if (tableMissing) {
      toast.info("Aplica la migración SQL de metas en Supabase para guardar objetivos.");
      return;
    }
    setEditingGoal(null);
    setFormOpen(true);
  };

  const handleEdit = (goal: ProcessedSavingsGoal) => {
    setEditingGoal(goal);
    setFormOpen(true);
  };

  const handleToggleCompleted = (goal: ProcessedSavingsGoal) => {
    const nextStatus = goal.status === "completed" ? "active" : "completed";
    upsertGoal(
      {
        id: goal.id,
        name: goal.name,
        category: goal.category,
        target_amount: Number(goal.target_amount),
        currency: (goal.currency as Currency) || "USD",
        tracking_mode: goal.tracking_mode,
        linked_investment_id: goal.linked_investment_id,
        manual_amount: Number(goal.manual_amount) || 0,
        target_date: goal.target_date,
        status: nextStatus,
        notes: goal.notes,
      },
      {
        onSuccess: () =>
          toast.success(
            nextStatus === "completed" ? "¡Meta marcada como cumplida!" : "Meta reactivada"
          ),
        onError: (err) => toast.error(err.message),
      }
    );
  };

  const handleDelete = (id: string) => {
    deleteGoal(id, {
      onSuccess: () => toast.success("Meta eliminada"),
      onError: (err) => toast.error(err.message),
    });
  };

  return (
    <>
      <Card className="bg-card border-border shadow-sm overflow-x-hidden">
        <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
              <Target className="w-4 h-4 text-primary shrink-0" />
              Metas de Ahorro
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">
              Objetivos vinculados en vivo a tus ahorros, cartera o posiciones específicas.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleOpenCreate}
            className="h-9 px-3 text-xs gap-1.5 shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Nueva meta
          </Button>
        </CardHeader>

        <CardContent>
          {goals.length === 0 ? (
            <div className="p-4 rounded-xl border border-dashed border-border/80 bg-muted/10 text-center space-y-1">
              <p className="text-xs font-medium text-foreground">
                Aún no definiste metas de ahorro
              </p>
              <p className="text-[11px] text-muted-foreground">
                Creá objetivos en USD o ARS (ej. Fondo de emergencia, Viaje, Auto) y medí tu avance automático.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {goals.map((goal) => {
                const curr = (goal.currency as Currency) || "USD";
                const catCfg = GOAL_CATEGORY_CONFIG[goal.category] || GOAL_CATEGORY_CONFIG.other;
                const sourceLabel =
                  goal.tracking_mode === "investment" && goal.linkedInvestmentName
                    ? `Vinculada: ${goal.linkedInvestmentName}`
                    : GOAL_TRACKING_LABELS[goal.tracking_mode];

                return (
                  <div
                    key={goal.id}
                    className={cn(
                      "p-3.5 rounded-xl border space-y-2.5 transition-colors min-w-0",
                      goal.isReached
                        ? "bg-emerald-500/5 border-emerald-500/35"
                        : "bg-muted/10 border-border/70"
                    )}
                  >
                    {/* Header de la Meta */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm">{catCfg.emoji}</span>
                          <span className="font-semibold text-sm text-foreground truncate">
                            {goal.name}
                          </span>
                          {goal.isReached && (
                            <Badge variant="success" size="sm" className="text-[10px]">
                              Cumplida
                            </Badge>
                          )}
                        </div>
                        <span className="text-[11px] text-muted-foreground block truncate mt-0.5">
                          {sourceLabel}
                        </span>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleToggleCompleted(goal)}
                          className={cn(
                            "h-8 w-8 cursor-pointer",
                            goal.status === "completed"
                              ? "text-emerald-500"
                              : "text-muted-foreground hover:text-emerald-500"
                          )}
                          title={
                            goal.status === "completed"
                              ? "Reactivar meta"
                              : "Marcar como cumplida"
                          }
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(goal)}
                          className="h-8 w-8 text-muted-foreground hover:text-foreground cursor-pointer"
                          title="Editar meta"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(goal.id)}
                          className="h-8 w-8 text-muted-foreground hover:text-red-500 cursor-pointer"
                          title="Eliminar meta"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>

                    {/* Montos y Barra de Progreso */}
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-bold text-foreground truncate">
                          {formatMoney(goal.currentAmountNative, curr)}{" "}
                          <span className="font-normal text-muted-foreground">
                            de {formatMoney(goal.target_amount, curr)}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "font-bold shrink-0 tabular-nums",
                            goal.isReached ? "text-emerald-500" : "text-primary"
                          )}
                        >
                          {goal.progressPct}%
                        </span>
                      </div>

                      <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-500",
                            goal.isReached ? "bg-emerald-500" : "bg-primary"
                          )}
                          style={{ width: `${Math.min(100, goal.progressPct)}%` }}
                        />
                      </div>
                    </div>

                    {/* Pie informativo: faltante, cuota mensual necesaria o ritmo estimado */}
                    {!goal.isReached && (
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-muted-foreground pt-1 border-t border-border/50">
                        <span>
                          Faltan:{" "}
                          <strong className="text-foreground">
                            {formatMoney(goal.remainingNative, curr)}
                          </strong>
                        </span>

                        {goal.requiredMonthlyNative && goal.target_date ? (
                          <span className="flex items-center gap-1">
                            <CalendarClock className="w-3 h-3 shrink-0" />
                            {formatMoney(goal.requiredMonthlyNative, curr)}/mes hasta{" "}
                            {parseLocalDate(goal.target_date).toLocaleDateString("es-AR", {
                              month: "short",
                              year: "2-digit",
                            })}
                          </span>
                        ) : goal.estimatedMonthsAtCurrentPace ? (
                          <span className="flex items-center gap-1 text-emerald-500">
                            <TrendingUp className="w-3 h-3 shrink-0" />
                            ~{goal.estimatedMonthsAtCurrentPace} mes(es) a tu ritmo actual
                          </span>
                        ) : null}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <SavingsGoalFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        goalToEdit={editingGoal}
        investments={investments}
      />
    </>
  );
}
