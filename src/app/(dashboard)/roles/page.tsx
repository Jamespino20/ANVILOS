/*
App Name: CWL Hardware — Role Management (SLU-style ABAC)
Author: James Bryant D. Espino
Named roles with granular per-module permissions. Superadmin-only lane.
When a user has a role assigned, the permission map decides (see
src/lib/abac.ts); otherwise the legacy enum-lane policy applies.
*/

"use client";

import { useState, useEffect, useCallback } from "react";
import { getRoles, createRole, updateRole, deleteRole } from "@/actions";
import { callAction } from "@/lib/client-action";
import { PageHeader } from "@/components/ui/page-header";
import { TableSkeleton } from "@/components/ui/skeleton";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import {
  PERMISSION_MODULES,
  countSelected,
  type PermissionMap,
} from "@/lib/permissions";
import { Plus, X, Loader2, Pencil, Trash2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

type RoleRow = {
  id: number;
  name: string;
  permissions: string;
  isSystem: boolean;
  _count: { users: number };
};

function emptyMap(): PermissionMap {
  return Object.fromEntries(PERMISSION_MODULES.map((m) => [m.key, []]));
}

function parseMap(raw: string): PermissionMap {
  try {
    const p = JSON.parse(raw);
    if (p && typeof p === "object" && !Array.isArray(p)) return p;
  } catch {
    // fall through
  }
  return emptyMap();
}

export default function RolesPage() {
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [perms, setPerms] = useState<PermissionMap>(emptyMap());
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<RoleRow | null>(null);

  const fetchRows = useCallback(async () => {
    setLoading(true);
    try {
      const data = (await getRoles()) as unknown as RoleRow[];
      setRoles(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRows();
  }, [fetchRows]);

  function openAdd() {
    setEditingId(null);
    setName("");
    setPerms(emptyMap());
    setShowModal(true);
  }

  function openEdit(r: RoleRow) {
    setEditingId(r.id);
    setName(r.name);
    const parsed = parseMap(r.permissions);
    const full: PermissionMap = emptyMap();
    for (const m of PERMISSION_MODULES) {
      full[m.key] = (parsed[m.key] || []).filter((a) => m.actions.includes(a));
    }
    setPerms(full);
    setShowModal(true);
  }

  function toggleModule(key: string) {
    const mod = PERMISSION_MODULES.find((m) => m.key === key)!;
    setPerms((p) => {
      const cur = p[key] || [];
      const all = cur.length === mod.actions.length;
      return { ...p, [key]: all ? [] : [...mod.actions] };
    });
  }

  function toggleAction(key: string, action: string) {
    setPerms((p) => {
      const cur = p[key] || [];
      return {
        ...p,
        [key]: cur.includes(action)
          ? cur.filter((a) => a !== action)
          : [...cur, action],
      };
    });
  }

  async function handleSave() {
    if (!name.trim()) {
      toast.error("Role name is required");
      return;
    }
    setSaving(true);
    try {
      const res = (await callAction(
        editingId
          ? updateRole(editingId, { name: name.trim(), permissions: perms })
          : createRole({ name: name.trim(), permissions: perms }),
      )) as any;
      if (res?.error) throw new Error(res.error);
      toast.success(editingId ? "Role updated" : "Role created");
      setShowModal(false);
      fetchRows();
    } catch (e: any) {
      toast.error(e.message || "Failed to save role");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!pendingDelete) return;
    try {
      const res = (await callAction(deleteRole(pendingDelete.id))) as any;
      if (res?.error) throw new Error(res.error);
      toast.success("Role deleted");
      setPendingDelete(null);
      fetchRows();
    } catch (e: any) {
      toast.error(e.message || "Delete failed");
    }
  }

  const selected = countSelected(perms);
  const total = PERMISSION_MODULES.reduce((n, m) => n + m.actions.length, 0);

  if (loading) {
    return (
      <div className="space-y-5">
        <PageHeader title="Role Management" subtitle="Loading..." />
        <TableSkeleton rows={4} cols={3} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Role Management"
        subtitle="Named roles with granular per-module permissions. Assigned users are evaluated on this map instead of the fixed lane."
      />

      <div className="flex justify-end">
        <button
          onClick={openAdd}
          className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#fd761a] to-[#e56600] text-white text-sm font-semibold rounded-lg shadow-lg shadow-[#fd761a]/20"
        >
          <Plus className="h-4 w-4" /> Add Role
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {roles.map((r) => {
          const map = parseMap(r.permissions);
          const n = countSelected(map);
          return (
            <div
              key={r.id}
              className="bg-white border border-[#e2e8f0] rounded-xl p-5 hover:shadow-lg transition-all"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#fd761a]/10 to-[#fd761a]/5 flex items-center justify-center">
                    <ShieldCheck className="h-5 w-5 text-[#fd761a]" />
                  </div>
                  <div>
                    <p className="font-bold text-[#0e212c]">{r.name}</p>
                    <p className="text-xs text-[#94a3b8]">
                      {r._count.users} user{r._count.users !== 1 ? "s" : ""} ·{" "}
                      {n} permissions
                      {r.isSystem ? " · system" : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => openEdit(r)}
                    className="p-1.5 rounded-md text-[#94a3b8] hover:text-[#fd761a] hover:bg-amber-50 transition-all"
                    title="Edit role"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  {!r.isSystem && (
                    <button
                      onClick={() => setPendingDelete(r)}
                      className="p-1.5 rounded-md text-[#94a3b8] hover:text-rose-500 hover:bg-rose-50 transition-all"
                      title="Delete role"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-4">
                {PERMISSION_MODULES.filter((m) => (map[m.key] || []).length > 0)
                  .slice(0, 6)
                  .map((m) => (
                    <span
                      key={m.key}
                      className="px-2 py-0.5 rounded-md bg-[#f1f5f9] text-[#64748b] text-[10px] font-bold"
                    >
                      {m.label} {(map[m.key] || []).length}/{m.actions.length}
                    </span>
                  ))}
                {PERMISSION_MODULES.filter((m) => (map[m.key] || []).length > 0).length === 0 && (
                  <span className="text-xs text-[#94a3b8]">No permissions granted.</span>
                )}
              </div>
            </div>
          );
        })}
        {roles.length === 0 && (
          <p className="text-sm text-[#94a3b8] col-span-full text-center py-8">
            No roles yet. Click “Add Role” to create one.
          </p>
        )}
      </div>

      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="bg-white rounded-xl shadow-2xl border border-[#e2e8f0] w-full max-w-2xl max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-[#e2e8f0] shrink-0">
              <h2 className="text-lg font-bold text-[#0e212c]">
                {editingId ? "Edit Role" : "Add Role"}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg hover:bg-[#f1f5f9] text-[#64748b]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div>
                <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1.5">
                  Display Name
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Administrator"
                  className="w-full px-3.5 py-2.5 border border-[#e2e8f0] rounded-lg text-sm"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-semibold text-[#64748b] uppercase tracking-wider">
                    Permissions
                  </p>
                  <p className="text-xs text-[#64748b]">{selected} selected</p>
                </div>
                <div className="border border-[#e2e8f0] rounded-xl p-4 space-y-4 max-h-[46vh] overflow-y-auto">
                  {PERMISSION_MODULES.map((m) => {
                    const cur = perms[m.key] || [];
                    const all = cur.length === m.actions.length;
                    return (
                      <div key={m.key}>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={all}
                            onChange={() => toggleModule(m.key)}
                            className="h-4 w-4 accent-[#fd761a]"
                          />
                          <span className="text-xs font-bold text-[#0e212c] uppercase tracking-wider">
                            {m.label}
                          </span>
                          <span className="text-[10px] text-[#94a3b8]">
                            {cur.length}/{m.actions.length}
                          </span>
                        </label>
                        <div className="flex flex-wrap gap-1.5 mt-2 ml-6">
                          {m.actions.map((a) => {
                            const on = cur.includes(a);
                            return (
                              <button
                                key={a}
                                type="button"
                                onClick={() => toggleAction(m.key, a)}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all ${
                                  on
                                    ? "bg-[#0e62a8] text-white shadow-sm"
                                    : "bg-[#f1f5f9] text-[#94a3b8] hover:bg-[#e2e8f0]"
                                }`}
                              >
                                {on ? "✓ " : ""}{a}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="flex gap-3 px-6 py-4 border-t border-[#e2e8f0] shrink-0 bg-white rounded-b-xl">
              <button
                onClick={() => setShowModal(false)}
                className="px-5 py-2.5 border border-[#e2e8f0] text-sm font-medium text-[#64748b] rounded-lg hover:bg-[#f8fafc]"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 py-2.5 bg-gradient-to-r from-[#0e62a8] to-[#0a4d87] text-white text-sm font-semibold rounded-lg shadow-lg disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingId ? "Update Role" : "Create Role"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={handleDelete}
        title="Delete Role"
        message={
          pendingDelete
            ? `Delete "${pendingDelete.name}"? Users must be reassigned first${pendingDelete._count.users > 0 ? ` (${pendingDelete._count.users} still assigned — blocked).` : "."}`
            : ""
        }
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  );
}
