import type { PaymentIntent, PaymentProvider } from "./types";

/**
 * Mock provider for demo + capstone defense.
 * Mimics PayMongo/Xendit shape without network calls or secrets.
 * Swap with real provider behind the same interface when test keys are approved.
 */
const store = new Map<string, PaymentIntent>();

export const mockPaymentProvider: PaymentProvider = {
  name: "mock-paymongo-xendit",
  async createIntent({ amount, receiptNumber, buyerName }) {
    const id = `mock_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const intent: PaymentIntent = {
      id,
      method: "GCash",
      amount,
      currency: "PHP",
      status: "pending",
      receiptNumber,
      providerRef: `MOCK-${receiptNumber || "walkin"}-${buyerName || "buyer"}`,
      checkoutUrl: undefined,
    };
    store.set(id, intent);
    return intent;
  },
  async verifyIntent(id) {
    const cur = store.get(id);
    if (!cur) return { id, method: "GCash", amount: 0, currency: "PHP", status: "failed" };
    // Demo: first verify marks paid (real provider would poll webhook).
    const paid: PaymentIntent = { ...cur, status: "paid" };
    store.set(id, paid);
    return paid;
  },
};
