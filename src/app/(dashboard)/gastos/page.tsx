import { ExpenseList } from "@/features/expenses/components/ExpenseList";

export default function ExpensesPage() {
  return (
    <div className="max-w-6xl mx-auto space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <ExpenseList />
    </div>
  );
}
