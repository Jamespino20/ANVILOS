/*
App Name: CWL Hardware — Admin BIR Forms
Author: James Bryant D. Espino
Admin prepares BIR filings; Superadmin checks in /bir-review (ABAC-gated).
*/

"use client";

import { useState, useEffect, useCallback } from "react";
import {
  getBirForms,
  createBirForm,
  submitBirForm,
  deleteBirForm,
} from "@/actions";
import { callAction } from "@/lib/client-action";
import { PageHeader } from "@/components/ui/page-header";
import { TableSkeleton } from "@/components/ui/skeleton";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { ExportDialog } from "@/components/export-dialog";
import { Plus, X, Loader2, Send, Trash2, Search } from "lucide-react";
import { toast } from "sonner";

const FORM_TYPES = [
  "VAT_2550Q",
  "ITR_1701Q",
  "WITHHOLDING_2307",
  "ALPHALIST",
  "EIS_SALES_REPORT",
] as const;

type BirRow = {
  id: number;
  formType: string;
  periodStart: string;
  periodEnd: string;
  status: string;
  grossSales: number | string;
  vatPayable: number | string;
  taxDue: number | string;
  remarks?: string | null;
  payeeName?: string | null;
  payeeTin?: string | null;
  payorName?: string | null;
  preparedBy?: { sellerName: string } | null;
  reviewedBy?: { sellerName: string } | null;
  lines?: { id: number; description: string; atcCode?: string | null; amount: number | string; taxRate: number | string; taxWithheld: number | string }[];
};

