/**
 * @fileoverview BIR Form 2307 facsimile PDF — Certificate of Creditable Tax
 * Withheld at Source. Layout mirrors public/2307 Jan 2018 ENCS v3.xlsx
 * (header blocks, Part I/II/III, totals, perjury + signature lines).
 * System copy for review — verify against the official BIR form before filing.
 */

import { jsPDF } from "jspdf";
import { formatTin } from "@/lib/bir";

export type BirPdfLine = {
  description: string;
  atcCode?: string | null;
  amount: number | string;
  taxRate: number | string;
  taxWithheld: number | string;
};

export type BirPdfForm = {
  id: number;
  formType: string;
  periodStart: string | Date;
  periodEnd: string;
  status: string;
  grossSales: number | string;
  vatPayable: number | string;
  taxDue: number | string;
  payeeName?: string | null;
  payeeTin?: string | null;
  payeeAddress?: string | null;
  payorName?: string | null;
  payorTin?: string | null;
  payorAddress?: string | null;
  remarks?: string | null;
  preparedBy?: { sellerName: string } | null;
  reviewedBy?: { sellerName: string } | null;
  lines?: BirPdfLine[];
};

const money = (v: number | string | null | undefined) =>
  Number(v || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const dstr = (d: string | Date) =>
  new Date(d).toLocaleDateString("en-PH", {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  });

export function downloadBirFormPdf(form: BirPdfForm) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pw = 210;
  const l = 14;
  const r = pw - 14;
  const w = r - l;
  let y = 14;

  const rule = () => {
    doc.setDrawColor(14, 33, 44);
    doc.setLineWidth(0.4);
    doc.line(l, y, r, y);
    y += 5;
  };
  const label = (t: string) => {
    doc.setFont("courier", "bold");
    doc.setFontSize(8);
    doc.setTextColor(100);
    doc.text(t.toUpperCase(), l, y);
    y += 4.5;
  };
  const field = (k: string, v: string) => {
    doc.setFont("courier", "bold");
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(k, l, y);
    doc.setFont("courier", "normal");
    doc.setTextColor(0);
    doc.text(v || "—", l + 42, y);
    y += 5.5;
  };

  // Header
  doc.setFont("courier", "bold");
  doc.setFontSize(11);
  doc.setTextColor(0);
  doc.text("Republic of the Philippines", pw / 2, y, { align: "center" });
  y += 5;
  doc.text("Department of Finance", pw / 2, y, { align: "center" });
  y += 5;
  doc.text("Bureau of Internal Revenue", pw / 2, y, { align: "center" });
  y += 7;
  doc.setFontSize(13);
  doc.text("Certificate of Creditable Tax Withheld at Source", pw / 2, y, {
    align: "center",
  });
  y += 6;
  doc.setFontSize(10);
  doc.text(`BIR Form No. 2307  •  HELM Filing #${form.id} [${form.status}]`, pw / 2, y, {
    align: "center",
  });
  y += 4;
  doc.setFontSize(9);
  doc.text(
    `For the Period  From ${dstr(form.periodStart)}  To ${dstr(form.periodEnd)}`,
    pw / 2,
    y,
    { align: "center" },
  );
  y += 6;

  // Part I — Payee
  rule();
  label("Part I – Payee Information");
  field("Payee Name", form.payeeName || "");
  field("TIN", formatTin(form.payeeTin || undefined) || "");
  field("Registered Address", form.payeeAddress || "");

  // Part II — Payor
  rule();
  label("Part II – Payor Information (CWL)");
  field("Payor Name", form.payorName || "");
  field("TIN", formatTin(form.payorTin || undefined) || "");
  field("Registered Address", form.payorAddress || "");

  // Part III — lines
  rule();
  label("Part III – Details of Monthly Income Payments and Taxes Withheld");
  const cols = [l, l + 92, l + 118, l + 140, l + 158];
  doc.setFont("courier", "bold");
  doc.setFontSize(8);
  doc.setTextColor(100);
  doc.text("NATURE OF INCOME PAYMENT", cols[0], y);
  doc.text("ATC", cols[1], y);
  doc.text("AMOUNT", cols[2], y, { align: "right" });
  doc.text("RATE%", cols[3], y, { align: "right" });
  doc.text("WITHHELD", cols[4], y, { align: "right" });
  y += 4;
  doc.setFont("courier", "normal");
  doc.setTextColor(0);
  const lines = form.lines || [];
  if (lines.length === 0) {
    doc.setFontSize(9);
    doc.text("— no income lines recorded —", l, y);
    y += 5.5;
  }
  let totAmt = 0;
  let totWh = 0;
  for (const ln of lines) {
    if (y > 250) {
      doc.addPage();
      y = 14;
    }
    const amt = Number(ln.amount || 0);
    const wh = Number(ln.taxWithheld || 0);
    totAmt += amt;
    totWh += wh;
    doc.setFontSize(9);
    const desc =
      ln.description.length > 52 ? ln.description.slice(0, 52) + "…" : ln.description;
    doc.text(desc, cols[0], y);
    doc.text(String(ln.atcCode || "—"), cols[1], y);
    doc.text(money(amt), cols[2], y, { align: "right" });
    doc.text(String(ln.taxRate ?? ""), cols[3], y, { align: "right" });
    doc.text(money(wh), cols[4], y, { align: "right" });
    y += 5.5;
  }
  doc.setFont("courier", "bold");
  doc.text("TOTAL", cols[0], y);
  doc.text(money(totAmt), cols[2], y, { align: "right" });
  doc.text(money(totWh), cols[4], y, { align: "right" });
  y += 7;

  // Summary
  rule();
  label("Filing Summary");
  field("Gross Sales", money(form.grossSales));
  field("VAT Payable", money(form.vatPayable));
  field("Tax Due", money(form.taxDue));
  if (form.remarks) field("Remarks", form.remarks);
  field("Prepared By", form.preparedBy?.sellerName || "—");
  field("Reviewed By", form.reviewedBy?.sellerName || "—");

  // Perjury + signatures
  rule();
  doc.setFont("courier", "normal");
  doc.setFontSize(8);
  doc.setTextColor(60);
  const decl =
    "We declare under the penalties of perjury that this certificate has been made in good faith, " +
    "verified by us, and to the best of our knowledge and belief, is true and correct pursuant to the " +
    "provisions of the National Internal Revenue Code, as amended, and the regulations issued thereunder.";
  const wrapped = doc.splitTextToSize(decl, w);
  doc.text(wrapped, l, y);
  y += wrapped.length * 4 + 8;
  if (y > 245) {
    doc.addPage();
    y = 20;
  }
  doc.setFontSize(9);
  doc.setTextColor(0);
  doc.text("Payor / Authorized Representative:", l, y);
  y += 10;
  doc.line(l, y, l + 80, y);
  y += 4;
  doc.setFontSize(8);
  doc.setTextColor(100);
  doc.text("Signature over printed name, title & TIN", l, y);
  y += 8;
  doc.setFontSize(9);
  doc.setTextColor(0);
  doc.text("Conforme (Payee):", l, y);
  y += 10;
  doc.line(l, y, l + 80, y);
  y += 4;
  doc.setFontSize(8);
  doc.setTextColor(100);
  doc.text("Signature over printed name, title & TIN", l, y);
  y += 10;

  doc.setFontSize(7);
  doc.setTextColor(140);
  doc.text(
    `Generated by HELM for review on ${new Date().toLocaleString("en-PH")} — verify against official BIR Form 2307 before filing.`,
    pw / 2,
    292,
    { align: "center" },
  );

  doc.save(
    `BIR-2307-${form.id}-${new Date(form.periodStart).toISOString().slice(0, 7)}.pdf`,
  );
}
