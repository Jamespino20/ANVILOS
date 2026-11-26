/*
App Name: CWL Hardware
App Client: CWL Hardware
Author: James Bryant D. Espino
URL: https://github.com/Jamespino20
Last Update Date: July 11, 2026
*/

import { getUsers, getRoles } from "@/actions";
import { auth } from "@/lib/auth";
import { UsersClient } from "./client";

export default async function UsersPage() {
  const session = await auth();
  let users: any[] = [];
  let roles: any[] = [];
  try {
    const [result, roleRows] = await Promise.all([
      getUsers({ perPage: 9999 }),
      getRoles().catch(() => [] as any[]),
    ]);
    users = (result as any).users as any[];
    roles = Array.isArray(roleRows)
      ? roleRows.map((r: any) => ({ id: r.id, name: r.name }))
      : [];
  } catch {
    return (
      <div className="flex items-center justify-center h-[50vh]">
        <div className="text-center space-y-2">
          <p className="text-lg font-semibold text-[#0e212c]">
            Database Unavailable
          </p>
          <p className="text-sm text-[#94a3b8]">
            Please try again in a few moments.
          </p>
        </div>
      </div>
    );
  }
  return (
    <UsersClient
      users={users as any}
      roles={roles as any}
      currentUserRole={(session?.user as any)?.role as string}
    />
  );
}
