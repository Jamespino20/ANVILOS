/*
App Name: CWL Hardware
App Client: CWL Hardware
Author: James Bryant D. Espino
Superadmin Analytics — cross-module overview (sales, BIR pipeline, access).
ABAC-gated: analytics view is Superadmin-only.
*/

"use server";

import { prisma, requireAbility, safeCall } from "./_shared";

export async function getAnalyticsOverview() {
  return safeCall(async () => {
    await requireAbility("view", "analytics");
    const [
      salesByType,
      salesByStatus,
      topBuyers,
      lowStock,
      birByStatus,
      recentAudits,
      userCounts,
    ] = await Promise.all([
      prisma.transaction.groupBy({
        by: ["transactionType"],
        _count: true,
        _sum: { grandTotal: true },
        where: { transactionStatus: "Completed" },
      }),
      prisma.transaction.groupBy({
        by: ["transactionStatus"],
        _count: true,
        where: { transactionStatus: { not: "Completed" } },
      }),
      prisma.buyer.findMany({
        orderBy: { totalSpent: "desc" },
        take: 10,
        select: { id: true, name: true, totalOrders: true, totalSpent: true },
      }),
      prisma.product.findMany({
        where: { quantity: { lte: prisma.product.fields.minThreshold } },
        orderBy: { quantity: "asc" },
        take: 10,
        select: { id: true, productName: true, quantity: true, minThreshold: true },
      }),
      prisma.birForm.groupBy({ by: ["status"], _count: true }),
      prisma.auditLog.findMany({
        orderBy: { logTime: "desc" },
        take: 15,
        include: { seller: { select: { sellerName: true } } },
      }),
      prisma.user.groupBy({ by: ["role"], _count: true }),
    ]);

    return {
      salesByType: salesByType.map((s) => ({
        type: s.transactionType,
        count: s._count,
        total: Number(s._sum.grandTotal || 0),
      })),
      pendingByStatus: salesByStatus.map((s) => ({
        status: s.transactionStatus,
        count: s._count,
      })),
      topBuyers: topBuyers.map((b) => ({
        ...b,
        totalSpent: Number(b.totalSpent),
      })),
      lowStock,
      birByStatus: birByStatus.map((b) => ({ status: b.status, count: b._count })),
      recentAudits,
      userCounts: userCounts.map((u) => ({ role: u.role, count: u._count })),
    };
  });
}
