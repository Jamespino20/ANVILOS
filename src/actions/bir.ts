/*
App Name: CWL Hardware
App Client: CWL Hardware
Author: James Bryant D. Espino
BIR filings — Admin prepares, Superadmin checks (ABAC-gated).
*/

"use server";

import {
  prisma,
  revalidatePath,
  logAudit,
  auth,
  requireAbility,
  safeCall,
} from "./_shared";

export type BirFormInput = {
  formType: "VAT_2550Q" | "ITR_1701Q" | "WITHHOLDING_2307" | "ALPHALIST" | "EIS_SALES_REPORT";
  periodStart: string;
  periodEnd: string;
  grossSales?: number;
  vatPayable?: number;
  taxDue?: number;
  payeeName?: string;
  payeeTin?: string;
  payeeAddress?: string;
  payorName?: string;
  payorTin?: string;
  payorAddress?: string;
  payload?: string;
  lines?: {
    description: string;
    atcCode?: string;
    amount: number;
    taxRate?: number;
    taxWithheld?: number;
  }[];
};

export async function getBirForms(opts?: { status?: string }) {
  return safeCall(async () => {
    await auth();
    const where: any = {};
    if (opts?.status) where.status = opts.status;
    return prisma.birForm.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        preparedBy: { select: { sellerName: true } },
        reviewedBy: { select: { sellerName: true } },
        lines: true,
      },
      take: 200,
    });
  });
}

export async function createBirForm(data: BirFormInput) {
  return safeCall(async () => {
    const session = await requireAbility("create", "bir-form");
    const preparerId = Number(
      (session.user as any)?.id ?? (session.user as any)?.sellerId ?? 0,
    );
    const form = await prisma.birForm.create({
      data: {
        formType: data.formType as any,
        periodStart: new Date(data.periodStart),
        periodEnd: new Date(data.periodEnd),
        grossSales: data.grossSales ?? 0,
        vatPayable: data.vatPayable ?? 0,
        taxDue: data.taxDue ?? 0,
        payeeName: data.payeeName || null,
        payeeTin: data.payeeTin || null,
        payeeAddress: data.payeeAddress || null,
        payorName: data.payorName || "CWL Hardware",
        payorTin: data.payorTin || null,
        payorAddress: data.payorAddress || null,
        payload: data.payload || null,
        status: "DRAFT",
        preparedById: preparerId,
        ...(data.lines?.length
          ? {
              lines: {
                create: data.lines.map((l) => ({
                  description: l.description,
                  atcCode: l.atcCode || null,
                  amount: l.amount,
                  taxRate: l.taxRate ?? 0,
                  taxWithheld:
                    l.taxWithheld ?? (l.amount * (l.taxRate ?? 0)) / 100,
                })),
              },
            }
          : {}),
      },
    });
    await logAudit(
      "System",
      "Create BIR Form",
      `${data.formType} ${data.periodStart}–${data.periodEnd} drafted (#${form.id})`,
    );
    revalidatePath("/bir-forms");
    return form;
  });
}

export async function submitBirForm(id: number) {
  return safeCall(async () => {
    const session = await requireAbility("submit", "bir-form");
    const actorId = Number(
      (session.user as any)?.id ?? (session.user as any)?.sellerId ?? 0,
    );
    const existing = await prisma.birForm.findUniqueOrThrow({ where: { id } });
    if (existing.status !== "DRAFT" && existing.status !== "REJECTED") {
      throw new Error("Only DRAFT or REJECTED forms can be submitted");
    }
    const updated = await prisma.birForm.update({
      where: { id },
      data: {
        status: "SUBMITTED",
        submittedAt: new Date(),
        preparedById: existing.preparedById ?? actorId,
      },
    });
    await logAudit("System", "Submit BIR Form", `#${id} submitted for review`);
    revalidatePath("/bir-forms");
    revalidatePath("/bir-review");
    return updated;
  });
}

