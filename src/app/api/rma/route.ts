/*
App Name: CWL Hardware
App Client: CWL Hardware
Author: James Bryant D. Espino
URL: https://github.com/Jamespino20
Last Update Date: Oct 27, 2026
*/

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { applyStockChanges } from "@/actions/transactions";

const AGENT_SECRET = process.env.AGENT_API_SECRET;

function auth(req: NextRequest): NextResponse | null {
  const token = req.headers.get("authorization");
  if (!AGENT_SECRET || token !== `Bearer ${AGENT_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return null;
}

export async function POST(req: NextRequest) {
  const unauthorized = auth(req);
  if (unauthorized) return unauthorized;

  try {
    const body = await req.json();
    const idempotencyKey =
      req.headers.get("x-idempotency-key") || body.idempotencyKey || null;
    if (idempotencyKey) {
      const existing = await prisma.transaction.findUnique({
        where: { idempotencyKey },
        include: { items: true },
      });
      if (existing) {
        return NextResponse.json({
          status: "created",
          receiptNumber: existing.receiptNumber,
          transactionId: existing.id,
          buyerId: existing.buyerId,
          deduped: true,
        });
      }
    }
    const {
      buyerName,
      buyerAddress,
      buyerContact,
      sellerId,
      sellerName = "Agent",
      transactionType,
      grandTotal,
      paymentMethod,
      isCredit = false,
      creditDueDate,
      returnForReceiptNumber,
      items,
    } = body;

    if (!buyerName || !transactionType || !grandTotal || !items || items.length === 0) {
      return NextResponse.json({ error: "missing required fields" }, { status: 400 });
    }

    // Validate original receipt for Return type
    let originalReceipt: any = null;
    if (transactionType === "Return" && returnForReceiptNumber) {
      originalReceipt = await prisma.transaction.findFirst({
        where: { receiptNumber: Number(returnForReceiptNumber) },
        include: { items: true },
      });
      if (!originalReceipt) {
        return NextResponse.json({ error: "original receipt not found" }, { status: 404 });
      }
      if (originalReceipt.transactionStatus === "Cancelled") {
        return NextResponse.json({ error: "original receipt is cancelled" }, { status: 400 });
      }
    }

    // Resolve products
    const productIds: number[] = [...new Set(items.map((i: any) => i.productId))] as number[];
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, productName: true, quantity: true },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    // Stock validation for Damage
    if (transactionType === "Damage") {
      for (const item of items) {
        const p = productMap.get(item.productId);
        if (!p) return NextResponse.json({ error: `product ${item.productId} not found` }, { status: 400 });
        if ((p.quantity || 0) < item.quantity) {
          return NextResponse.json({ error: `insufficient stock for ${p.productName}` }, { status: 400 });
        }
      }
    }

    // Determine next receipt number
    const last = await prisma.transaction.findFirst({
      orderBy: { receiptNumber: "desc" },
      select: { receiptNumber: true },
    });
    const receiptNumber = (last?.receiptNumber ?? 1000) + 1;

    // Look up or create buyer
    let buyer = await prisma.buyer.findFirst({ where: { name: buyerName } });
    if (!buyer) {
      buyer = await prisma.buyer.create({
        data: {
          name: buyerName,
          address: buyerAddress || null,
          phone: buyerContact || null,
          totalOrders: 1,
          totalSpent: 0,
        },
      });
    }

    // Create transaction + items (idempotent when key supplied)
    const transaction = await prisma.transaction.create({
      data: {
        receiptNumber,
        idempotencyKey,
        buyerName,
        buyerAddress: buyerAddress || "",
        buyerContact: buyerContact || "",
        sellerId: sellerId || undefined,
        sellerName,
        transactionType,
        transactionStatus: "Completed",
        transactionDate: new Date(),
        grandTotal: Number(grandTotal),
        paymentMethod,
        isCredit,
        creditDueDate: creditDueDate ? new Date(creditDueDate) : null,
        returnForReceiptNumber: returnForReceiptNumber ? Number(returnForReceiptNumber) : null,
        buyerId: buyer.id,
        items: {
          create: items.map((i: any) => {
            const p = productMap.get(i.productId);
            return {
              productId: i.productId,
              productName: i.productName || p?.productName || `Product #${i.productId}`,
              quantity: i.quantity,
              unitPrice: i.unitPrice,
              totalPrice: i.totalPrice,
              costPrice: i.costPrice,
            };
          }),
        },
        deliveryMethod: "WalkIn",
      },
      include: { items: true },
    });

    // Apply stock changes
    await applyStockChanges(transactionType, items.map((i: any) => ({ productId: i.productId, quantity: i.quantity })));

    // Credit settlement
    if (isCredit && buyer) {
      await prisma.buyer.update({
        where: { id: buyer.id },
        data: {
          creditBalance: transactionType === "Return"
            ? { decrement: Number(grandTotal) }
            : { increment: 0 },
        },
      });
    }

    return NextResponse.json({
      status: "created",
      receiptNumber,
      transactionId: transaction.id,
      buyerId: buyer.id,
    }, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "internal error" }, { status: 500 });
  }
}
