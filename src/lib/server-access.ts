/*
App Name: CWL Hardware
App Client: CWL Hardware
Author: James Bryant D. Espino
URL: https://github.com/Jamespino20
Last Update Date: July 11, 2026
*/

import { auth } from "@/lib/auth";
import { isAdminRole, isSuperAdminRole } from "@/lib/access";
import {
  evaluateAbac,
  type AbacAction,
  type AbacResource,
  type AbacContext,
} from "@/lib/abac";
import { prisma } from "@/lib/prisma";
import { parsePermissions } from "@/lib/permissions";

export async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  if (!isAdminRole((session.user as any).role)) throw new Error("Forbidden");
  return session;
}

export async function requireSuperAdmin() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  if (!isSuperAdminRole((session.user as any).role))
    throw new Error("Forbidden: superadmin only");
  return session;
}

export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  return session as {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      role?: string | null;
      imageUrl?: string | null;
    };
  };
}

/**
 * ABAC gate — checks subject attributes (role, isActive, totp, verified)
 * + resource + action + context (ownership, amount) instead of role alone.
 */
export async function requireAbility(
  action: AbacAction,
  resource: AbacResource,
  ctx: AbacContext = {},
) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  const u = await prisma.user.findUnique({
    where: { id: Number(session.user.id) },
    select: {
      id: true,
      role: true,
      isActive: true,
      totpEnabled: true,
      emailVerified: true,
      accessRole: { select: { permissions: true } },
    },
  });
  if (!u) throw new Error("Unauthorized");
  const decision = evaluateAbac(
    {
      id: u.id,
      role: u.role,
      isActive: u.isActive,
      totpEnabled: u.totpEnabled,
      emailVerified: u.emailVerified,
      permissions: u.accessRole
        ? parsePermissions(u.accessRole.permissions)
        : null,
    },
    action,
    resource,
    {
      ...ctx,
      // Proof this session completed 2FA (set at authorize time).
      // Falls back to caller-supplied ctx on old sessions.
      totpVerified:
        ctx.totpVerified ?? (session.user as any)?.totpVerified ?? false,
    },
  );
  if (!decision.allow) throw new Error(`Forbidden: ${decision.reason}`);
  return session;
}
