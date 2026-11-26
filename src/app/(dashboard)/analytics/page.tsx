/*
App Name: CWL Hardware — Superadmin Analytics
Author: James Bryant D. Espino
Cross-module overview: sales mix, pending pipeline, top buyers, low stock, BIR queue, access.
ABAC-gated server-side (Superadmin-only).
*/

"use client";

import { useState, useEffect } from "react";
import { getAnalyticsOverview } from "@/actions";
import { PageHeader } from "@/components/ui/page-header";
import { CardSkeleton } from "@/components/ui/skeleton";
import { RevenueChart, TxnTypeChart } from "@/components/charts";
import { toast } from "sonner";

type Overview = {
  salesByType: { type: string; count: number; total: number }[];
  pendingByStatus: { status: string; count: number }[];
  topBuyers: { id: number; name: string; totalOrders: number; totalSpent: number }[];
  lowStock: { id: number; productName: string; quantity: number; minThreshold: number }[];
  birByStatus: { status: string; count: number }[];
  recentAudits: { id: number; action: string | null; panel: string | null; logTime: string; seller?: { sellerName: string } | null }[];
  userCounts: { role: string; count: number }[];
};

export default function AnalyticsPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = (await getAnalyticsOverview()) as any;
        if (res?.error) throw new Error(res.error);
        setData(res);
      } catch (e: any) {
        toast.error(e.message || "Analytics unavailable");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <div className="space-y-5">
        <PageHeader title="Analytics" subtitle="Loading..." />
        <CardSkeleton count={4} />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Analytics"
          subtitle="Superadmin cross-module overview."
        />
        <p className="text-sm text-[#94a3b8]">No analytics data available.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        subtitle="Sales mix, pending pipeline, buyers, stock, BIR queue, access."
      />

      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-12 lg:col-span-8 bg-white rounded-xl border border-[#e2e8f0] p-6">
          <h3 className="text-sm font-bold text-[#0e212c] mb-4">
            Sales Mix (Completed)
          </h3>
          <div className="h-60">
            <RevenueChart
              data={data.salesByType.map((s) => ({
                date: s.type,
                total: s.total,
              }))}
            />
          </div>
        </div>
        <div className="col-span-12 lg:col-span-4 bg-white rounded-xl border border-[#e2e8f0] p-6">
          <h3 className="text-sm font-bold text-[#0e212c] mb-4">
            Transaction Mix
          </h3>
          <div className="h-60 flex items-center justify-center">
            <TxnTypeChart
              data={data.salesByType.map((s) => ({
                type: s.type,
                count: s.count,
              }))}
            />
          </div>
        </div>

        <div className="col-span-12 lg:col-span-4 bg-white rounded-xl border border-[#e2e8f0] p-6">
          <h3 className="text-sm font-bold text-[#0e212c] mb-4">BIR Queue</h3>
          <div className="space-y-2">
            {data.birByStatus.map((b) => (
              <div key={b.status} className="flex justify-between text-sm">
                <span className="text-[#64748b]">{b.status}</span>
                <span className="font-bold text-[#0e212c]">{b.count}</span>
              </div>
            ))}
            {data.birByStatus.length === 0 && (
              <p className="text-sm text-[#94a3b8]">No filings yet.</p>
            )}
          </div>
        </div>

        <div className="col-span-12 lg:col-span-4 bg-white rounded-xl border border-[#e2e8f0] p-6">
          <h3 className="text-sm font-bold text-[#0e212c] mb-4">Access Mix</h3>
          <div className="space-y-2">
            {data.userCounts.map((u) => (
              <div key={u.role} className="flex justify-between text-sm">
                <span className="text-[#64748b]">{u.role}</span>
                <span className="font-bold text-[#0e212c]">{u.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="col-span-12 lg:col-span-4 bg-white rounded-xl border border-[#e2e8f0] p-6">
          <h3 className="text-sm font-bold text-[#0e212c] mb-4">
            Pending Pipeline
          </h3>
          <div className="space-y-2">
            {data.pendingByStatus.map((p) => (
              <div key={p.status} className="flex justify-between text-sm">
                <span className="text-[#64748b]">{p.status}</span>
                <span className="font-bold text-[#0e212c]">{p.count}</span>
              </div>
            ))}
            {data.pendingByStatus.length === 0 && (
              <p className="text-sm text-[#94a3b8]">Nothing pending.</p>
            )}
          </div>
        </div>

        <div className="col-span-12 lg:col-span-6 bg-white rounded-xl border border-[#e2e8f0] p-6">
          <h3 className="text-sm font-bold text-[#0e212c] mb-4">Top Buyers</h3>
          <div className="space-y-2">
            {data.topBuyers.map((b) => (
              <div key={b.id} className="flex justify-between text-sm">
                <span className="text-[#0e212c] font-medium">{b.name}</span>
                <span className="font-mono text-[#64748b]">
                  {b.totalOrders} orders ·{" "}
                  {b.totalSpent.toLocaleString("en-PH", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="col-span-12 lg:col-span-6 bg-white rounded-xl border border-[#e2e8f0] p-6">
          <h3 className="text-sm font-bold text-[#0e212c] mb-4">
            Low Stock Watch
          </h3>
          <div className="space-y-2">
            {data.lowStock.map((p) => (
              <div key={p.id} className="flex justify-between text-sm">
                <span className="text-[#0e212c] font-medium">
                  {p.productName}
                </span>
                <span
                  className={`font-mono ${p.quantity === 0 ? "text-rose-600 font-bold" : "text-amber-600 font-bold"}`}
                >
                  {p.quantity} / {p.minThreshold}
                </span>
              </div>
            ))}
            {data.lowStock.length === 0 && (
              <p className="text-sm text-[#94a3b8]">Stock healthy.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
