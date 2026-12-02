import { DebtList } from "@/features/debts/components/DebtList";

export default function DebtsPage() {
  return (
    <div className="max-w-6xl mx-auto space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <DebtList />
    </div>
  );
}
