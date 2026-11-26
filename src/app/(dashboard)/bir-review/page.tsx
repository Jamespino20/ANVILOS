/*
App Name: CWL Hardware — Superadmin BIR Review
Author: James Bryant D. Espino
Superadmin checks Admin filings (ABAC: bir-review approve/reject, TOTP-gated).
*/

"use client";

import { useState, useEffect, useCallback } from "react";
import { getBirForms, reviewBirForm } from "@/actions";
import { callAction } from "@/lib/client-action";
import { PageHeader } from "@/components/ui/page-header";
import { TableSkeleton } from "@/components/ui/skeleton";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { CheckCircle, XCircle, Archive, Search, X } from "lucide-react";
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
  lines?: { id: number; description: string; atcCode?: string | null; amount: number | string; taxRate: number | string; taxWithheld: number | string }[];
};

export default function BirReviewPage() {
  const [rows, setRows] = useState<BirRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [remarks, setRemarks] = useState("");
  const [target, setTarget] = useState<{ id: number; decision: "APPROVED" | "REJECTED" | "FILED" } | null>(null);

  const fetchRows = useCallback(async () => {
    setLoading(true);
    try {
      const data = (await getBirForms({ status: "SUBMITTED" })) as unknown as BirRow[];
      setRows(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRows();
  }, [fetchRows]);

  const filtered = rows.filter(
    (r) =>
      !search ||
      r.formType.toLowerCase().includes(search.toLowerCase()) ||
      (r.preparedBy?.sellerName || "").toLowerCase().includes(search.toLowerCase()) ||
      (r.payeeName || "").toLowerCase().includes(search.toLowerCase()),
  );

  async function handleDecide() {
    if (!target) return;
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

      <div className="bg-white border border-[#e2e8f0] rounded-xl p-4">
        <div className="relative w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94a3b8]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by form type, payee, or preparer..."
            className="w-full pl-10 pr-4 py-2.5 border border-[#e2e8f0] rounded-lg text-sm bg-white focus:outline-none focus:border-[#fd761a] focus:ring-2 focus:ring-[#fd761a]/10"
          />
        </div>
      </div>

      <div className="bg-white border border-[#e2e8f0] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#f8fafc] border-b border-[#e2e8f0]">
                {["Form", "Payee", "Period", "Gross", "Tax Due", "Lines", "Prepared By", "Actions"].map((h) => (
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
                        onClick={() => setTarget({ id: r.id, decision: "APPROVED" })}
                        className="p-1.5 rounded-md text-[#94a3b8] hover:text-emerald-600 hover:bg-emerald-50 transition-all"
                        title="Approve"
                      >
                        <CheckCircle className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setTarget({ id: r.id, decision: "REJECTED" })}
                        className="p-1.5 rounded-md text-[#94a3b8] hover:text-rose-500 hover:bg-rose-50 transition-all"
                        title="Reject"
                      >
                        <XCircle className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setTarget({ id: r.id, decision: "FILED" })}
                        className="p-1.5 rounded-md text-[#94a3b8] hover:text-sky-600 hover:bg-sky-50 transition-all"
                        title="Mark filed"
                      >
                        <Archive className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-[#94a3b8]">
                    No submitted filings awaiting review.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {target && (
        <div
          className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center"
          onClick={() => setTarget(null)}
        >
          <div
            className="bg-white rounded-xl shadow-2xl border border-[#e2e8f0] w-full max-w-sm mx-4"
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
                onClick={() => setTarget(null)}
                className="p-1.5 rounded-lg hover:bg-[#f1f5f9] text-[#64748b]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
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
              <ConfirmModal
                open={true}
                onClose={() => setTarget(null)}
                onConfirm={handleDecide}
                title="Confirm Review"
                message={`Filing #${target.id} → ${target.decision}. Approvals need Superadmin TOTP enabled.`}
                confirmLabel={target.decision}
                variant={target.decision === "REJECTED" ? "danger" : "warning"}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
