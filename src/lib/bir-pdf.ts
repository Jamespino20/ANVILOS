/**
 * @fileoverview BIR Form 2307 facsimile PDF — Certificate of Creditable Tax
 * Withheld at Source, January 2018 (ENCS). Field order, numbering, column
 * geometry, and perjury text follow the official template
 * (public/2307 Jan 2018 ENCS v3.pdf).
 * System copy for review — verify against the official form before filing.
 */

import { jsPDF } from "jspdf";
import { formatTin } from "@/lib/bir";

export type BirPdfLine = {
  description: string;
  atcCode?: string | null;
  section?: string | null;
  month1: number | string;
  month2: number | string;
  month3: number | string;
  taxWithheld: number | string;
};

export type BirPdfForm = {
  id: number;
  formType: string;
  periodStart: string | Date;
  periodEnd: string | Date;
  status: string;
  grossSales: number | string;
  vatPayable: number | string;
  taxDue: number | string;
  payeeName?: string | null;
  payeeTin?: string | null;
  payeeAddress?: string | null;
  payeeZip?: string | null;
  payeeForeignAddress?: string | null;
  payorName?: string | null;
  payorTin?: string | null;
  payorAddress?: string | null;
  payorZip?: string | null;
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

// Official form uses MM/DD/YYYY
const mdY = (d: string | Date) => {
  const x = new Date(d);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(x.getMonth() + 1)}/${p(x.getDate())}/${x.getFullYear()}`;
};

export function downloadBirFormPdf(form: BirPdfForm) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pw = 210;
  const l = 12;
  const r = pw - 12;
  let y = 12;

  const need = (h: number) => {
    if (y + h > 280) {
      doc.addPage();
      y = 14;
    }
  };
  const band = (t: string) => {
    need(9);
    doc.setFillColor(14, 33, 44);
    doc.setTextColor(255);
    doc.setFont("courier", "bold");
    doc.setFontSize(8.5);
    doc.rect(l, y - 3.5, r - l, 6, "F");
    doc.text(t, pw / 2, y + 0.5, { align: "center" });
    y += 7;
    doc.setTextColor(0);
  };
  const label = (t: string) => {
    doc.setFont("courier", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(100);
    doc.text(t, l, y);
    y += 4;
  };
  const val = (t: string) => {
    doc.setFont("courier", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(0);
    const wrapped = doc.splitTextToSize(t || "—", r - l);
    doc.text(wrapped, l, y);
    y += wrapped.length * 4.2 + 1.5;
  };
  /** Numbered official field: "2  Taxpayer Identification Number (TIN)" then value below. */
  const nfield = (no: string, t: string, v: string) => {
    doc.setFont("courier", "bold");
    doc.setFontSize(8);
    doc.setTextColor(100);
    doc.text(`${no}  ${t}`, l, y);
    y += 4;
    val(v);
  };
  /** Unnumbered summary field. */
  const sfield = (t: string, v: string) => {
    doc.setFont("courier", "bold");
    doc.setFontSize(8);
    doc.setTextColor(100);
    doc.text(t, l, y);
    y += 4;
    val(v);
  };

  // ── Header ──
  doc.setFont("courier", "normal");
  doc.setFontSize(7);
  doc.setTextColor(100);
  doc.text("For BIR Use Only  BCS/Item:", l, y);
  y += 4;
  doc.setFont("courier", "bold");
  doc.setFontSize(10);
  doc.setTextColor(0);
  doc.text("BIR Form No.", l, y);
  doc.setFontSize(20);
  doc.text("2307", l, y + 7);
  doc.setFontSize(8);
  doc.text("January 2018 (ENCS)", l, y + 12);
  doc.setFontSize(14);
  doc.text("Certificate of Creditable Tax", pw / 2, y + 2, { align: "center" });
  doc.text("Withheld at Source", pw / 2, y + 9, { align: "center" });
  doc.setFont("courier", "normal");
  doc.setFontSize(7);
  doc.setTextColor(100);
  doc.text("2307 01/18ENCS", r, y + 12, { align: "right" });
  y += 17;
  doc.text(
    'Fill in all applicable spaces. Mark all appropriate boxes with an "X".',
    l,
    y,
  );
  y += 5;

  // ── 1 For the Period ──
  band("1   For the Period");
  doc.setFont("courier", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(0);
  doc.text(
    `From (MM/DD/YYYY)   ${mdY(form.periodStart)}        To (MM/DD/YYYY)   ${mdY(form.periodEnd)}`,
    l,
    y,
  );
  y += 6;

  // ── Part I ──
  band("Part I – Payee Information");
  nfield("2", "Taxpayer Identification Number (TIN)", formatTin(form.payeeTin || undefined) || "");
  nfield("3", "Payee's Name (Last, First, Middle for Individual OR Registered Name for Non-Individual)", form.payeeName || "");
  nfield("4", "Registered Address", form.payeeAddress || "");
  nfield("4A", "ZIP Code", form.payeeZip || "");
  nfield("5", "Foreign Address, if applicable", form.payeeForeignAddress || "");

  // ── Part II ──
  band("Part II – Payor Information");
  nfield("6", "Taxpayer Identification Number (TIN)", formatTin(form.payorTin || undefined) || "");
  nfield("7", "Payor's Name (Last, First, Middle for Individual OR Registered Name for Non-Individual)", form.payorName || "");
  nfield("8", "Registered Address", form.payorAddress || "");
  nfield("8A", "ZIP Code", form.payorZip || "");

  // ── Part III tables ──
  const sectionTable = (title: string, rows: BirPdfLine[]) => {
    need(24 + rows.length * 5);
    band(title);
    if (rows.length === 0) {
      doc.setFont("courier", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(140);
      doc.text("— no entries in this section —", l, y);
      y += 7;
      return;
    }
    // 7 columns across 186mm: nature 68 / atc 20 / m1 19 / m2 19 / m3 19 / total 21 / wh 20
    const c = [l, l + 68, l + 88, l + 107, l + 126, l + 145, l + 166];
    doc.setFont("courier", "bold");
    doc.setFontSize(7);
    doc.setTextColor(100);
    doc.text("Income Payments", c[0], y);
    doc.text("ATC", c[1], y);
    doc.text("1st Mo.", c[2], y, { align: "right" });
    doc.text("2nd Mo.", c[3], y, { align: "right" });
    doc.text("3rd Mo.", c[4], y, { align: "right" });
    doc.text("Total", c[5], y, { align: "right" });
    doc.text("Tax W/Held", c[6], y, { align: "right" });
    y += 4.5;
    doc.setFont("courier", "normal");
    doc.setFontSize(8);
    doc.setTextColor(0);
    let t1 = 0;
    let t2 = 0;
    let t3 = 0;
    let tw = 0;
    for (const ln of rows) {
      need(6);
      const m1 = Number(ln.month1 || 0);
      const m2 = Number(ln.month2 || 0);
      const m3 = Number(ln.month3 || 0);
      const wh = Number(ln.taxWithheld || 0);
      t1 += m1;
      t2 += m2;
      t3 += m3;
      tw += wh;
      // ~40 chars at 8pt courier fits the 68mm nature column
      const desc =
        ln.description.length > 40
          ? ln.description.slice(0, 40) + "…"
          : ln.description;
      doc.text(desc, c[0], y);
      doc.text(String(ln.atcCode || "—"), c[1], y);
      doc.text(money(m1), c[2], y, { align: "right" });
      doc.text(money(m2), c[3], y, { align: "right" });
      doc.text(money(m3), c[4], y, { align: "right" });
      doc.text(money(m1 + m2 + m3), c[5], y, { align: "right" });
      doc.text(money(wh), c[6], y, { align: "right" });
      y += 5;
    }
    need(6);
    doc.setFont("courier", "bold");
    doc.text("Total", c[0], y);
    doc.text(money(t1), c[2], y, { align: "right" });
    doc.text(money(t2), c[3], y, { align: "right" });
    doc.text(money(t3), c[4], y, { align: "right" });
    doc.text(money(t1 + t2 + t3), c[5], y, { align: "right" });
    doc.text(money(tw), c[6], y, { align: "right" });
    y += 8;
  };

  const lines = form.lines || [];
  sectionTable(
    "Part III – Income Payments Subject to Expanded Withholding Tax",
    lines.filter((x) => (x.section || "EXPANDED") === "EXPANDED"),
  );
  sectionTable(
    "Money Payments Subject to Withholding of Business Tax (Government & Private)",
    lines.filter((x) => x.section === "BUSINESS"),
  );

  // ── Summary (HELM filing record, kept separate from the official face) ──
  band("Filing Summary (HELM)");
  sfield("Gross Sales", money(form.grossSales));
  sfield("VAT Payable", money(form.vatPayable));
  sfield("Tax Due", money(form.taxDue));
  if (form.remarks) sfield("Reviewer Remarks", form.remarks);
  sfield("Prepared By", form.preparedBy?.sellerName || "—");
  sfield("Reviewed By", form.reviewedBy?.sellerName || "—");
  sfield("Status", form.status);

  // ── Perjury (official text, kept on one page with signatures) ──
  need(110);
  band("Declaration");
  doc.setFont("courier", "normal");
  doc.setFontSize(8);
  doc.setTextColor(40);
  const decl =
    "We declare under the penalties of perjury that this certificate has been made in good faith, " +
    "verified by us, and to the best of our knowledge and belief, is true and correct, pursuant to the " +
    "provisions of the National Internal Revenue Code, as amended, and the regulations issued under " +
    "authority thereof. Further, we give our consent to the processing of our information as contemplated " +
    "under the *Data Privacy Act of 2012 (R.A. No. 10173) for legitimate and lawful purposes.";
  const wrapped = doc.splitTextToSize(decl, r - l);
  doc.text(wrapped, l, y);
  y += wrapped.length * 3.6 + 8;

  const sigBlock = (who: string) => {
    need(34);
    doc.setFontSize(9);
    doc.setTextColor(0);
    doc.text(who, l, y);
    y += 10;
    doc.line(l, y, l + 85, y);
    y += 4;
    doc.setFontSize(7);
    doc.setTextColor(100);
    doc.text("Signature over printed name, title/designation & TIN", l, y);
    y += 6;
    doc.text("Tax Agent Accreditation No./Attorney's Roll No. (if applicable): __________", l, y);
    y += 5;
    doc.text("Date of Issue (MM/DD/YYYY): __________     Date of Expiry (MM/DD/YYYY): __________", l, y);
    y += 8;
  };
  sigBlock("Signature over Printed Name of Payor/Payor's Authorized Representative/Tax Agent");
  doc.setFontSize(9);
  doc.setTextColor(0);
  doc.text("CONFORME:", l, y);
  y += 6;
  sigBlock("Signature over Printed Name of Payee/Payee's Authorized Representative/Tax Agent");

  doc.setFontSize(7);
  doc.setTextColor(140);
  doc.text(
    "*NOTE: The BIR Data Privacy is in the BIR website (www.bir.gov.ph)",
    l,
    290,
  );
  doc.text(
    `HELM Filing #${form.id} — system copy generated ${new Date().toLocaleString("en-PH")}; verify against official BIR Form 2307 before filing.`,
    pw / 2,
    295,
    { align: "center" },
  );

  const period = new Date(form.periodStart).toISOString().slice(0, 7);
  doc.save(`BIR-2307-${form.id}-${period}.pdf`);
}
