/*
App Name: CWL Hardware — Roles (SLU-style ABAC)
Author: James Bryant D. Espino
Named roles with granular per-module permissions. Superadmin-only lane.
*/

"use server";

import {
  prisma,
  revalidatePath,
  logAudit,
  requireAbility,
  safeCall,
} from "./_shared";
import { PERMISSION_MODULES, type PermissionMap } from "@/lib/permissions";

function sanitizePermissions(input: unknown): PermissionMap {
  const out: PermissionMap = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) return out;
  for (const mod of PERMISSION_MODULES) {
    const raw = (input as Record<string, unknown>)[mod.key];
    if (!Array.isArray(raw)) continue;
    out[mod.key] = raw.filter(
      (a): a is string =>
        typeof a === "string" && mod.actions.includes(a),
    );
  }
  return out;
}

export async function getRoles() {
  return safeCall(async () => {
    await requireAbility("view", "roles");
    const roles = await prisma.role.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { users: true } } },
    });
    return roles.map((r) => ({
      ...r,
      _count: r._count,
    }));
  });
}

export async function createRole(data: { name: string; permissions: PermissionMap }) {
  return safeCall(async () => {
    await requireAbility("create", "roles");
    const name = data.name.trim().replace(/\s+/g, " ");
    if (!name) throw new Error("Role name is required.");
    const existing = await prisma.role.findUnique({ where: { name } });
    if (existing) throw new Error("A role with this name already exists.");
    const role = await prisma.role.create({
      data: { name, permissions: JSON.stringify(sanitizePermissions(data.permissions)) },
    });
    await logAudit("System", "Create Role", `${name} created`);
    revalidatePath("/roles");
    return role;
  });
}

export async function updateRole(
  id: number,
  data: { name?: string; permissions?: PermissionMap },
) {
  return safeCall(async () => {
    await requireAbility("update", "roles");
    const updateData: any = {};
    if (data.name !== undefined) {
      const name = data.name.trim().replace(/\s+/g, " ");
      if (!name) throw new Error("Role name is required.");
      const clash = await prisma.role.findFirst({
        where: { name, id: { not: id } },
      });
      if (clash) throw new Error("A role with this name already exists.");
      updateData.name = name;
    }
    if (data.permissions !== undefined) {
      updateData.permissions = JSON.stringify(sanitizePermissions(data.permissions));
    }
    const role = await prisma.role.update({ where: { id }, data: updateData });
    await logAudit("System", "Update Role", `${role.name} (#${id}) updated`);
    revalidatePath("/roles");
    return role;
  });
}

export async function deleteRole(id: number) {
  return safeCall(async () => {
    await requireAbility("delete", "roles");
    const role = await prisma.role.findUniqueOrThrow({
      where: { id },
      include: { _count: { select: { users: true } } },
    });
    if (role.isSystem) throw new Error("System roles cannot be deleted.");
    if (role._count.users > 0) {
      throw new Error(
        `Cannot delete "${role.name}" — ${role._count.users} user(s) still assigned. Reassign them first.`,
      );
    }
    await prisma.role.delete({ where: { id } });
    await logAudit("System", "Delete Role", `${role.name} (#${id}) deleted`);
    revalidatePath("/roles");
  });
}

export async function assignRole(userId: number, roleId: number | null) {
  return safeCall(async () => {
    await requireAbility("update", "users");
    const target = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (target.role !== "SUPERADMIN") {
      // Reuse the existing privilege discipline: only SUPERADMIN touches ADMIN+.
      const session = await import("@/lib/auth").then((m) => m.auth());
      const currentRole = (session?.user as any)?.role;
      if (currentRole !== "SUPERADMIN") {
        throw new Error("Only SUPERADMIN can assign access roles");
      }
    }
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { roleId },
      include: { accessRole: { select: { id: true, name: true } } },
    });
    await logAudit(
      "System",
      "Assign Role",
      `${target.sellerName} → ${updated.accessRole?.name || "enum fallback"}`,
    );
    revalidatePath("/users");
    revalidatePath("/roles");
    return updated;
  });
}
