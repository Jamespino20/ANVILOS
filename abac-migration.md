# ABAC Migration Plan

## Goal
Replace hardcoded RBAC (SUPERADMIN/ADMIN/STAFF) with attribute-based access control where roles define permission ceilings and users get a configurable subset of permissions.

---

## Permission Schema (Module + Action = ~48 permissions)

```
Module          | Actions
----------------|------------------------------------------
dashboard       | view
finance         | view
pos             | view, create, edit, delete
orders          | view, create, edit, delete
transactions    | view, create, edit, delete
buyers          | view, create, edit, delete
inventory       | view, create, edit, delete, adjust_stock
categories      | view, create, edit, delete
brands          | view, create, edit, delete
suppliers       | view, create, edit, delete
restocks        | view, create, edit, delete
users           | view, create, edit, delete, manage_roles
audit_log       | view
downloadables   | view, create, edit, delete
notifications   | view, create, edit, delete
settings        | view, edit
```

---

## Tasks

### Phase 1: Schema + Permission Definitions

- [ ] **1. Add `Permission` model + `UserRolePermission` junction to Prisma schema**
  - `Permission`: id, module, action, key (unique composite: module+action)
  - `UserRolePermission`: id, role (UserRole enum), permissionId
  - Seed ~48 default permissions
  - Generate + migrate
  - Verify: `npx prisma db push` succeeds, permissions table has 48 rows

- [ ] **2. Create `src/lib/permissions.ts` — permission constants + helper functions**
  - `ALL_PERMISSIONS` array of `{ module, action, key }` objects
  - `PERMISSIONS_BY_ROLE` — default ceiling per role (SUPERADMIN=all, ADMIN=all-except users.manage_roles/debug, STAFF=limited)
  - `hasPermission(userPermissions: string[], permission: string): boolean`
  - `getPermissionsForRole(role: AppRole): string[]` — returns default ceiling
  - Verify: import and call functions in a test script

### Phase 2: Auth + Session

- [ ] **3. Update `prisma/schema.prisma` User model — no new field needed**
  - Permissions are resolved from `UserRolePermission` table via role
  - User-level overrides come from a `UserPermission` table (id, userId, permissionId, granted boolean)
  - Add `UserPermission` model: id, userId, permissionId, granted
  - Verify: schema compiles

- [ ] **4. Update `src/lib/auth.ts` — session carries permissions**
  - In JWT callback: fetch role permissions from DB, merge with user overrides
  - Store `permissions: string[]` in token and session
  - Session type: add `user.permissions: string[]`
  - Verify: login, inspect JWT — permissions array present

### Phase 3: Core Access Control

- [ ] **5. Rewrite `src/lib/access.ts`**
  - Keep `AppRole` type, `actionFingerprint`
  - Remove `STAFF_PATHS`, `isAdminRole`, `isSuperAdminRole`, `canAccessPath`
  - Add `hasPermission(session, permission: string): boolean`
  - Add `hasAnyPermission(session, permissions: string[]): boolean`
  - Add `canAccessPath(pathname: string, permissions: string[]): boolean` — maps paths to required permissions
  - Add `PATH_PERMISSION_MAP` — maps each route to its required permission
  - Verify: import and test permission checks

- [ ] **6. Rewrite `src/lib/server-access.ts`**
  - `requirePermission(permission: string)` — returns session or throws
  - `requireAnyPermission(permissions: string[])` — returns session or throws
  - Keep `requireUser()` (auth-only, no permission check) for backward compat
  - Remove `requireAdmin()`, `requireSuperAdmin()` — replace call sites with `requirePermission`
  - Verify: call from a server action, confirm throws on missing permission

- [ ] **7. Update `src/proxy.ts` — middleware uses permissions**
  - Get `session.user.permissions` from JWT
  - Replace `canAccessPath(role, pathname)` with `canAccessPath(pathname, permissions)`
  - Verify: STAFF user with limited permissions gets redirected on forbidden paths