export async function reviewBirForm(
  id: number,
  decision: "APPROVED" | "REJECTED" | "FILED",
  remarks?: string,
) {
  return safeCall(async () => {
    const session = await requireAbility(
      decision === "APPROVED" || decision === "FILED" ? "approve" : "reject",
      "bir-review",
    );
    const reviewerId = Number(
      (session.user as any)?.id ?? (session.user as any)?.sellerId ?? 0,
    );
    const existing = await prisma.birForm.findUniqueOrThrow({ where: { id } });
    if (existing.status !== "SUBMITTED" && decision !== "FILED") {
      throw new Error("Only SUBMITTED forms can be approved or rejected");
    }
    if (decision === "FILED" && existing.status !== "APPROVED") {
      throw new Error("Only APPROVED forms can be marked FILED");
    }
    const updated = await prisma.birForm.update({
      where: { id },
      data: {
        status: decision as any,
        reviewedById: reviewerId,
        remarks: remarks || null,
        decidedAt: new Date(),
        ...(decision === "FILED" ? { filedAt: new Date() } : {}),
      },
    });
    await logAudit(
      "System",
      `${decision === "APPROVED" ? "Approve" : decision === "FILED" ? "File" : "Reject"} BIR Form`,
      `#${id} → ${decision}${remarks ? `: ${remarks}` : ""}`,
    );
    revalidatePath("/bir-forms");
    revalidatePath("/bir-review");
    return updated;
  });
}

export async function getBirForm(id: number) {
  return safeCall(async () => {
    await auth();
    return prisma.birForm.findUniqueOrThrow({
      where: { id },
      include: {
        preparedBy: { select: { sellerName: true } },
        reviewedBy: { select: { sellerName: true } },
        lines: { orderBy: { id: "asc" } },
      },
    });
  });
}

export async function updateBirForm(
  id: number,
  data: Partial<BirFormInput>,
) {
  return safeCall(async () => {
    await requireAbility("update", "bir-form");
    const existing = await prisma.birForm.findUniqueOrThrow({ where: { id } });
    if (existing.status !== "DRAFT" && existing.status !== "REJECTED") {
      throw new Error("Only DRAFT or REJECTED filings can be edited");
    }
    const { lines, ...header } = data;
    const updated = await prisma.birForm.update({
      where: { id },
      data: {
        ...(header.formType ? { formType: header.formType as any } : {}),
        ...(header.periodStart ? { periodStart: new Date(header.periodStart) } : {}),
        ...(header.periodEnd ? { periodEnd: new Date(header.periodEnd) } : {}),
        ...(header.grossSales !== undefined ? { grossSales: header.grossSales } : {}),
        ...(header.vatPayable !== undefined ? { vatPayable: header.vatPayable } : {}),
        ...(header.taxDue !== undefined ? { taxDue: header.taxDue } : {}),
        ...(header.payeeName !== undefined ? { payeeName: header.payeeName || null } : {}),
        ...(header.payeeTin !== undefined ? { payeeTin: header.payeeTin || null } : {}),
        ...(header.payeeAddress !== undefined ? { payeeAddress: header.payeeAddress || null } : {}),
        ...(header.payorName !== undefined ? { payorName: header.payorName || null } : {}),
        ...(header.payorTin !== undefined ? { payorTin: header.payorTin || null } : {}),
        ...(header.payorAddress !== undefined ? { payorAddress: header.payorAddress || null } : {}),
        ...(header.payload !== undefined ? { payload: header.payload || null } : {}),
      },
      include: { lines: true },
    });
    if (lines) {
      await prisma.birFormLine.deleteMany({ where: { birFormId: id } });
      if (lines.length > 0) {
        await prisma.birFormLine.createMany({
          data: lines
            .filter((l) => l.description.trim() && Number(l.amount) > 0)
            .map((l) => ({
              birFormId: id,
              description: l.description.trim(),
              atcCode: l.atcCode || null,
              amount: l.amount,
              taxRate: l.taxRate ?? 0,
              taxWithheld: l.taxWithheld ?? (l.amount * (l.taxRate ?? 0)) / 100,
            })),
        });
      }
    }
    await logAudit("System", "Edit BIR Form", `#${id} edited`);
    revalidatePath("/bir-forms");
    revalidatePath("/bir-review");
    return updated;
  });
}

export async function deleteBirForm(id: number) {
  return safeCall(async () => {
    await requireAbility("delete", "bir-form");
    const existing = await prisma.birForm.findUniqueOrThrow({ where: { id } });
    if (existing.status !== "DRAFT" && existing.status !== "REJECTED") {
      throw new Error("Only DRAFT or REJECTED forms can be deleted");
    }
    await prisma.birForm.delete({ where: { id } });
    await logAudit("System", "Delete BIR Form", `#${id} deleted`);
    revalidatePath("/bir-forms");
  });
}
