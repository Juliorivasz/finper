"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Currency } from "@/lib/currency/types";
import { DebtModality } from "../types";
import { PaymentForm } from "./PaymentForm";

export interface DebtToPayInfo {
  id: string;
  pendingAmount: number;
  currency?: Currency;
  debtExchangeRate?: number;
  debtModality?: DebtModality;
  debtRateType?: string | null;
  debtType?: "payable" | "receivable";
  dueDate?: string | null;
  installmentAmount?: number;
  currentInstallment?: number;
  paidInstallments?: number;
  totalInstallments?: number;
  allowsCapitalAmortization?: boolean;
}

interface DebtPaymentDialogProps {
  debtToPay: DebtToPayInfo | null;
  onClose: () => void;
}

export function DebtPaymentDialog({
  debtToPay,
  onClose,
}: DebtPaymentDialogProps) {
  const isReceivable = debtToPay?.debtType === "receivable";

  return (
    <Dialog open={!!debtToPay} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[92dvh] overflow-y-auto overflow-x-hidden">
        <DialogHeader>
          <DialogTitle>
            {isReceivable ? "Registrar cobro de deuda" : "Abonar a la deuda"}
          </DialogTitle>
        </DialogHeader>
        {debtToPay && (
          <PaymentForm
            debtId={debtToPay.id}
            maxAmount={debtToPay.pendingAmount}
            currency={debtToPay.currency || "ARS"}
            debtExchangeRate={debtToPay.debtExchangeRate || 1}
            debtModality={debtToPay.debtModality}
            debtRateType={debtToPay.debtRateType}
            debtType={debtToPay.debtType || "payable"}
            dueDate={debtToPay.dueDate}
            installmentAmount={debtToPay.installmentAmount}
            currentInstallment={debtToPay.currentInstallment}
            paidInstallments={debtToPay.paidInstallments}
            totalInstallments={debtToPay.totalInstallments}
            allowsCapitalAmortization={debtToPay.allowsCapitalAmortization}
            onSuccessCallback={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
