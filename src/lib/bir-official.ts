/**
 * @fileoverview Fill the ACTUAL official BIR Form 2307 PDF with filing data.
 * Loads public/2307 Jan 2018 ENCS v3.pdf (2 pages, 612x936pt, no AcroForm
 * fields), embeds page 1 as background, and draws values at fractional
 * coordinates measured from the official sheet. Page 2 (ATC schedule)
 * passes through untouched.
 *
 * pdf-lib is dynamic-imported so the ~400KB lib only loads on click.
 */

import type { BirPdfForm, BirPdfLine } from "./bir-pdf";
import { normalizeTin } from "./bir";

const TEMPLATE_URL = "/2307%20Jan%202018%20ENCS%20v3.pdf";

// 2307 Part III blank-row capacity on the printed sheet
const EXPANDED_CAP = 13;
const BUSINESS_CAP = 10;

const money = (v: number | string | null | undefined) =>
  Number(v || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const mdY = (d: string | Date) => {
  const x = new Date(d);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(x.getMonth() + 1)}/${p(x.getDate())}/${x.getFullYear()}`;
};

const trunc = (s: string, n: number) =>
  s.length > n ? s.slice(0, n - 1) + "…" : s;

export async function downloadOfficial2307(form: BirPdfForm) {
  const { PDFDocument, StandardFonts } = await import("pdf-lib");
  const res = await fetch(TEMPLATE_URL);
  if (!res.ok) throw new Error("Official 2307 template not reachable");
  const template = await res.arrayBuffer();
  const doc = await PDFDocument.load(template);
  const font = await doc.embedFont(StandardFonts.Courier);
  const bold = await doc.embedFont(StandardFonts.CourierBold);
  const page = doc.getPages()[0];
  const { width: W, height: H } = page.getSize();

  const X = (fx: number) => fx * W;
  // fy = fraction measured from the TOP of the page
  const Y = (fy: number) => H - fy * H;

  function text(
    s: string,
    fx: number,
    fy: number,
    size = 10,
    useBold = false,
  ) {
    page.drawText(s, {
      x: X(fx),
      y: Y(fy) - size * 0.35,
      size,
      font: useBold ? bold : font,
      color: { type: "RGB", red: 0, green: 0, blue: 0 } as any,
    });
  }

  function rtext(s: string, fxRight: number, fy: number, size = 9) {
    const f = font;
    const w = f.widthOfTextAtSize(s, size);
    page.drawText(s, {
      x: X(fxRight) - w,
      y: Y(fy) - size * 0.35,
      size,
      font: f,
      color: { type: "RGB", red: 0, green: 0, blue: 0 } as any,
    });
  }

  /** TIN digits spread across the segmented box row. */
  function tinDigits(tin: string | null | undefined, fy: number) {
    const d = normalizeTin(tin).slice(0, 12);
    if (!d) return;
    const start = 0.328;
    const cell = 0.0275;
    const gap = 0.014;
    for (let i = 0; i < d.length; i++) {
      const group = Math.floor(i / 3);
      const cx = start + i * cell + group * gap + cell / 2;
      const ch = d[i];
      const w = font.widthOfTextAtSize(ch, 10);
      page.drawText(ch, {
        x: X(cx) - w / 2,
        y: Y(fy) - 3.5,
        size: 10,
        font,
        color: { type: "RGB", red: 0, green: 0, blue: 0 } as any,
      });
    }
  }

  // ── 1 For the Period (MM/DD/YYYY) ──
  text(mdY(form.periodStart), 0.163, 0.0815, 10);
  text(mdY(form.periodEnd), 0.623, 0.0815, 10);

  // ── Part I / Part II blocks ──
  tinDigits(form.payeeTin, 0.1185);
  text(trunc(form.payeeName || "", 90), 0.04, 0.1485, 10);
  text(trunc(form.payeeAddress || "", 90), 0.04, 0.1785, 10);
  if (form.payeeZip) text(trunc(form.payeeZip, 12), 0.835, 0.1785, 10);
  if (form.payeeForeignAddress)
    text(trunc(form.payeeForeignAddress, 90), 0.04, 0.2085, 10);

  tinDigits(form.payorTin, 0.2415);
  text(trunc(form.payorName || "", 90), 0.04, 0.2685, 10);
  text(trunc(form.payorAddress || "", 90), 0.04, 0.2985, 10);
  if (form.payorZip) text(trunc(form.payorZip, 12), 0.835, 0.2935, 10);

  // ── Part III rows ──
  const lines = form.lines || [];
  const drawSection = (
    rows: BirPdfLine[],
    y0: number,
    cap: number,
    totalY: number,
  ) => {
    const step = 0.0173;
    let t1 = 0;
    let t2 = 0;
    let t3 = 0;
    let tw = 0;
    rows.forEach((ln) => {
      const m1 = Number(ln.month1 || 0);
      const m2 = Number(ln.month2 || 0);
      const m3 = Number(ln.month3 || 0);
      const wh = Number(ln.taxWithheld || 0);
      t1 += m1;
      t2 += m2;
      t3 += m3;
      tw += wh;
    });
    rows.slice(0, cap).forEach((ln, i) => {
      const fy = y0 + i * step;
      const m1 = Number(ln.month1 || 0);
      const m2 = Number(ln.month2 || 0);
      const m3 = Number(ln.month3 || 0);
      const wh = Number(ln.taxWithheld || 0);
      text(trunc(ln.description, 30), 0.025, fy, 7.5);
      text(String(ln.atcCode || ""), 0.252, fy, 7.5);
      rtext(money(m1), 0.445, fy, 8.5);
      rtext(money(m2), 0.595, fy, 8.5);
      rtext(money(m3), 0.73, fy, 8.5);
      rtext(money(m1 + m2 + m3), 0.825, fy, 8.5);
      rtext(money(wh), 0.972, fy, 8.5);
    });
    rtext(money(t1), 0.445, totalY, 8.5);
    rtext(money(t2), 0.595, totalY, 8.5);
    rtext(money(t3), 0.73, totalY, 8.5);
    rtext(money(t1 + t2 + t3), 0.825, totalY, 8.5);
    rtext(money(tw), 0.972, totalY, 8.5);
    return rows.length - Math.min(rows.length, cap);
  };

  const overflowExp = drawSection(
    lines.filter((x) => (x.section || "EXPANDED") === "EXPANDED"),
    0.3665,
    EXPANDED_CAP,
    0.5925,
  );
  const overflowBiz = drawSection(
    lines.filter((x) => x.section === "BUSINESS"),
    0.6295,
    BUSINESS_CAP,
    0.8005,
  );

  // ── Signatory printed names above the signature lines ──
  if (form.payorName) text(trunc(form.payorName, 60), 0.04, 0.868, 10);
  if (form.payeeName) text(trunc(form.payeeName, 60), 0.04, 0.9405, 10);

  // Overflow footnote (rare — sheet holds 13 + 10 rows)
  const overflow = overflowExp + overflowBiz;
  if (overflow > 0) {
    text(
      `+${overflow} line(s) in HELM record #${form.id} beyond printed rows; totals above include all lines.`,
      0.04,
      0.8085,
      7,
    );
  }

  const out = await doc.save();
  const blob = new Blob([out as unknown as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const period = new Date(form.periodStart).toISOString().slice(0, 7);
  a.download = `BIR-2307-official-${form.id}-${period}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
