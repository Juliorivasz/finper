import { Trash2, Repeat } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table"
import { formatCurrency, parseLocalDate } from "@/lib/utils"
import { formatMoney } from "@/lib/currency/ratesService"

interface ExpenseTableProps {
  expenses: any[]
  onSelectExpense: (expense: any) => void
  onDeleteExpense: (id: string) => void
}

export function ExpenseTable({
  expenses,
  onSelectExpense,
  onDeleteExpense,
}: ExpenseTableProps) {
  return (
    <div className="hidden md:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-6 py-4">Fecha</TableHead>
            <TableHead className="px-6 py-4">Categoría</TableHead>
            <TableHead className="px-6 py-4">Descripción</TableHead>
            <TableHead className="px-6 py-4 text-right">Monto</TableHead>
            <TableHead className="px-6 py-4 text-center w-24">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {expenses.map((expense) => (
            <TableRow
              key={expense.id}
              className="cursor-pointer group"
              onClick={() => onSelectExpense(expense)}
            >
              <TableCell className="px-6 py-4 whitespace-nowrap text-sm">
                {parseLocalDate(expense.date).toLocaleDateString()}
              </TableCell>
              <TableCell className="px-6 py-4 font-medium text-sm">
                <div className="flex items-center gap-2">
                  <span>{expense.categories?.name || "Categoría general"}</span>
                  {expense.is_recurring && (
                    <Badge variant="muted" size="sm" className="gap-1 font-normal text-[10px] text-muted-foreground">
                      <Repeat className="w-2.5 h-2.5 text-primary" />
                      Fijo
                    </Badge>
                  )}
                </div>
              </TableCell>
              <TableCell className="px-6 py-4 text-muted-foreground max-w-[200px] truncate">
                {expense.description || "-"}
              </TableCell>
              <TableCell className="px-6 py-4 text-right">
                {expense.currency && expense.currency !== "ARS" ? (
                  <div className="flex flex-col items-end">
                    <span className="font-bold text-foreground text-sm">
                      {formatMoney(expense.amount, expense.currency)}
                    </span>
                    <span className="text-[11px] text-muted-foreground font-normal">
                      ≈ ${formatCurrency(expense.amount_ars ?? (expense.amount * (expense.exchange_rate || 1)))}
                    </span>
                  </div>
                ) : (
                  <span className="font-bold text-foreground text-sm">
                    ${formatCurrency(expense.amount)}
                  </span>
                )}
              </TableCell>
              <TableCell
                className="px-6 py-4 text-center"
                onClick={(e) => e.stopPropagation()}
              >
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                  onClick={() => onDeleteExpense(expense.id)}
                >
                  <Trash2 className="h-4 w-4" />
                  <span className="sr-only">Eliminar</span>
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
