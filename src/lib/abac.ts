/*
App Name: CWL Hardware
App Client: CWL Hardware
Author: James Bryant D. Espino
ABAC policy engine — attribute-based access control.
Complements RBAC (role) with attributes: isActive, totpEnabled,
emailVerified, ownership (sellerId), amount thresholds, and context.
*/

import type { AppRole } from "./access";
import {
  RESOURCE_MODULE,
  hasPermission,
  modulePermission,
  type PermissionMap,
} from "./permissions";

export type AbacAction =
  | "view"
  | "create"
  | "update"
  | "delete"
  | "approve"
  | "reject"
  | "export"
  | "submit";

export type AbacResource =
  | "pos"
  | "finance"
  | "bir-form"
  | "bir-review"
  | "analytics"
  | "audit-log"
  | "users"
  | "roles"
  | "inventory"
  | "transactions"
  | "buyers"
  | "suppliers";

export interface AbacSubject {
  id: number;
  role: AppRole | string | null | undefined;
  isActive: boolean;
  totpEnabled?: boolean | null;
  emailVerified?: Date | string | null;
  /** Assigned Role permission map (SLU-style). Null → legacy enum policy. */
  permissions?: PermissionMap | null;
}

export interface AbacContext {
  ownerId?: number | null;
  amount?: number | null;
  totpVerified?: boolean;
}

export interface AbacDecision {
  allow: boolean;
  reason: string;
}

const SUPERADMIN_ONLY: AbacResource[] = [
  "bir-review",
  "analytics",
  "audit-log",
  "users",
];

const ADMIN_ONLY: AbacResource[] = ["finance", "bir-form"];

export function evaluateAbac(
  subject: AbacSubject | null | undefined,
  action: AbacAction,
  resource: AbacResource,
  ctx: AbacContext = {},
): AbacDecision {
  if (!subject?.id) return { allow: false, reason: "Unauthenticated" };
  if (!subject.isActive) return { allow: false, reason: "Account deactivated" };

  // Assigned-role path (SLU-style): the permission map decides.
  // Legacy enum lanes below apply only when no role is assigned.
  if (subject.permissions) {
    const module = RESOURCE_MODULE[resource];
    const need = modulePermission(module, action);
    const granted = module
      ? (subject.permissions[module] || []).includes(need)
      : false;
    if (!granted) {
      return {
        allow: false,
        reason: `Role lacks ${need} on ${module || resource}`,
      };
    }
    // Sensitive approvals need TOTP bound (account) or proven (session)
    if (
      (action === "approve" || action === "reject") &&
      (resource === "bir-review" || resource === "users")
    ) {
      if (!subject.totpEnabled && !ctx.totpVerified) {
        return {
          allow: false,
          reason: "Approval requires TOTP 2FA enabled",
        };
      }
    }
    // Amount guard survives the role path unless the role can Approve
    if (
      resource === "transactions" &&
      (action === "update" || action === "delete") &&
      (ctx.amount ?? 0) > 50000
    ) {
      if (!hasPermission(subject.permissions, "TRANSACTIONS", "approve")) {
        return {
          allow: false,
          reason: "Transactions above ₱50,000 need Approve permission",
        };
      }
    }
    // Ownership guard for record mutation without a lane override
    if (
      (resource === "transactions" || resource === "pos") &&
      (action === "update" || action === "delete") &&
      ctx.ownerId != null &&
      ctx.ownerId !== subject.id &&
      subject.role !== "SUPERADMIN"
    ) {
      return { allow: false, reason: "Can only modify own records" };
    }
    return { allow: true, reason: "Role permission grant" };
  }

  const role = subject.role as AppRole;

  // SUPERADMIN — full access, but sensitive approvals want TOTP bound
  if (role === "SUPERADMIN") {
    if (
      (action === "approve" || action === "reject") &&
      (resource === "bir-review" || resource === "users")
    ) {
      if (!subject.totpEnabled && !ctx.totpVerified) {
        return {
          allow: false,
          reason: "Superadmin approval requires TOTP 2FA enabled",
        };
      }
    }
    return { allow: true, reason: "Superadmin allow" };
  }

  // ADMIN lane — Finances + BIR Forms, no superadmin lanes
  if (role === "ADMIN") {
    if ((SUPERADMIN_ONLY as string[]).includes(resource)) {
      return { allow: false, reason: `${resource} is Superadmin-only` };
    }
    if (action === "approve" || action === "reject") {
      return { allow: false, reason: "Approvals are Superadmin-only" };
    }
    // Amount guard: large adjustments need superadmin (ABAC threshold, not just role)
    if (
      resource === "transactions" &&
      (action === "update" || action === "delete") &&
      (ctx.amount ?? 0) > 50000
    ) {
      return {
        allow: false,
        reason: "Transactions above ₱50,000 need Superadmin review",
      };
    }
    return { allow: true, reason: "Admin allow" };
  }

  // STAFF lane — POS only (+ read own records), no finance/BIR/analytics/audit/users
  if (role === "STAFF") {
    if (
      (SUPERADMIN_ONLY as string[]).includes(resource) ||
      (ADMIN_ONLY as string[]).includes(resource)
    ) {
      return { allow: false, reason: `${resource} requires Admin or higher` };
    }
    if (resource === "pos" || resource === "transactions") {
      if (action === "view" || action === "create" || action === "submit") {
        return { allow: true, reason: "Staff POS allow" };
      }
      // Ownership: staff can only mutate their own records
      if (
        (action === "update" || action === "delete") &&
        ctx.ownerId != null &&
        ctx.ownerId !== subject.id
      ) {
        return { allow: false, reason: "Staff can only modify own records" };
      }
      if (action === "update" || action === "delete") {
        return { allow: true, reason: "Staff own-record allow" };
      }
      return { allow: false, reason: "Staff action not permitted" };
    }
    if (resource === "inventory" || resource === "buyers" || resource === "suppliers") {
      if (action === "view" || action === "create") {
        return { allow: true, reason: "Staff catalog allow" };
      }
      return { allow: false, reason: "Staff cannot modify catalog" };
    }
    return { allow: false, reason: "Staff action not permitted" };
  }

  return { allow: false, reason: "Unknown role" };
}

export function abacPathPolicy(
  subject: AbacSubject | null | undefined,
  pathname: string,
): AbacDecision {
  const map: [string, AbacResource][] = [
    ["/pos", "pos"],
    ["/finance", "finance"],
    ["/bir-forms", "bir-form"],
    ["/bir-review", "bir-review"],
    ["/analytics", "analytics"],
    ["/audit-log", "audit-log"],
    ["/users", "users"],
    ["/inventory", "inventory"],
    ["/transactions", "transactions"],
    ["/buyers", "buyers"],
    ["/suppliers", "suppliers"],
  ];
  const hit = map.find(([p]) => pathname === p || pathname.startsWith(`${p}/`));
  if (!hit) return { allow: true, reason: "Public or unguarded path" };
  return evaluateAbac(subject, "view", hit[1]);
}
