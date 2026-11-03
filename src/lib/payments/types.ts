/*
 * Capstone payment gateway interface (mock-first).
 * Real keys stay in Vercel env (test mode). No live charges in demo.
 * Supported later: PayMongo (GCash/Maya/cards), Xendit (GCash/Maya/7-Eleven).
 */

export type PayMethod = "Cash" | "GCash" | "Maya" | "Card" | "Credit" | "Cheque";
export type PayStatus = "pending" | "paid" | "failed" | "cancelled";

export interface PaymentIntent {
  id: string;
  method: PayMethod;
  amount: number;
  currency: "PHP";
  status: PayStatus;
  receiptNumber?: number;
  providerRef?: string;
  checkoutUrl?: string;
}

export interface PaymentProvider {
  name: string;
  createIntent(args: { amount: number; receiptNumber?: number; buyerName?: string }): Promise<PaymentIntent>;
  verifyIntent(id: string): Promise<PaymentIntent>;
}
