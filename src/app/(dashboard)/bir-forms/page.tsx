/*
App Name: CWL Hardware — Admin BIR Forms
Author: James Bryant D. Espino
Admin prepares BIR filings; Superadmin checks in /bir-review (ABAC-gated).
*/

"use client";

import { useState, useEffect, useCallback } from "react";
import {
  getBirForms,
  getBuyers,
  createBirForm,
  updateBirForm,
  submitBirForm,
  deleteBirForm,
} from "@/actions";
import { callAction } from "@/lib/client-action";
import { PageHeader } from "@/components/ui/page-header";
import { TableSkeleton } from "@/components/ui/skeleton";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { ExportDialog } from "@/components/export-dialog";
import { BirFormDetail } from "@/components/bir-form-detail";
import { downloadBirFormPdf } from "@/lib/bir-pdf";
import { downloadOfficial2307 } from "@/lib/bir-official";
import { ATC_OPTIONS } from "@/lib/atc-codes";
import { ComboBox } from "@/components/ui/combo-box";
import { Plus, X, Loader2, Send, Trash2, Search, Eye, Pencil, Download, FileText } from "lucide-react";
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
  payeeZip?: string | null;
  payeeAddress?: string | null;
  payeeForeignAddress?: string | null;
  payorName?: string | null;
  payorZip?: string | null;
  payorAddress?: string | null;
  preparedBy?: { sellerName: string } | null;
  reviewedBy?: { sellerName: string } | null;
  lines?: { id: number; description: string; atcCode?: string | null; section?: string | null; month1: number | string; month2: number | string; month3: number | string; taxWithheld: number | string }[];
};

type BuyerLite = {
  buyerName: string;
  buyerAddress?: string | null;
  buyerContact?: string | null;
  buyerEmail?: string | null;
  tin?: string | null;
};

