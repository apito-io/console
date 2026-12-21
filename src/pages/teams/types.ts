export interface WorkspaceMemberGrant {
  project_id?: string | null;
  project_name?: string | null;
  role?: string | null;
  permissions?: Array<string | null> | null;
  invite_status?: string | null;
  invite_expires_at?: string | null;
}

export interface WorkspaceMember {
  id?: string | null;
  email?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  avatar?: string | null;
  grants?: Array<WorkspaceMemberGrant | null> | null;
}

export interface AccessForm {
  email: string;
  project_ids: string[];
  administrative_permissions: string[];
  make_admin: boolean;
}

export function isAdminRole(role?: string | null): boolean {
  const r = (role || "").toLowerCase();
  return r === "admin" || r === "owner" || r === "project_admin";
}