### Phase 4: Server Actions

- [ ] **8. Replace all `requireAdmin()` calls with `requirePermission()`**
  - Map each action to its required permission:
    - `deleteProduct` → `inventory.delete`
    - `adjustStock` → `inventory.adjust_stock`
    - `deleteCategory` → `categories.delete`
    - `createSupplier` → `suppliers.create`
    - `updateTransactionStatus` → `transactions.edit`
    - etc. (full mapping in permissions.ts)
  - Update imports in all 10+ action files
  - Verify: STAFF without `inventory.delete` permission gets "Forbidden" on deleteProduct

- [ ] **9. Replace `requireUser()` calls where needed**
  - Some `requireUser()` calls should become `requirePermission()` for write actions
  - Keep `requireUser()` for read-only actions that any authenticated user can access
  - Verify: permission-gated actions reject unauthorized users

### Phase 5: UI Updates

- [ ] **10. Update sidebar (`src/components/sidebar.tsx`)**
  - Receive `permissions: string[]` from session
  - Replace `canAccessPath(role, item.href)` with `canAccessPath(item.href, permissions)`
  - Verify: STAFF with only `pos.view` sees only POS in sidebar

- [ ] **11. Update Users page (`src/app/(dashboard)/users/client.tsx`)**
  - Add permission checkboxes section below role dropdown
  - Role dropdown sets the ceiling; checkboxes show subset
  - When role changes, auto-check all permissions for that role ceiling
  - "Override" toggle per permission (grant beyond ceiling, or revoke within ceiling)
  - Save via `updateUser` action
  - Verify: create STAFF user, uncheck `inventory.delete`, confirm they can't delete products

- [ ] **12. Update all pages with hardcoded `isAdmin` checks**
  - `dashboard/page.tsx`: replace `isAdminRole` with `hasPermission(session, "dashboard.view")`
  - `inventory/client.tsx`: replace `isAdmin` with permission check
  - `suppliers/page.tsx`: replace `isAdmin` with permission check
  - `users/client.tsx`: replace `currentUserRole === "SUPERADMIN"` with permission check
  - Verify: STAFF with appropriate permissions sees UI elements correctly

### Phase 6: Backward Compatibility + Cleanup

- [ ] **13. Keep role field working**
  - `isSuperAdminRole()` and `isAdminRole()` kept as legacy helpers
  - Role still stored on User model
  - `actionFingerprint` still includes role name
  - Verify: existing code that references role still works

- [ ] **14. Seed default permissions for existing users**
  - Write a migration script: for each existing user, create UserRolePermission entries based on their current role
  - SUPERADMIN → all 48 permissions
  - ADMIN → all except `users.manage_roles`
  - STAFF → POS, categories, brands, transactions, inventory, suppliers, buyers, restocks, notifications, orders, downloadables
  - Verify: existing users have correct permissions after migration

---

## Done When
- [ ] All 48 permissions defined and seeded
- [ ] Session carries permissions array
- [ ] Middleware checks permissions, not roles
- [ ] Server actions use `requirePermission()` instead of `requireAdmin()`
- [ ] Sidebar filters by permissions
- [ ] Users page has role dropdown + permission checkboxes
- [ ] STAFF users can be given custom permission subsets
- [ ] Existing SUPERADMIN/ADMIN users retain full access
- [ ] `npx tsc --noEmit` passes
- [ ] Manual test: create STAFF user, restrict to POS-only, verify access

---

## Notes
- **Permission resolution**: User permissions = (Role default ceiling) ∪ (User overrides)
- **User overrides**: `UserPermission` table with `granted: boolean` — true = grant beyond ceiling, false = revoke within ceiling
- **SUPERADMIN protection**: Only SUPERADMIN can modify `users.manage_roles` permission
- **Audit trail**: `actionFingerprint` continues to include role name for backward compat
- **No breaking changes**: Role field stays, old code paths still work via legacy helpers
