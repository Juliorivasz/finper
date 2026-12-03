import { useMemo } from "react";
import { useGetExpenses } from "@/features/expenses/hooks/useExpenses";
import { useGetIncomes } from "@/features/incomes/hooks/useIncomes";
import { useGetDebts } from "@/features/debts/hooks/useDebts";
import { useGetInvestments } from "@/features/investments/hooks/useInvestments";
import { parseLocalDate } from "@/lib/utils";
import { resolveDebtPaymentCurrencyInfo } from "@/lib/currency/ratesService";

export function useBalance() {
  const { data: expenses, isLoading: isExpensesLoading } = useGetExpenses();
  const { data: incomes, isLoading: isIncomesLoading } = useGetIncomes();
  const { data: debts, isLoading: isDebtsLoading } = useGetDebts();
  const { data: investments, isLoading: isInvestmentsLoading } = useGetInvestments();

  return useMemo(() => {
    let gastosMes = 0;
    let ingresosMes = 0;
    let pagosEmitidosMes = 0;
    let pagosRecibidosMes = 0;
    let aportesInversionMes = 0;
    let rescatesInversionMes = 0;
    
    
    const allMovimientos: any[] = [];
    if (expenses) {
      expenses.forEach(e => {
        allMovimientos.push({ ...e, movType: 'expense', movName: (e as any).categories?.name || 'Gasto' });
      });
    }
    if (incomes) {
      incomes.forEach(i => {
        allMovimientos.push({ ...i, movType: 'income', movName: 'Ingreso' });
      });
    }
    if (debts) {
      debts.forEach(d => {
        if (d.debt_payments) {
          d.debt_payments.forEach(p => {
            const isCharge = p.movement_type === 'charge';
            const resolved = resolveDebtPaymentCurrencyInfo(p, d);
            if (isCharge) {
              allMovimientos.push({
                ...p,
                currency: resolved.currency,
                exchange_rate: resolved.exchangeRate,
                amount_ars: resolved.amountArs,
                movType: 'debt_charge',
                movName: 'Consumo / Cargo',
                description: p.description || d.description,
              });
            } else {
              allMovimientos.push({
                ...p,
                currency: resolved.currency,
                exchange_rate: resolved.exchangeRate,
                amount_ars: resolved.amountArs,
                movType: d.type === 'payable' ? 'debt_pay' : 'debt_collect',
                movName: d.type === 'payable' ? 'Abono emitido' : 'Abono recibido',
                description: p.description || d.description,
              });
            }
          });
        }
      });
    }
    if (investments) {
      investments.forEach(inv => {
        if (inv.investment_transactions) {
          inv.investment_transactions.forEach(tx => {
            if (tx.type === 'valuation' || !tx.affects_balance) return;
            const movType =
              tx.type === 'buy'
                ? 'investment_buy'
                : tx.type === 'sell'
                ? 'investment_sell'
                : 'investment_yield';
            const movName =
              tx.type === 'buy'
                ? inv.category === 'savings'
                  ? 'Aporte a ahorro'
                  : 'Aporte a inversión'
                : tx.type === 'sell'
                ? 'Rescate inversión'
                : 'Rendimiento acreditado';
            allMovimientos.push({
              ...tx,
              movType,
              movName,
              description: tx.notes ? `${inv.name} · ${tx.notes}` : inv.name,
            });
          });
        }
      });
    }
    allMovimientos.sort((a, b) => {
      const dateDiff = new Date(b.date).getTime() - new Date(a.date).getTime();
      if (dateDiff === 0) {
        const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
        const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
        return timeB - timeA;
      }
      return dateDiff;
    });
    const movimientos = allMovimientos.slice(0, 6);

    
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    if (expenses) {
      expenses.forEach(exp => {
        const expDate = parseLocalDate(exp.date);
        const amountInArs = exp.amount_ars !== undefined && exp.amount_ars !== null 
          ? Number(exp.amount_ars) 
          : (Number(exp.amount) * (Number(exp.exchange_rate) || 1));

        if (expDate.getMonth() === currentMonth && expDate.getFullYear() === currentYear) {
          gastosMes += amountInArs;
        }
      });
    }

    if (incomes) {
      incomes.forEach(inc => {
        const incDate = parseLocalDate(inc.date);
        const amountInArs = inc.amount_ars !== undefined && inc.amount_ars !== null 
          ? Number(inc.amount_ars) 
          : (Number(inc.amount) * (Number(inc.exchange_rate) || 1));

        if (incDate.getMonth() === currentMonth && incDate.getFullYear() === currentYear) {
          ingresosMes += amountInArs;
        }
      });
    }

    if (debts) {
      debts.forEach(d => {
        if (d.debt_payments) {
          d.debt_payments.forEach(p => {
            // Los cargos a tarjeta de crédito aumentan la deuda pendiente, NO descuentan saldo en efectivo
            if (p.movement_type === 'charge') return;

            const pDate = parseLocalDate(p.date);
            const { amountArs: amountInArs } = resolveDebtPaymentCurrencyInfo(p, d);

            if (pDate.getMonth() === currentMonth && pDate.getFullYear() === currentYear) {
              if (d.type === 'payable') {
                pagosEmitidosMes += amountInArs;
              } else {
                pagosRecibidosMes += amountInArs;
              }
            }
          });
        }
      });
    }

    if (investments) {
      investments.forEach(inv => {
        if (inv.investment_transactions) {
          inv.investment_transactions.forEach(tx => {
            if (tx.type === 'valuation' || !tx.affects_balance) return;
            const txDate = parseLocalDate(tx.date);
            const amountInArs = Number(tx.amount_ars) || (Number(tx.amount) * (Number(tx.exchange_rate) || 1));
            if (txDate.getMonth() === currentMonth && txDate.getFullYear() === currentYear) {
              if (tx.type === 'buy') {
                aportesInversionMes += amountInArs;
              } else {
                rescatesInversionMes += amountInArs;
              }
            }
          });
        }
      });
    }

    const totalEntradasMes = ingresosMes + pagosRecibidosMes + rescatesInversionMes;
    const totalSalidasMes = gastosMes + pagosEmitidosMes + aportesInversionMes;
    
    let totalGastosHistorico = 0;
    let totalIngresosHistorico = 0;
    let totalPagosEmitidosHistorico = 0;
    let totalPagosRecibidosHistorico = 0;
    let totalAportesInversionHistorico = 0;
    let totalRescatesInversionHistorico = 0;

    if (expenses) expenses.forEach(e => {
      const amountInArs = e.amount_ars !== undefined && e.amount_ars !== null 
        ? Number(e.amount_ars) 
        : (Number(e.amount) * (Number(e.exchange_rate) || 1));
      totalGastosHistorico += amountInArs;
    });

    if (incomes) incomes.forEach(i => {
      const amountInArs = i.amount_ars !== undefined && i.amount_ars !== null 
        ? Number(i.amount_ars) 
        : (Number(i.amount) * (Number(i.exchange_rate) || 1));
      totalIngresosHistorico += amountInArs;
    });

    if (debts) {
      debts.forEach(d => {
        if (d.debt_payments) {
          d.debt_payments.forEach(p => {
            // Los cargos a tarjeta de crédito aumentan la deuda pendiente, NO descuentan saldo en efectivo
            if (p.movement_type === 'charge') return;

            const { amountArs: amountInArs } = resolveDebtPaymentCurrencyInfo(p, d);

            if (d.type === "payable") {
              totalPagosEmitidosHistorico += amountInArs;
            } else {
              totalPagosRecibidosHistorico += amountInArs;
            }
          });
        }
      });
    }

    if (investments) {
      investments.forEach(inv => {
        if (inv.investment_transactions) {
          inv.investment_transactions.forEach(tx => {
            if (tx.type === 'valuation' || !tx.affects_balance) return;
            const amountInArs = Number(tx.amount_ars) || (Number(tx.amount) * (Number(tx.exchange_rate) || 1));
            if (tx.type === 'buy') {
              totalAportesInversionHistorico += amountInArs;
            } else {
              totalRescatesInversionHistorico += amountInArs;
            }
          });
        }
      });
    }

    const totalEntradasHistorico =
      totalIngresosHistorico + totalPagosRecibidosHistorico + totalRescatesInversionHistorico;
    const totalSalidasHistorico =
      totalGastosHistorico + totalPagosEmitidosHistorico + totalAportesInversionHistorico;
    const balanceTotal = totalEntradasHistorico - totalSalidasHistorico;

    return { 
      totalSalidasMes, 
      totalEntradasMes,
      balanceTotal,
      ultimosMovimientos: movimientos,
      allMovimientos,
      gastosMes,
      ingresosMes,
      isLoading: isExpensesLoading || isIncomesLoading || isDebtsLoading || isInvestmentsLoading
    };
  }, [expenses, incomes, debts, investments, isExpensesLoading, isIncomesLoading, isDebtsLoading, isInvestmentsLoading]);
}
