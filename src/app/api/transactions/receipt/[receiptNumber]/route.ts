/*
App Name: CWL Hardware
App Client: CWL Hardware
Author: James Bryant D. Espino
URL: https://github.com/Jamespino20
Last Update Date: Oct 27, 2026
*/

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const AGENT_SECRET = process.env.AGENT_API_SECRET;

function auth(req: NextRequest): NextResponse | null {
  const token = req.headers.get("authorization");
  if (!AGENT_SECRET || token !== `Bearer ${AGENT_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return null;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ receiptNumber: string }> },
) {
  const unauthorized = auth(req);
  if (unauthorized) return unauthorized;

  try {
    const { receiptNumber } = await params;
    const transaction = await prisma.transaction.findFirst({
      where: { receiptNumber: Number(receiptNumber) },
      include: {
        items: { include: { product: true } },
        buyer: true,
      },
    });
    if (!transaction) {
      return NextResponse.json({ error: "receipt not found" }, { status: 404 });
    }
    return NextResponse.json(transaction);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "internal error" }, { status: 500 });
  }
}