function monthBounds(d = new Date()) {
  const start = new Date(d.getFullYear(), d.getMonth(), 1);
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  const iso = (x: Date) =>
    `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  return { start: iso(start), end: iso(end) };
}

type LineDraft = {
  description: string;
  atcCode: string;
  section: "EXPANDED" | "BUSINESS";
  m1: string;
  m2: string;
  m3: string;
  withheld: string;
};

const EMPTY_LINE: LineDraft = {
  description: "",
  atcCode: "",
  section: "EXPANDED",
  m1: "",
  m2: "",
  m3: "",
  withheld: "",
};

export default function BirFormsPage() {
  const [rows, setRows] = useState<BirRow[]>([]);
  const [buyers, setBuyers] = useState<BuyerLite[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<number | null>(null);
  const [viewingRow, setViewingRow] = useState<BirRow | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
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
    payeeZip: "",
    payeeForeignAddress: "",
    payorName: "CWL Hardware",
    payorTin: "",
    payorAddress: "",
    payorZip: "",
  });
  const [lines, setLines] = useState<LineDraft[]>([{ ...EMPTY_LINE }]);

  const fetchRows = useCallback(async () => {
    setLoading(true);
    try {
      const [forms, buyerList] = await Promise.all([
        getBirForms(),
        getBuyers().catch(() => []),
      ]);
      setRows(Array.isArray(forms) ? (forms as unknown as BirRow[]) : []);
      setBuyers(Array.isArray(buyerList) ? (buyerList as BuyerLite[]) : []);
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
      r.status.toLowerCase().includes(search.toLowerCase()) ||
      (r.payeeName || "").toLowerCase().includes(search.toLowerCase()),
  );

  function resetForm() {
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
      payeeZip: "",
      payeeForeignAddress: "",
      payorName: "CWL Hardware",
      payorTin: "",
      payorAddress: "",
      payorZip: "",
    });
    setLines([{ ...EMPTY_LINE }]);
    setEditingId(null);
  }

  const lineTotal = (l: LineDraft) =>
    Number(l.m1 || 0) + Number(l.m2 || 0) + Number(l.m3 || 0);

  function openEdit(r: BirRow) {
    const iso = (d: string) => new Date(d).toISOString().slice(0, 10);
    const rl = ((r as any).lines as any[] | undefined) || [];
    setForm({
      formType: r.formType,
      periodStart: iso(r.periodStart),
      periodEnd: iso(r.periodEnd),
      grossSales: String(r.grossSales ?? ""),
      vatPayable: String((r as any).vatPayable ?? ""),
      taxDue: String(r.taxDue ?? ""),
      payeeName: (r as any).payeeName || "",
      payeeTin: (r as any).payeeTin || "",
      payeeAddress: (r as any).payeeAddress || "",
      payeeZip: (r as any).payeeZip || "",
      payeeForeignAddress: (r as any).payeeForeignAddress || "",
      payorName: (r as any).payorName || "CWL Hardware",
      payorTin: (r as any).payorTin || "",
      payorAddress: (r as any).payorAddress || "",
      payorZip: (r as any).payorZip || "",
    });
    setLines(
      rl.length > 0
        ? rl.map((l) => ({
            description: l.description,
            atcCode: l.atcCode || "",
            section: (l.section || "EXPANDED") as "EXPANDED" | "BUSINESS",
            m1: String(l.month1 ?? l.amount ?? ""),
            m2: String(l.month2 ?? ""),
            m3: String(l.month3 ?? ""),
            withheld: String(l.taxWithheld ?? ""),
          }))
        : [{ ...EMPTY_LINE }],
    );
    setEditingId(r.id);
    setShowAdd(true);
  }

  async function handleCreate() {
    if (!form.periodStart || !form.periodEnd) {
      toast.error("Period start and end are required");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        formType: form.formType as any,
        periodStart: form.periodStart,
        periodEnd: form.periodEnd,
        grossSales: Number(form.grossSales || 0),
        vatPayable: Number(form.vatPayable || 0),
        taxDue: Number(form.taxDue || 0),
        payeeName: form.payeeName || undefined,
        payeeTin: form.payeeTin || undefined,
        payeeAddress: form.payeeAddress || undefined,
        payeeZip: form.payeeZip || undefined,
        payeeForeignAddress: form.payeeForeignAddress || undefined,
        payorName: form.payorName || undefined,
        payorTin: form.payorTin || undefined,
        payorAddress: form.payorAddress || undefined,
        payorZip: form.payorZip || undefined,
        lines: lines
          .filter((l) => l.description.trim() && lineTotal(l) > 0)
          .map((l) => ({
            description: l.description.trim(),
            atcCode: l.atcCode.trim() || undefined,
            section: l.section,
            month1: Number(l.m1 || 0),
            month2: Number(l.m2 || 0),
            month3: Number(l.m3 || 0),
            taxWithheld: Number(l.withheld || 0),
          })),
      };
      const res = (await callAction(
        editingId ? updateBirForm(editingId, payload) : createBirForm(payload),
      )) as any;
      if (res?.error) throw new Error(res.error);
      toast.success(editingId ? "BIR form updated" : "BIR form drafted");
      setShowAdd(false);
      resetForm();
      fetchRows();
    } catch (e: any) {
      toast.error(e.message || "Failed to save BIR form");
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

  function openNewForm() {
    const { start, end } = monthBounds();
    setForm((f) => ({ ...f, periodStart: f.periodStart || start, periodEnd: f.periodEnd || end }));
    setShowAdd(true);
  }

  function handlePayeePick(name: string) {
    const hit = buyers.find(
      (b) => b.buyerName.toLowerCase() === name.trim().toLowerCase(),
    );
    setForm((f) => ({
      ...f,
      payeeName: name,
      payeeTin: hit?.tin || f.payeeTin,
      payeeAddress: hit?.buyerAddress || f.payeeAddress,
    }));
  }

  function fillSample2307() {
    const { start, end } = monthBounds();
    setForm({
      formType: "WITHHOLDING_2307",
      periodStart: start,
      periodEnd: end,
      grossSales: "10000",
      vatPayable: "",
      taxDue: "500",
      payeeName: "Juan Dela Cruz",
      payeeTin: "123-456-789-000",
      payeeAddress: "123 Mabini St, Manila",
      payeeZip: "1000",
      payeeForeignAddress: "",
      payorName: "CWL Hardware",
      payorTin: "",
      payorAddress: "Pulilan, Bulacan",
      payorZip: "3017",
    });
    setLines([
      { description: "Professional fees — equipment repair services", atcCode: "WI010", section: "EXPANDED", m1: "10000", m2: "", m3: "", withheld: "500" },
    ]);
    toast.success("Sample 2307 filled — review before saving");
  }

  const lineTotals = lines.reduce(
    (acc, l) => {
      const t = lineTotal(l);
      acc.gross += t;
      acc.withheld += Number(l.withheld || 0);
      return acc;
    },
    { gross: 0, withheld: 0 },
  );

  function copyLineTotals() {
    setForm((f) => ({
      ...f,
      grossSales: String(lineTotals.gross || f.grossSales || ""),
      taxDue: String(lineTotals.withheld || f.taxDue || ""),
    }));
    toast.success("Line totals copied to Gross / Tax Due");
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
            placeholder="Search by form type, payee, or status..."
            className="w-full pl-10 pr-4 py-2.5 border border-[#e2e8f0] rounded-lg text-sm bg-white focus:outline-none focus:border-[#fd761a] focus:ring-2 focus:ring-[#fd761a]/10"
          />
        </div>
        <div className="flex gap-2">
          <a
            href="/2307%20Jan%202018%20ENCS%20v3.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2.5 border border-[#e2e8f0] text-sm font-semibold text-[#64748b] rounded-lg hover:bg-[#f8fafc] transition-all"
            title="Official BIR Form 2307 template (Jan 2018 ENCS)"
          >
            Blank 2307
          </a>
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
            onClick={openNewForm}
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
                  <td className="p-4">
                    <div className="font-medium text-[#0e212c]">{r.formType}</div>
                    {r.payeeName && (
                      <div className="text-xs text-[#94a3b8] mt-0.5">{r.payeeName}</div>
                    )}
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
                      <button
                        onClick={() => setViewingRow(r)}
                        className="p-1.5 rounded-md text-[#94a3b8] hover:text-sky-600 hover:bg-sky-50 transition-all"
                        title="View full filing"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => downloadOfficial2307({
                          ...r,
                          periodStart: r.periodStart,
                          periodEnd: r.periodEnd,
                          vatPayable: (r as any).vatPayable ?? 0,
                        } as any)}
                        className="p-1.5 rounded-md text-[#94a3b8] hover:text-[#0e212c] hover:bg-[#f1f5f9] transition-all"
                        title="Fill the official 2307 PDF"
                      >
                        <FileText className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() =>
                          downloadBirFormPdf({
                            ...r,
                            periodStart: r.periodStart,
                            periodEnd: r.periodEnd,
                            vatPayable: (r as any).vatPayable ?? 0,
                          } as any)
                        }
                        className="p-1.5 rounded-md text-[#94a3b8] hover:text-[#fd761a] hover:bg-amber-50 transition-all"
                        title="Download facsimile PDF"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      {(r.status === "DRAFT" || r.status === "REJECTED") && (
                        <button
                          onClick={() => openEdit(r)}
                          className="p-1.5 rounded-md text-[#94a3b8] hover:text-[#fd761a] hover:bg-amber-50 transition-all"
                          title="Edit filing"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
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
          onClick={() => {
            setShowAdd(false);
            resetForm();
          }}
        >
          <div
            className="bg-white rounded-xl shadow-2xl border border-[#e2e8f0] w-full max-w-3xl mx-4 max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-[#e2e8f0] shrink-0">
              <h2 className="text-lg font-bold text-[#0e212c]">
                {editingId ? `Edit BIR Filing #${editingId}` : "New BIR Filing"}
              </h2>
              <div className="flex items-center gap-2">
                {!editingId && (
                  <button
                    type="button"
                    onClick={fillSample2307}
                    className="px-3 py-1.5 text-xs font-semibold text-[#fd761a] border border-[#fd761a]/40 rounded-lg hover:bg-[#fd761a]/10 transition-all"
                    title="Fill a dummy 2307 for layout testing / HCI screenshots"
                  >
                    Fill sample 2307
                  </button>
                )}
                <button
                  onClick={() => {
                    setShowAdd(false);
                    resetForm();
                  }}
                  className="p-1.5 rounded-lg hover:bg-[#f1f5f9] text-[#64748b]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="p-5 space-y-3 overflow-y-auto flex-1">
              <div>
                <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1">
                  Form Type
                </label>
                <select
                  value={form.formType}
                  onChange={(e) => setForm({ ...form, formType: e.target.value })}
                  className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm"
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
                  <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1">
                    Period Start
                  </label>
                  <input
                    type="date"
                    value={form.periodStart}
                    onChange={(e) => setForm({ ...form, periodStart: e.target.value })}
                    className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1">
                    Period End
                  </label>
                  <input
                    type="date"
                    value={form.periodEnd}
                    onChange={(e) => setForm({ ...form, periodEnd: e.target.value })}
                    className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm"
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
                  <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1">
                    {label}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={(form as any)[k]}
                    onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                    className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm"
                  />
                </div>
              ))}

              {/* 2307 header blocks — mirrors public/2307 Jan 2018 ENCS v3.xlsx */}
              <div className="pt-2 border-t border-[#e2e8f0] grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-bold text-[#0e212c] uppercase tracking-wider mb-2">
                    Payee (Part I)
                  </p>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1">
                        Payee Name
                      </label>
                      <ComboBox
                        value={form.payeeName}
                        onChange={(v) => setForm({ ...form, payeeName: v })}
                        onSelect={handlePayeePick}
                        options={buyers.map((b) => ({
                          value: b.buyerName,
                          hint: b.tin || b.buyerAddress || b.buyerContact || "",
                        }))}
                        placeholder="e.g. Juan Dela Cruz"
                      />
                      <p className="text-[11px] text-[#94a3b8] mt-1">
                        Pick a buyer to auto-fill TIN + address.
                      </p>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1">
                        Payee TIN
                      </label>
                      <input
                        value={form.payeeTin}
                        onChange={(e) => setForm({ ...form, payeeTin: e.target.value })}
                        placeholder="e.g. 123-456-789-000"
                        className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1">
                        Payee Registered Address
                      </label>
                      <input
                        value={form.payeeAddress}
                        onChange={(e) => setForm({ ...form, payeeAddress: e.target.value })}
                        placeholder="e.g. 123 Mabini St, Manila"
                        className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1">
                          4A ZIP Code
                        </label>
                        <input
                          value={form.payeeZip}
                          onChange={(e) => setForm({ ...form, payeeZip: e.target.value })}
                          placeholder="e.g. 1000"
                          className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1">
                          5 Foreign Addr.
                        </label>
                        <input
                          value={form.payeeForeignAddress}
                          onChange={(e) => setForm({ ...form, payeeForeignAddress: e.target.value })}
                          placeholder="if applicable"
                          className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-bold text-[#0e212c] uppercase tracking-wider mb-2">
                    Payor (Part II — CWL)
                  </p>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1">
                        Payor Name
                      </label>
                      <input
                        value={form.payorName}
                        onChange={(e) => setForm({ ...form, payorName: e.target.value })}
                        placeholder="e.g. CWL Hardware"
                        className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1">
                        Payor TIN
                      </label>
                      <input
                        value={form.payorTin}
                        onChange={(e) => setForm({ ...form, payorTin: e.target.value })}
                        placeholder="e.g. 987-654-321-000"
                        className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1">
                        Payor Registered Address
                      </label>
                      <input
                        value={form.payorAddress}
                        onChange={(e) => setForm({ ...form, payorAddress: e.target.value })}
                        placeholder="e.g. Pulilan, Bulacan"
                        className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1">
                        8A ZIP Code
                      </label>
                      <input
                        value={form.payorZip}
                        onChange={(e) => setForm({ ...form, payorZip: e.target.value })}
                        placeholder="e.g. 3017"
                        className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Part III — monthly ATC lines, mirrors the official 2307 table */}
              <div className="pt-2 border-t border-[#e2e8f0]">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-bold text-[#0e212c] uppercase tracking-wider">
                    Income Lines (Part III — per month of quarter)
                  </p>
                  <button
                    type="button"
                    onClick={() => setLines([...lines, { ...EMPTY_LINE }])}
                    className="text-xs font-semibold text-[#fd761a] hover:underline"
                  >
                    + Add line
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2 mb-3 text-xs text-[#64748b]">
                  <span>
                    Lines total ₱
                    {lineTotals.gross.toLocaleString("en-PH", { minimumFractionDigits: 2 })} · Withheld
                    ₱{lineTotals.withheld.toLocaleString("en-PH", { minimumFractionDigits: 2 })}
                  </span>
                  <button
                    type="button"
                    onClick={copyLineTotals}
                    className="px-2.5 py-1 border border-[#e2e8f0] rounded-lg font-semibold hover:bg-[#f8fafc] transition-all"
                  >
                    Copy to Gross / Tax Due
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
                        placeholder="e.g. Professional fees — equipment repair"
                        className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <ComboBox
                          value={l.atcCode}
                          onChange={(v) =>
                            setLines(lines.map((x, j) => (j === i ? { ...x, atcCode: v } : x)))
                          }
                          options={ATC_OPTIONS.map((a) => ({
                            value: a.code,
                            hint: a.label,
                          }))}
                          placeholder="e.g. WI010"
                          uppercase
                        />
                        <select
                          value={l.section}
                          onChange={(e) =>
                            setLines(lines.map((x, j) => (j === i ? { ...x, section: e.target.value as "EXPANDED" | "BUSINESS" } : x)))
                          }
                          className="px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm"
                        >
                          <option value="EXPANDED">Expanded W/Tax</option>
                          <option value="BUSINESS">Business Tax</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        {(
                          [
                            ["m1", "1st Mo."],
                            ["m2", "2nd Mo."],
                            ["m3", "3rd Mo."],
                            ["withheld", "W/Held"],
                          ] as const
                        ).map(([k, ph]) => (
                          <input
                            key={k}
                            type="number"
                            min="0"
                            step="0.01"
                            value={(l as any)[k]}
                            onChange={(e) =>
                              setLines(lines.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))
                            }
                            placeholder={ph}
                            className="px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm font-mono"
                          />
                        ))}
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
            </div>
            <div className="flex gap-3 px-6 py-4 border-t border-[#e2e8f0] shrink-0 bg-white rounded-b-xl">
                <button
                  onClick={() => {
                    setShowAdd(false);
                    resetForm();
                  }}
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
                  {editingId ? "Save Changes" : "Save Draft"}
                </button>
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

      {viewingRow && (
        <BirFormDetail
          form={viewingRow as any}
          onClose={() => setViewingRow(null)}
        />
      )}
    </div>
  );
}
