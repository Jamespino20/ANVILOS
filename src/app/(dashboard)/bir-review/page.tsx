/*
App Name: CWL Hardware — Superadmin BIR Review
Author: James Bryant D. Espino
Superadmin checks Admin filings (ABAC: bir-review approve/reject, TOTP-gated).
Tabs: To Review (SUBMITTED) · Reviewed (APPROVED/REJECTED/FILED) · All.
*/

"use client";

import { useState, useEffect, useCallback } from "react";
import { getBirForms, reviewBirForm } from "@/actions";
import { callAction } from "@/lib/client-action";
import { PageHeader } from "@/components/ui/page-header";
import { TableSkeleton } from "@/components/ui/skeleton";
import { BirFormDetail } from "@/components/bir-form-detail";
import { downloadBirFormPdf } from "@/lib/bir-pdf";
import { downloadOfficial2307 } from "@/lib/bir-official";
import { CheckCircle, XCircle, Archive, Search, X, Eye, Download, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";

type BirRow = {
  id: number;
  formType: string;
  periodStart: string;
  periodEnd: string;
  status: string;
  grossSales: number | string;
  taxDue: number | string;
  remarks?: string | null;
  payeeName?: string | null;
  payeeTin?: string | null;
  preparedBy?: { sellerName: string } | null;
  reviewedBy?: { sellerName: string } | null;
  lines?: { id: number; description: string; atcCode?: string | null; section?: string | null; month1: number | string; month2: number | string; month3: number | string; taxWithheld: number | string }[];
};

type Tab = "TO_REVIEW" | "REVIEWED" | "ALL";

export default function BirReviewPage() {
  const [rows, setRows] = useState<BirRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<Tab>("TO_REVIEW");
  const [remarks, setRemarks] = useState("");
  const [deciding, setDeciding] = useState(false);
  const [viewingRow, setViewingRow] = useState<BirRow | null>(null);
  const [target, setTarget] = useState<{ id: number; decision: "APPROVED" | "REJECTED" | "FILED" } | null>(null);

  const fetchRows = useCallback(async () => {
    setLoading(true);
    try {
      const data = (await getBirForms()) as unknown as BirRow[];
      setRows(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRows();
  }, [fetchRows]);

  const filtered = rows.filter((r) => {
    if (tab === "TO_REVIEW" && r.status !== "SUBMITTED") return false;
    if (tab === "REVIEWED" && !["APPROVED", "REJECTED", "FILED"].includes(r.status)) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      r.formType.toLowerCase().includes(q) ||
      (r.preparedBy?.sellerName || "").toLowerCase().includes(q) ||
      (r.payeeName || "").toLowerCase().includes(q) ||
      r.status.toLowerCase().includes(q)
    );
  });

  const counts = {
    TO_REVIEW: rows.filter((r) => r.status === "SUBMITTED").length,
    REVIEWED: rows.filter((r) => ["APPROVED", "REJECTED", "FILED"].includes(r.status)).length,
    ALL: rows.length,
  };

  async function handleDecide() {
    if (!target) return;
    setDeciding(true);
    try {
      const res = (await callAction(
        reviewBirForm(target.id, target.decision, remarks || undefined),
      )) as any;
      if (res?.error) throw new Error(res.error);
      toast.success(`Filing ${target.decision.toLowerCase()}`);
      setTarget(null);
      setRemarks("");
      fetchRows();
    } catch (e: any) {
      toast.error(e.message || "Review failed");
    } finally {
      setDeciding(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <PageHeader title="BIR Review" subtitle="Loading..." />
        <TableSkeleton rows={6} cols={5} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="BIR Review"
        subtitle="Superadmin checking — approve, reject, or mark filed."
      />

      <div className="bg-white border border-[#e2e8f0] rounded-xl p-4 flex flex-col lg:flex-row gap-4 lg:items-center">
        <div className="flex items-center gap-1 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg p-1 shrink-0">
          {(
            [
              ["TO_REVIEW", `To Review (${counts.TO_REVIEW})`],
              ["REVIEWED", `Reviewed (${counts.REVIEWED})`],
              ["ALL", `All (${counts.ALL})`],
            ] as [Tab, string][]
          ).map(([v, label]) => (
            <button
              key={v}
              onClick={() => setTab(v)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${tab === v ? "bg-[#fd761a] text-white shadow-sm" : "text-[#64748b] hover:text-[#0e212c]"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative w-full lg:flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94a3b8]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by form type, payee, preparer, or status..."
            className="w-full pl-10 pr-4 py-2.5 border border-[#e2e8f0] rounded-lg text-sm bg-white focus:outline-none focus:border-[#fd761a] focus:ring-2 focus:ring-[#fd761a]/10"
          />
        </div>
      </div>

      <div className="bg-white border border-[#e2e8f0] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#f8fafc] border-b border-[#e2e8f0]">
                {["Form", "Payee", "Period", "Status", "Gross", "Tax Due", "Lines", "Prepared By", "Actions"].map((h) => (
                  <th
                    key={h}
                    className="text-left p-4 text-[11px] font-semibold text-[#64748b] uppercase tracking-wider"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e8f0]">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-[#f1f5f9] transition-colors">
                  <td className="p-4 font-medium text-[#0e212c]">{r.formType}</td>
                  <td className="p-4 text-[#64748b]">
                    {r.payeeName || "—"}
                    {r.payeeTin ? ` (${r.payeeTin})` : ""}
                  </td>
                  <td className="p-4 text-[#64748b]">
                    {new Date(r.periodStart).toLocaleDateString("en-PH")} –{" "}
                    {new Date(r.periodEnd).toLocaleDateString("en-PH")}
                  </td>
                  <td className="p-4">
                    <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-bold bg-[#f1f5f9] text-[#64748b] border border-[#e2e8f0]">
                      {r.status}
                    </span>
                  </td>
                  <td className="p-4 font-mono">
                    {Number(r.grossSales || 0).toLocaleString("en-PH", {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                  <td className="p-4 font-mono">
                    {Number(r.taxDue || 0).toLocaleString("en-PH", {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                  <td className="p-4 text-center text-[#64748b]">
                    {(r.lines || []).length}
                  </td>
                  <td className="p-4 text-[#64748b]">
                    {r.preparedBy?.sellerName || "—"}
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setViewingRow(r)}
                        className="p-1.5 rounded-md text-[#94a3b8] hover:text-sky-600 hover:bg-sky-50 transition-all"
                        title="View full filing"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => downloadOfficial2307(r as any)}
                        className="p-1.5 rounded-md text-[#94a3b8] hover:text-[#0e212c] hover:bg-[#f1f5f9] transition-all"
                        title="Fill the official 2307 PDF"
                      >
                        <FileText className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => downloadBirFormPdf(r as any)}
                        className="p-1.5 rounded-md text-[#94a3b8] hover:text-[#fd761a] hover:bg-amber-50 transition-all"
                        title="Download facsimile PDF"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      {r.status === "SUBMITTED" && (
                        <button
                          onClick={() => setTarget({ id: r.id, decision: "APPROVED" })}
                          className="p-1.5 rounded-md text-[#94a3b8] hover:text-emerald-600 hover:bg-emerald-50 transition-all"
                          title="Approve"
                        >
                          <CheckCircle className="h-4 w-4" />
                        </button>
                      )}
                      {r.status === "SUBMITTED" && (
                        <button
                          onClick={() => setTarget({ id: r.id, decision: "REJECTED" })}
                          className="p-1.5 rounded-md text-[#94a3b8] hover:text-rose-500 hover:bg-rose-50 transition-all"
                          title="Reject"
                        >
                          <XCircle className="h-4 w-4" />
                        </button>
                      )}
                      {r.status === "APPROVED" && (
                        <button
                          onClick={() => setTarget({ id: r.id, decision: "FILED" })}
                          className="p-1.5 rounded-md text-[#94a3b8] hover:text-sky-600 hover:bg-sky-50 transition-all"
                          title="Mark filed"
                        >
                          <Archive className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-[#94a3b8]">
                    {tab === "TO_REVIEW"
                      ? "No submitted filings awaiting review."
                      : "Nothing in this view yet."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {target && (
        <div
          className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !deciding && setTarget(null)}
        >
          <div
            className="bg-white rounded-xl shadow-2xl border border-[#e2e8f0] w-full max-w-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-[#e2e8f0]">
              <h2 className="text-lg font-bold text-[#0e212c]">
                {target.decision === "APPROVED"
                  ? "Approve Filing"
                  : target.decision === "FILED"
                    ? "Mark as Filed"
                    : "Reject Filing"}
              </h2>
              <button
                onClick={() => !deciding && setTarget(null)}
                className="p-1.5 rounded-lg hover:bg-[#f1f5f9] text-[#64748b]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-[#64748b]">
                Filing #{target.id} →{" "}
                <span className="font-bold text-[#0e212c]">{target.decision}</span>.
                Approvals need Superadmin TOTP enabled.
              </p>
              <div>
                <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1.5">
                  Remarks (optional)
                </label>
                <textarea
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  rows={3}
                  placeholder="Reviewer note for the audit trail..."
                  className="w-full px-3.5 py-2.5 border border-[#e2e8f0] rounded-lg text-sm"
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => !deciding && setTarget(null)}
                  disabled={deciding}
                  className="flex-1 py-2.5 border border-[#e2e8f0] text-sm font-medium text-[#64748b] rounded-lg hover:bg-[#f8fafc] transition-all disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDecide}
                  disabled={deciding}
                  className={`flex-1 py-2.5 text-white text-sm font-semibold rounded-lg shadow-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2 ${
                    target.decision === "REJECTED"
                      ? "bg-rose-500 hover:bg-rose-600 shadow-rose-500/20"
                      : "bg-gradient-to-r from-[#fd761a] to-[#e56600] shadow-[#fd761a]/20"
                  }`}
                >
                  {deciding && <Loader2 className="h-4 w-4 animate-spin" />}
                  {target.decision}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {viewingRow && (
        <BirFormDetail
          form={viewingRow as any}
          onClose={() => setViewingRow(null)}
        />
      )}
    </div>
  );
}
