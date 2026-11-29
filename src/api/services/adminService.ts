import httpClient, { cachedGet } from '../httpClient';
import { CACHE_TTL } from '../cachePolicy';
import { syncAfterMutation } from '../crossModuleSync';

export interface AdminDTO {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  roleId?: string;
  roleKey?: string;
  department: string;
  permissions: string[];
  status: 'Active' | 'Inactive' | 'Invited' | string;
  lastLogin?: string;
  createdDate?: string;
  avatar?: string;
  [key: string]: any;
}

export interface RoleDTO {
  id: string;
  key: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: string[];
  userCount: number;
}

export interface PermissionGroupDTO {
  module: string;
  permissions: Array<{ key: string; label: string }>;
}

export interface AdminFilterParams {
  search?: string;
  roleId?: string;
  role?: string;
  department?: string;
  status?: string;
}

function normalizeUserToAdmin(u: any): AdminDTO {
  const upStatus = String(u.status || 'ACTIVE').toUpperCase();
  return {
    ...u,
    id: String(u.id),
    name: u.name || 'Administrator',
    email: u.email || '',
    phone: u.phone || '—',
    role: u.roleName || u.role || 'User',
    roleId: u.roleId || '',
    roleKey: u.roleKey || '',
    department: u.roleKey === 'ACCOUNTANT' ? 'Finance' : u.roleKey === 'TEACHER' ? 'Academics' : 'Administration',
    permissions: Array.isArray(u.permissions) ? u.permissions : [],
    status: upStatus === 'INACTIVE' ? 'Inactive' : upStatus === 'INVITED' ? 'Invited' : 'Active',
    lastLogin: u.lastLoginAt || u.createdAt,
    createdDate: u.createdAt,
  };
}

export const adminService = {
  async getAdmins(params: AdminFilterParams = {}): Promise<AdminDTO[]> {
    const query: any = { pageSize: 100 };
    if (params.search) query.search = params.search;
    if (params.roleId) query.roleId = params.roleId;
    if (params.status && params.status !== 'all') query.status = String(params.status).toUpperCase();

    const res = await cachedGet<any>('/api/users', { params: query, ttlMs: CACHE_TTL.LIST_DATA });
    const items = res.data?.data?.items || res.data?.items || res.data?.data || [];
    return Array.isArray(items) ? items.map(normalizeUserToAdmin) : [];
  },

  async createAdmin(admin: { name: string; email: string; phone?: string; roleId: string }): Promise<AdminDTO & { inviteLink?: string }> {
    const res = await httpClient.post<any>('/api/users/invite', {
      email: admin.email,
      name: admin.name,
      phone: admin.phone,
      roleId: admin.roleId,
    });
    const data = res.data?.data || res.data;
    const normalized = normalizeUserToAdmin(data?.user || data);
    syncAfterMutation('ADMIN');
    return { ...normalized, inviteLink: data?.inviteLink };
  },

  async updateAdmin(id: string, updates: Partial<AdminDTO>): Promise<AdminDTO> {
    if (updates.status && Object.keys(updates).length === 1) {
      const res = await httpClient.patch<any>(`/api/users/${id}/status`, {
        status: String(updates.status).toUpperCase() === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
      });
      return normalizeUserToAdmin(res.data?.data || res.data);
    }
    const res = await httpClient.put<any>(`/api/users/${id}`, {
      name: updates.name,
      phone: updates.phone,
      roleId: updates.roleId,
    });
    return normalizeUserToAdmin(res.data?.data || res.data);
  },

  async toggleStatus(id: string, status: 'ACTIVE' | 'INACTIVE'): Promise<AdminDTO> {
    const res = await httpClient.patch<any>(`/api/users/${id}/status`, { status });
    return normalizeUserToAdmin(res.data?.data || res.data);
  },

  async resetPassword(id: string): Promise<any> {
    const res = await httpClient.post<any>(`/api/users/${id}/reset-password`);
    return res.data?.data || res.data;
  },

  async deleteAdmin(id: string): Promise<{ success: boolean }> {
    await httpClient.patch(`/api/users/${id}/status`, { status: 'INACTIVE' });
    return { success: true };
  },

  async getRoles(): Promise<RoleDTO[]> {
    const res = await cachedGet<any>('/api/roles', { ttlMs: CACHE_TTL.REFERENCE_DATA });
    const items = res.data?.data?.items || res.data?.items || [];
    return Array.isArray(items) ? items : [];
  },

  async getPermissions(): Promise<PermissionGroupDTO[]> {
    const res = await cachedGet<any>('/api/permissions', { ttlMs: CACHE_TTL.REFERENCE_DATA });
    const groups = res.data?.data?.groups || res.data?.groups || [];
    return Array.isArray(groups) ? groups : [];
  },

  async createRole(payload: { name: string; description?: string; permissions: string[] }): Promise<RoleDTO> {
    const res = await httpClient.post<any>('/api/roles', payload);
    syncAfterMutation('ADMIN');
    return res.data?.data || res.data;
  },

  async updateRole(roleId: string, payload: { name?: string; description?: string; permissions: string[] }): Promise<RoleDTO> {
    const res = await httpClient.put<any>(`/api/roles/${roleId}`, payload);
    syncAfterMutation('ADMIN');
    return res.data?.data || res.data;
  },

  async deleteRole(roleId: string): Promise<void> {
    await httpClient.delete(`/api/roles/${roleId}`);
    syncAfterMutation('ADMIN');
  },
};

export default adminService;
