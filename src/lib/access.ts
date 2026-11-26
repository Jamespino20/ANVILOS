/*
App Name: CWL Hardware
App Client: CWL Hardware
Author: James Bryant D. Espino
URL: https://github.com/Jamespino20
Last Update Date: July 11, 2026
*/

export type AppRole = "SUPERADMIN" | "ADMIN" | "STAFF";

export const STAFF_PATHS = [
  "/pos",
  "/categories",
  "/brands",
  "/transactions",
  "/inventory",
  "/suppliers",
  "/buyers",
  "/restocks",
  "/notifications",
  "/orders",
  "/downloadables",
];

export const SUPERADMIN_PATHS = [
  "/bir-review",
  "/analytics",
  "/audit-log",
  "/users",
  "/roles",
];

export const ADMIN_PATHS = [...SUPERADMIN_PATHS, "/finance", "/bir-forms"];

export function isSuperAdminRole(role?: string | null) {
  return role === "SUPERADMIN";
}

export function isAdminRole(role?: string | null) {
  return role === "ADMIN" || role === "SUPERADMIN";
}

export function canAccessPath(
  role: string | null | undefined,
  pathname: string,
) {
  // ABAC-aligned path policy (role + lane):
  // SUPERADMIN → all; ADMIN → all except SUPERADMIN_PATHS;
  // STAFF → STAFF_PATHS only.
  if (isSuperAdminRole(role)) return true;
  if (isAdminRole(role)) {
    return !SUPERADMIN_PATHS.some(
      (path) => pathname === path || pathname.startsWith(`${path}/`),
    );
  }
  return STAFF_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

export function actionFingerprint(session: any) {
  const user = session?.user;
  const id = user?.id || user?.sellerId || "unknown";
  const name = user?.name || user?.username || "Unknown";
  const role = user?.role || "UNKNOWN";
  return `${name} [${role} #${id}]`;
}
