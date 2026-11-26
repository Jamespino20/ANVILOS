/*
 * BIR EIS-ready helpers (capstone slice — NOT accredited).
 * Enforces: TIN format, SI/DR required for SalePO, sequential gapless check helper.
 * Real EIS submission + BIR CAS permit + accredited printer are out of scope for the demo.
 */

export function normalizeTin(tin?: string | null): string {
  return (tin || "").replace(/[^0-9]/g, "");
}

export function isValidTin(tin?: string | null): boolean {
  const d = normalizeTin(tin);
  // BIR TIN: 9 digits (individual) or 12 digits (with branch code), dashes optional in UI
  return d.length === 9 || d.length === 12;
}

export function formatTin(tin?: string | null): string {
  const d = normalizeTin(tin);
  if (d.length === 9) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  if (d.length === 12) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6, 9)}-${d.slice(9)}`;
  return tin || "";
}

export type BirCheck = { ok: boolean; errors: string[] };

export function validateSaleForBir(input: {
  transactionType: string;
  tin?: string | null;
  salesInvoiceNumber?: string | null;
  deliveryReceiptNumber?: string | null;
}): BirCheck {
  const errors: string[] = [];
  if (input.transactionType === "SalePO") {
    if (!input.salesInvoiceNumber) errors.push("Sales Invoice # is required for P.O. sales (BIR SI rule).");
    if (!input.deliveryReceiptNumber) errors.push("Delivery Receipt # is required for P.O. sales (BIR DR rule).");
  }
  if (input.tin && !isValidTin(input.tin)) {
    errors.push("TIN must be 9 or 12 digits (dashes allowed).");
  }
  return { ok: errors.length === 0, errors };
}

/** Gapless sequential check for receipts/series (EIS audit posture). */
export function findGaps(numbers: number[]): number[] {
  if (!numbers.length) return [];
  const sorted = [...new Set(numbers)].sort((a, b) => a - b);
  const gaps: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    for (let n = sorted[i - 1] + 1; n < sorted[i]; n++) gaps.push(n);
  }
  return gaps;
}

/** 2307 Part III quarter total = 1st + 2nd + 3rd month. */
export function lineTotal(l: {
  month1?: number | string | null;
  month2?: number | string | null;
  month3?: number | string | null;
}) {
  return Number(l.month1 || 0) + Number(l.month2 || 0) + Number(l.month3 || 0);
}
