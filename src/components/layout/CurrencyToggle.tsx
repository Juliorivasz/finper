"use client";

import { useCurrencyStore } from "@/lib/currency/useCurrencyStore";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CurrencyToggle({ className }: { className?: string }) {
  const { displayCurrency, setDisplayCurrency } = useCurrencyStore();

  return (
    <div
      className={cn(
        "inline-flex items-center p-0.5 bg-muted/50 rounded-lg border border-border select-none",
        className
      )}
    >
      <button
        type="button"
        onClick={() => setDisplayCurrency("ARS")}
        className={cn(
          "px-2.5 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer",
          displayCurrency === "ARS"
            ? "bg-background text-foreground shadow-xs border border-border/80"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        ARS $
      </button>
      <button
        type="button"
        onClick={() => setDisplayCurrency("USD")}
        className={cn(
          "px-2.5 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer",
          displayCurrency === "USD"
            ? "bg-background text-foreground shadow-xs border border-border/80"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        USD US$
      </button>
    </div>
  );
}