export default function BirFormsPage() {
  const [rows, setRows] = useState<BirRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<number | null>(null);
  const [form, setForm] = useState({
    formType: "VAT_2550Q",
    periodStart: "",
    periodEnd: "",
    grossSales: "",
    vatPayable: "",
    taxDue: "",
    payeeName: "",
    payeeTin: "",
    payeeAddress: "",
    payorName: "CWL Hardware",
    payorTin: "",
    payorAddress: "",
  });
  const [lines, setLines] = useState<
    { description: string; atcCode: string; amount: string; taxRate: string }[]
  >([{ description: "", atcCode: "", amount: "", taxRate: "" }]);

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

  const filtered = rows.filter(
    (r) =>
      !search ||
      r.formType.toLowerCase().includes(search.toLowerCase()) ||
      r.status.toLowerCase().includes(search.toLowerCase()),
  );

  async function handleCreate() {
    if (!form.periodStart || !form.periodEnd) {
      toast.error("Period start and end are required");
      return;
    }
    setSaving(true);
    try {
      const res = (await callAction(
        createBirForm({
          formType: form.formType as any,
          periodStart: form.periodStart,
          periodEnd: form.periodEnd,
          grossSales: Number(form.grossSales || 0),
          vatPayable: Number(form.vatPayable || 0),
          taxDue: Number(form.taxDue || 0),
          payeeName: form.payeeName || undefined,
          payeeTin: form.payeeTin || undefined,
          payeeAddress: form.payeeAddress || undefined,
          payorName: form.payorName || undefined,
          payorTin: form.payorTin || undefined,
          payorAddress: form.payorAddress || undefined,
          lines: lines
            .filter((l) => l.description.trim() && Number(l.amount) > 0)
            .map((l) => ({
              description: l.description.trim(),
              atcCode: l.atcCode.trim() || undefined,
              amount: Number(l.amount),
              taxRate: Number(l.taxRate || 0),
            })),
        }),
      )) as any;
      if (res?.error) throw new Error(res.error);
      toast.success("BIR form drafted");
      setShowAdd(false);
      setForm({
        formType: "VAT_2550Q",
        periodStart: "",
        periodEnd: "",
        grossSales: "",
        vatPayable: "",
        taxDue: "",
        payeeName: "",
        payeeTin: "",
        payeeAddress: "",
        payorName: "CWL Hardware",
        payorTin: "",
        payorAddress: "",
      });
      setLines([{ description: "", atcCode: "", amount: "", taxRate: "" }]);
      fetchRows();
    } catch (e: any) {
      toast.error(e.message || "Failed to create BIR form");
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(id: number) {
    try {
      const res = (await callAction(submitBirForm(id))) as any;
      if (res?.error) throw new Error(res.error);
      toast.success("Submitted for Superadmin review");
      fetchRows();
    } catch (e: any) {
      toast.error(e.message || "Submit failed");
    }
  }

  async function handleDelete() {
    if (pendingDelete === null) return;
    try {
      const res = (await callAction(deleteBirForm(pendingDelete))) as any;
      if (res?.error) throw new Error(res.error);
      toast.success("BIR form deleted");
      setPendingDelete(null);
      fetchRows();
    } catch (e: any) {
      toast.error(e.message || "Delete failed");
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <PageHeader title="BIR Forms" subtitle="Loading..." />
        <TableSkeleton rows={6} cols={5} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="BIR Forms"
        subtitle="Prepare filings — Superadmin checks them in BIR Review."
      />

      <div className="bg-white border border-[#e2e8f0] rounded-xl p-4 flex flex-col lg:flex-row gap-4 items-center">
        <div className="relative w-full lg:flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94a3b8]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by form type or status..."
            className="w-full pl-10 pr-4 py-2.5 border border-[#e2e8f0] rounded-lg text-sm bg-white focus:outline-none focus:border-[#fd761a] focus:ring-2 focus:ring-[#fd761a]/10"
          />
        </div>
        <div className="flex gap-2">
          <ExportDialog
            filename="bir-forms"
            allColumns={[
              { key: "formType", label: "Form" },
              { key: "status", label: "Status" },
              { key: "grossSales", label: "Gross Sales" },
            ]}
            fetchRows={async (selected) =>
              filtered.map((r) =>
                selected.map((k) =>
                  k === "formType"
                    ? r.formType
                    : k === "status"
                      ? r.status
                      : String(r.grossSales ?? ""),
                ),
              )
            }
          />
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#fd761a] to-[#e56600] text-white text-sm font-semibold rounded-lg shadow-lg shadow-[#fd761a]/20"
          >
            <Plus className="h-4 w-4" /> New Filing
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#e2e8f0] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#f8fafc] border-b border-[#e2e8f0]">
                {["Form", "Period", "Status", "Gross", "VAT", "Tax Due", "Prepared By", "Actions"].map(
                  (h) => (
                    <th
                      key={h}
                      className="text-left p-4 text-[11px] font-semibold text-[#64748b] uppercase tracking-wider"
                    >
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e8f0]">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-[#f1f5f9] transition-colors">
                  <td className="p-4 font-medium text-[#0e212c]">{r.formType}</td>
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
                    {Number(r.vatPayable || 0).toLocaleString("en-PH", {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                  <td className="p-4 font-mono">
                    {Number(r.taxDue || 0).toLocaleString("en-PH", {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                  <td className="p-4 text-[#64748b]">
                    {r.preparedBy?.sellerName || "—"}
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-1">
                      {(r.status === "DRAFT" || r.status === "REJECTED") && (
                        <button
                          onClick={() => handleSubmit(r.id)}
                          className="p-1.5 rounded-md text-[#94a3b8] hover:text-emerald-600 hover:bg-emerald-50 transition-all"
                          title="Submit for review"
                        >
                          <Send className="h-4 w-4" />
                        </button>
                      )}
                      {(r.status === "DRAFT" || r.status === "REJECTED") && (
                        <button
                          onClick={() => setPendingDelete(r.id)}
                          className="p-1.5 rounded-md text-[#94a3b8] hover:text-rose-500 hover:bg-rose-50 transition-all"
                          title="Delete filing"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-[#94a3b8]">
                    No filings yet. Click “New Filing” to draft one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && (
        <div
          className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center"
          onClick={() => setShowAdd(false)}
        >
          <div
            className="bg-white rounded-xl shadow-2xl border border-[#e2e8f0] w-full max-w-md mx-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-[#e2e8f0]">
              <h2 className="text-lg font-bold text-[#0e212c]">New BIR Filing</h2>
              <button
                onClick={() => setShowAdd(false)}
                className="p-1.5 rounded-lg hover:bg-[#f1f5f9] text-[#64748b]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1.5">
                  Form Type
                </label>
                <select
                  value={form.formType}
                  onChange={(e) => setForm({ ...form, formType: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-[#e2e8f0] rounded-lg text-sm"
                >
                  {FORM_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1.5">
                    Period Start
                  </label>
                  <input
                    type="date"
                    value={form.periodStart}
                    onChange={(e) => setForm({ ...form, periodStart: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#e2e8f0] rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1.5">
                    Period End
                  </label>
                  <input
                    type="date"
                    value={form.periodEnd}
                    onChange={(e) => setForm({ ...form, periodEnd: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#e2e8f0] rounded-lg text-sm"
                  />
                </div>
              </div>
              {(
                [
                  ["grossSales", "Gross Sales"],
                  ["vatPayable", "VAT Payable"],
                  ["taxDue", "Tax Due"],
                ] as const
              ).map(([k, label]) => (
                <div key={k}>
                  <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1.5">
                    {label}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={(form as any)[k]}
                    onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#e2e8f0] rounded-lg text-sm"
                  />
                </div>
              ))}

              {/* 2307 header blocks — mirrors public/2307 Jan 2018 ENCS v3.xlsx */}
              <div className="pt-2 border-t border-[#e2e8f0]">
                <p className="text-xs font-bold text-[#0e212c] uppercase tracking-wider mb-3">
                  Payee (Part I)
                </p>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1.5">
                      Payee Name
                    </label>
                    <input
                      value={form.payeeName}
                      onChange={(e) => setForm({ ...form, payeeName: e.target.value })}
                      placeholder="Buyer / supplier name"
                      className="w-full px-3.5 py-2.5 border border-[#e2e8f0] rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1.5">
                      Payee TIN
                    </label>
                    <input
                      value={form.payeeTin}
                      onChange={(e) => setForm({ ...form, payeeTin: e.target.value })}
                      placeholder="123-456-789-000"
                      className="w-full px-3.5 py-2.5 border border-[#e2e8f0] rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1.5">
                      Payee Registered Address
                    </label>
                    <input
                      value={form.payeeAddress}
                      onChange={(e) => setForm({ ...form, payeeAddress: e.target.value })}
                      placeholder="Registered address"
                      className="w-full px-3.5 py-2.5 border border-[#e2e8f0] rounded-lg text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-[#e2e8f0]">
                <p className="text-xs font-bold text-[#0e212c] uppercase tracking-wider mb-3">
                  Payor (Part II — CWL)
                </p>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1.5">
                      Payor Name
                    </label>
                    <input
                      value={form.payorName}
                      onChange={(e) => setForm({ ...form, payorName: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-[#e2e8f0] rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1.5">
                      Payor TIN
                    </label>
                    <input
                      value={form.payorTin}
                      onChange={(e) => setForm({ ...form, payorTin: e.target.value })}
                      placeholder="CWL TIN"
                      className="w-full px-3.5 py-2.5 border border-[#e2e8f0] rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1.5">
                      Payor Registered Address
                    </label>
                    <input
                      value={form.payorAddress}
                      onChange={(e) => setForm({ ...form, payorAddress: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-[#e2e8f0] rounded-lg text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Part III — ATC line items */}
              <div className="pt-2 border-t border-[#e2e8f0]">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-bold text-[#0e212c] uppercase tracking-wider">
                    Income Lines (Part III)
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setLines([...lines, { description: "", atcCode: "", amount: "", taxRate: "" }])
                    }
                    className="text-xs font-semibold text-[#fd761a] hover:underline"
                  >
                    + Add line
                  </button>
                </div>
                <div className="space-y-3">
                  {lines.map((l, i) => (
                    <div key={i} className="border border-[#e2e8f0] rounded-lg p-3 space-y-2">
                      <input
                        value={l.description}
                        onChange={(e) =>
                          setLines(lines.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))
                        }
                        placeholder="Nature of income payment"
                        className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          value={l.atcCode}
                          onChange={(e) =>
                            setLines(lines.map((x, j) => (j === i ? { ...x, atcCode: e.target.value } : x)))
                          }
                          placeholder="ATC"
                          className="px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm"
                        />
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={l.amount}
                          onChange={(e) =>
                            setLines(lines.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))
                          }
                          placeholder="Amount"
                          className="px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm"
                        />
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={l.taxRate}
                          onChange={(e) =>
                            setLines(lines.map((x, j) => (j === i ? { ...x, taxRate: e.target.value } : x)))
                          }
                          placeholder="Rate %"
                          className="px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm"
                        />
                      </div>
                      {lines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setLines(lines.filter((_, j) => j !== i))}
                          className="text-xs text-[#94a3b8] hover:text-rose-500"
                        >
                          Remove line
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setShowAdd(false)}
                  className="flex-1 py-2.5 border border-[#e2e8f0] text-sm font-medium text-[#64748b] rounded-lg hover:bg-[#f8fafc]"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreate}
                  disabled={saving}
                  className="flex-1 py-2.5 bg-gradient-to-r from-[#fd761a] to-[#e56600] text-white text-sm font-semibold rounded-lg shadow-lg disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Draft
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={handleDelete}
        title="Delete BIR Filing"
        message="Delete this draft? Only DRAFT or REJECTED filings can be deleted."
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  );
}
