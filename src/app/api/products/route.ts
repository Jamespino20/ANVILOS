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

export async function GET(req: NextRequest) {
  const unauthorized = auth(req);
  if (unauthorized) return unauthorized;

  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const supplierId = searchParams.get("supplierId");
    const available = searchParams.get("available");

    const where: any = {};
    if (search) where.productName = { contains: search, mode: "insensitive" };
    if (supplierId) where.supplierId = Number(supplierId);
    if (available === "true") where.isAvailable = true;

    const products = await prisma.product.findMany({
      where,
      orderBy: { id: "desc" },
      include: { supplierRel: true },
      take: 50,
    });
    return NextResponse.json(products);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "internal error" }, { status: 500 });
  }
}
