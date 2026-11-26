/*
Permission catalog — single source of truth for the Roles UI and the ABAC
engine. Module/action vocabulary mirrors the SLU roles screen (per-module
pills: View/Create/Edit/Delete + Approve/Submit/Export where meaningful).
*/

import type { AbacAction, AbacResource } from "./abac";

export interface PermissionModule {
  key: string;
  label: string;
  actions: string[];
}

export const PERMISSION_MODULES: PermissionModule[] = [
  { key: "POS", label: "POS Terminal", actions: ["View", "Create"] },
  { key: "TRANSACTIONS", label: "Transactions", actions: ["View", "Create", "Edit", "Delete", "Approve"] },
  { key: "INVENTORY", label: "Inventory", actions: ["View", "Create", "Edit", "Delete"] },
  { key: "SUPPLIERS", label: "Suppliers", actions: ["View", "Create", "Edit", "Delete"] },
  { key: "BUYERS", label: "Buyers", actions: ["View", "Create", "Edit", "Delete"] },
  { key: "FINANCE", label: "Finance", actions: ["View", "Export"] },
  { key: "BIR_FORMS", label: "BIR Forms", actions: ["View", "Create", "Edit", "Submit", "Delete"] },
  { key: "BIR_REVIEW", label: "BIR Review", actions: ["View", "Approve"] },
  { key: "ANALYTICS", label: "Analytics", actions: ["View"] },
  { key: "AUDIT", label: "Audit", actions: ["View Logs"] },
  { key: "USERS", label: "Users", actions: ["View", "Create", "Edit", "Delete"] },
  { key: "ROLES", label: "Roles", actions: ["View", "Create", "Edit", "Delete"] },
  { key: "SETTINGS", label: "Settings", actions: ["View", "Edit"] },
];

export type PermissionMap = Record<string, string[]>;

export const RESOURCE_MODULE: Record<AbacResource, string> = {
  pos: "POS",
  transactions: "TRANSACTIONS",
  inventory: "INVENTORY",
  suppliers: "SUPPLIERS",
  buyers: "BUYERS",
  finance: "FINANCE",
  "bir-form": "BIR_FORMS",
  "bir-review": "BIR_REVIEW",
  analytics: "ANALYTICS",
  "audit-log": "AUDIT",
  users: "USERS",
  roles: "ROLES",
};

export function actionToPermission(action: AbacAction): string {
  switch (action) {
    case "view":
      return "View";
    case "create":
      return "Create";
    case "update":
      return "Edit";
    case "delete":
      return "Delete";
    case "approve":
    case "reject":
      return "Approve";
    case "submit":
      return "Submit";
    case "export":
      return "Export";
  }
}

/** AUDIT uses "View Logs" instead of "View". */
export function modulePermission(
  module: string,
  action: AbacAction,
): string {
  if (module === "AUDIT" && action === "view") return "View Logs";
  return actionToPermission(action);
}

export function hasPermission(
  map: PermissionMap | null | undefined,
  module: string,
  action: AbacAction,
): boolean {
  if (!map) return false;
  return (map[module] || []).includes(modulePermission(module, action));
}

export function countSelected(map: PermissionMap): number {
  return Object.values(map).reduce((n, arr) => n + arr.length, 0);
}

export function countTotal(): number {
  return PERMISSION_MODULES.reduce((n, m) => n + m.actions.length, 0);
}

export function parsePermissions(raw: string | null | undefined): PermissionMap {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as PermissionMap;
    }
    return {};
  } catch {
    return {};
  }
}

/** Seed defaults — mirror the legacy enum-lane policy. */
export const DEFAULT_ROLE_PERMISSIONS: Record<string, PermissionMap> = {
  Superadmin: Object.fromEntries(
    PERMISSION_MODULES.map((m) => [m.key, [...m.actions]]),
  ),
  Administrator: {
    POS: ["View", "Create"],
    TRANSACTIONS: ["View", "Create", "Edit", "Delete"],
    INVENTORY: ["View", "Create", "Edit", "Delete"],
    SUPPLIERS: ["View", "Create", "Edit", "Delete"],
    BUYERS: ["View", "Create", "Edit", "Delete"],
    FINANCE: ["View", "Export"],
    BIR_FORMS: ["View", "Create", "Edit", "Submit", "Delete"],
    SETTINGS: ["View", "Edit"],
  },
  Staff: {
    POS: ["View", "Create"],
    TRANSACTIONS: ["View", "Create"],
    INVENTORY: ["View", "Create"],
    SUPPLIERS: ["View", "Create"],
    BUYERS: ["View", "Create"],
  },
};
