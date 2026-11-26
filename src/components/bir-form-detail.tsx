"use client";

import { X, Download, FileText } from "lucide-react";
import { downloadBirFormPdf, type BirPdfForm } from "@/lib/bir-pdf";
import { downloadOfficial2307 } from "@/lib/bir-official";
import { formatTin } from "@/lib/bir";

const money = (v: number | string | null | undefined) =>
  Number(v || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export function BirFormDetail({
  form,
  onClose,
}: {
  form: BirPdfForm;
  onClose: () => void;
}) {
  const lines = form.lines || [];
  const msum = (k: "month1" | "month2" | "month3") =>
    lines.reduce((s, l: any) => s + Number(l[k] || 0), 0);
  const totAmt = msum("month1") + msum("month2") + msum("month3");
  const totWh = lines.reduce((s, l: any) => s + Number(l.taxWithheld || 0), 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-2xl border border-[#e2e8f0] w-full max-w-3xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#e2e8f0] shrink-0">
          <div>
            <h2 className="text-lg font-bold text-[#0e212c]">
              {form.formType} <span className="text-[#94a3b8]">#{form.id}</span>
            </h2>
            <p className="text-xs text-[#64748b] mt-0.5">
              {new Date(form.periodStart).toLocaleDateString("en-PH")} –{" "}
              {new Date(form.periodEnd).toLocaleDateString("en-PH")} ·{" "}
              <span className="font-bold">{form.status}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => downloadOfficial2307(form)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0e212c] text-white rounded-lg hover:brightness-125 transition-all"
              title="Fill the actual official 2307 PDF with this filing's data"
            >
              <FileText className="h-3.5 w-3.5" /> Official 2307
            </button>
            <button
              onClick={() => downloadBirFormPdf(form)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#e2e8f0] rounded-lg text-[#64748b] hover:bg-[#f8fafc] transition-all"
              title="Download the HELM facsimile rendition"
            >
              <Download className="h-3.5 w-3.5" /> Facsimile
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-[#f1f5f9] text-[#64748b]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-[#e2e8f0] rounded-lg p-4">
              <p className="text-xs font-bold text-[#0e212c] uppercase tracking-wider mb-2">
                Payee (Part I)
              </p>
              <p className="font-medium text-[#0e212c]">{form.payeeName || "—"}</p>
              <p className="text-[#64748b] font-mono text-xs mt-0.5">
                {formatTin(form.payeeTin || undefined) || "—"}
              </p>
              <p className="text-[#64748b] mt-0.5">{form.payeeAddress || "—"}</p>
              {(form as any).payeeZip && (
                <p className="text-[#64748b] text-xs">ZIP {(form as any).payeeZip}</p>
              )}
              {(form as any).payeeForeignAddress && (
                <p className="text-[#64748b] text-xs">
                  Foreign: {(form as any).payeeForeignAddress}
                </p>
              )}
            </div>
            <div className="border border-[#e2e8f0] rounded-lg p-4">
              <p className="text-xs font-bold text-[#0e212c] uppercase tracking-wider mb-2">
                Payor (Part II)
              </p>
              <p className="font-medium text-[#0e212c]">{form.payorName || "—"}</p>
              <p className="text-[#64748b] font-mono text-xs mt-0.5">
                {formatTin(form.payorTin || undefined) || "—"}
              </p>
              <p className="text-[#64748b] mt-0.5">{form.payorAddress || "—"}</p>
              {(form as any).payorZip && (
                <p className="text-[#64748b] text-xs">ZIP {(form as any).payorZip}</p>
              )}
            </div>
          </div>

          <div>
            <p className="text-xs font-bold text-[#0e212c] uppercase tracking-wider mb-2">
              Income Lines (Part III)
            </p>
            {lines.length === 0 ? (
              <p className="text-[#94a3b8]">No income lines recorded.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[11px] font-semibold text-[#64748b] uppercase tracking-wider">
                    <th className="text-left p-2">Nature</th>
                    <th className="text-left p-2">ATC</th>
                    <th className="text-right p-2">1st Mo.</th>
                    <th className="text-right p-2">2nd Mo.</th>
                    <th className="text-right p-2">3rd Mo.</th>
                    <th className="text-right p-2">Withheld</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e8f0]">
                  {lines.map((l: any, i: number) => (
                    <tr key={l.id ?? i}>
                      <td className="p-2 text-[#0e212c]">
                        {l.description}
                        {l.section === "BUSINESS" && (
                          <span className="ml-1 text-[10px] text-[#94a3b8]">(biz tax)</span>
                        )}
                      </td>
                      <td className="p-2 text-[#64748b] font-mono">{l.atcCode || "—"}</td>
                      <td className="p-2 text-right font-mono">{money(l.month1)}</td>
                      <td className="p-2 text-right font-mono">{money(l.month2)}</td>
                      <td className="p-2 text-right font-mono">{money(l.month3)}</td>
                      <td className="p-2 text-right font-mono">{money(l.taxWithheld)}</td>
                    </tr>
                  ))}
                  <tr className="font-bold text-[#0e212c]">
                    <td className="p-2" colSpan={2}>TOTAL</td>
                    <td className="p-2 text-right font-mono">{money(msum("month1"))}</td>
                    <td className="p-2 text-right font-mono">{money(msum("month2"))}</td>
                    <td className="p-2 text-right font-mono">{money(msum("month3"))}</td>
                    <td className="p-2 text-right font-mono">{money(totWh)}</td>
                  </tr>
                  <tr className="font-bold text-[#0e212c]">
                    <td className="p-2" colSpan={5}>QUARTER TOTAL</td>
                    <td className="p-2 text-right font-mono">{money(totAmt)}</td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-[#e2e8f0] pt-4">
            <div>
              <p className="text-[10px] font-semibold text-[#94a3b8] uppercase">Gross</p>
              <p className="font-mono font-semibold">{money(form.grossSales)}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-[#94a3b8] uppercase">VAT</p>
              <p className="font-mono font-semibold">{money(form.vatPayable)}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-[#94a3b8] uppercase">Tax Due</p>
              <p className="font-mono font-semibold">{money(form.taxDue)}</p>
            </div>
          </div>

          {(form.remarks || form.preparedBy || form.reviewedBy) && (
            <div className="border-t border-[#e2e8f0] pt-4 space-y-1 text-xs text-[#64748b]">
              {form.preparedBy && <p>Prepared by {form.preparedBy.sellerName}</p>}
              {form.reviewedBy && <p>Reviewed by {form.reviewedBy.sellerName}</p>}
              {form.remarks && <p>Remarks: {form.remarks}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
