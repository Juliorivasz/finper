"use client";

import { useState } from "react";
import { CalendarIcon, X, RotateCcw } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface RangeDateFilterProps {
  mode?: "range";
  dateRange: { from: Date | undefined; to: Date | undefined };
  onDateRangeChange: (range: { from: Date | undefined; to: Date | undefined }) => void;
  onClear: () => void;
  isActive?: boolean;
  clearLabel?: string;
}

interface SingleDateFilterProps {
  mode: "single";
  selectedDate: Date;
  onDateChange: (date: Date | undefined) => void;
  onClear: () => void;
  isActive: boolean;
  clearLabel?: string;
  headerTitle?: string;
}

export type MobileDateFilterButtonProps = (RangeDateFilterProps | SingleDateFilterProps) & {
  className?: string;
};

/**
 * Botón táctil de filtro de fecha para esquina superior derecha en mobile (< md).
 * Muestra únicamente el ícono de calendario con estética refinada, indicador de filtro activo,
 * botón de limpieza rápida en 1 toque y acciones de limpiar/aplicar dentro del popover.
 */
export function MobileDateFilterButton(props: MobileDateFilterButtonProps) {
  const [open, setOpen] = useState(false);

  const isSingle = props.mode === "single";
  const isActive = isSingle
    ? props.isActive
    : props.isActive !== undefined
    ? props.isActive
    : Boolean(props.dateRange.from || props.dateRange.to);

  const clearLabel = props.clearLabel || (isSingle ? "Volver a hoy" : "Limpiar");

  const activeRangeSummary = (() => {
    if (isSingle) {
      return format(props.selectedDate, "dd MMM yyyy", { locale: es });
    }
    const { from, to } = props.dateRange;
    if (from && to) {
      return `${format(from, "dd/MM/yy", { locale: es })} - ${format(to, "dd/MM/yy", { locale: es })}`;
    }
    if (from) {
      return format(from, "dd/MM/yyyy", { locale: es });
    }
    return "Sin filtro activo";
  })();

  const handleClear = () => {
    props.onClear();
    setOpen(false);
  };

  return (
    <div className={cn("md:hidden flex items-center gap-1.5 shrink-0", props.className)}>
      {/* Botón rápido para limpiar filtro en 1 toque sin abrir el calendario */}
      {isActive && (
        <button
          type="button"
          onClick={props.onClear}
          className="h-10 w-10 rounded-xl bg-muted/60 hover:bg-red-500/10 text-muted-foreground hover:text-red-500 border border-border/80 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          aria-label="Limpiar filtro de fecha"
          title={clearLabel}
        >
          <X className="w-4 h-4" />
        </button>
      )}

      {/* Botón principal de ícono de calendario */}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              "relative h-11 w-11 rounded-xl border flex items-center justify-center transition-all cursor-pointer shrink-0 shadow-2xs",
              isActive
                ? "bg-primary/10 border-primary/40 text-primary shadow-primary/10"
                : "bg-card border-border text-foreground hover:bg-muted/60"
            )}
            aria-label="Filtrar por fecha"
            title={isActive ? activeRangeSummary : "Filtrar por fecha"}
          >
            <CalendarIcon className="w-5 h-5" />
            {isActive && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-primary ring-2 ring-background" />
            )}
          </button>
        </PopoverTrigger>

        <PopoverContent
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className="w-auto p-0 max-w-[calc(100vw-24px)] z-[65] overflow-hidden"
        >
          {/* Cabecera del popover */}
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 border-b border-border bg-muted/20">
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {isSingle ? props.headerTitle || "Fecha de corte" : "Filtrar por fecha"}
              </span>
              <span className="text-xs font-medium text-foreground truncate">
                {activeRangeSummary}
              </span>
            </div>
            {isActive && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClear}
                className="h-7 px-2 text-xs text-red-500 hover:text-red-500 hover:bg-red-500/10 gap-1 shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                {clearLabel}
              </Button>
            )}
          </div>

          {/* Calendario */}
          {isSingle ? (
            <Calendar
              mode="single"
              selected={props.selectedDate}
              onSelect={(date: Date | undefined) => {
                props.onDateChange(date);
                if (date) setOpen(false);
              }}
              numberOfMonths={1}
            />
          ) : (
            <Calendar
              mode="range"
              selected={{
                from: props.dateRange.from,
                to: props.dateRange.to,
              }}
              onSelect={(range: any) =>
                props.onDateRangeChange({ from: range?.from, to: range?.to })
              }
              numberOfMonths={1}
            />
          )}

          {/* Footer de acciones rápidas */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 border-t border-border bg-muted/15">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!isActive}
              onClick={handleClear}
              className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="w-3.5 h-3.5 mr-1" />
              {clearLabel}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setOpen(false)}
              className="h-8 px-3 text-xs cursor-pointer"
            >
              Listo
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
