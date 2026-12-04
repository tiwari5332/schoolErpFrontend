import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Search,
  Key,
  UserPlus,
  Copy,
  Check,
  Mail,
  Send,
  Power,
  Loader2,
  Trash2,
} from "lucide-react";
import { useAdminsList, useCreateAdmin } from '@/api/queries/useAdminsQuery';
import adminService, { RoleDTO, PermissionGroupDTO } from '@/api/services/adminService';
import { useUIFilters } from '@/store';
import { toast } from '@/components/ui/Toast';

export function AdminList() {
  const [activeTab, setActiveTab] = useState<'users' | 'roles'>('users');
  const { searchQuery, setSearchQuery } = useUIFilters();

  const { admins, isLoading, refetch: refetchAdmins } = useAdminsList({
    search: searchQuery,
  });

  const safeAdmins = Array.isArray(admins) ? admins : [];
  const createAdminMutation = useCreateAdmin();

  const [rolesList, setRolesList] = useState<RoleDTO[]>([]);
  const [permissionGroups, setPermissionGroups] = useState<PermissionGroupDTO[]>([]);
  const [isLoadingRoles, setIsLoadingRoles] = useState(false);
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [inviteRoleId, setInviteRoleId] = useState('');
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const loadRbacData = useCallback(async () => {
    try {
      setIsLoadingRoles(true);
      const [roles, groups] = await Promise.all([
        adminService.getRoles(),
        adminService.getPermissions(),
      ]);
      setRolesList(roles);
      setPermissionGroups(groups);
      if (roles.length > 0 && !selectedRoleId) {
        setSelectedRoleId(roles[0].id);
      }
      if (roles.length > 0 && !inviteRoleId) {
        const nonSuper = roles.find((r) => r.key !== 'SUPER_ADMIN') || roles[0];
        setInviteRoleId(nonSuper.id);
      }
    } catch {
      toast.error('Failed to load roles & permissions from server.');
    } finally {
      setIsLoadingRoles(false);
    }
  }, [selectedRoleId, inviteRoleId]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([adminService.getRoles(), adminService.getPermissions()])
      .then(([roles, groups]) => {
        if (cancelled) return;
        setRolesList(roles);
        setPermissionGroups(groups);
        if (roles.length > 0) {
          setSelectedRoleId((prev) => prev || roles[0].id);
          const nonSuper = roles.find((r) => r.key !== 'SUPER_ADMIN') || roles[0];
          setInviteRoleId((prev) => prev || nonSuper.id);
        }
      })
      .catch(() => {
        if (!cancelled) toast.error('Failed to load roles & permissions from server.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeRole = rolesList.find((r) => r.id === selectedRoleId) || rolesList[0];

  const handleTogglePermission = async (permKey: string) => {
    if (!activeRole) return;
    if (activeRole.isSystem && activeRole.key === 'SUPER_ADMIN') {
      toast.error('Super Admin role permissions cannot be modified.');
      return;
    }

    const exists = activeRole.permissions.includes(permKey);
    const nextPerms = exists
      ? activeRole.permissions.filter((p) => p !== permKey)
      : [...activeRole.permissions, permKey];

    // Optimistic update then persist
    setRolesList((prev) => prev.map((r) => (r.id === activeRole.id ? { ...r, permissions: nextPerms } : r)));
    try {
      const updated = await adminService.updateRole(activeRole.id, { permissions: nextPerms });
      setRolesList((prev) => prev.map((r) => (r.id === activeRole.id ? updated : r)));
      toast.success(`Updated permissions for ${activeRole.name}`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update role permissions.');
      loadRbacData();
    }
  };

  const handleCloneRole = async (role?: RoleDTO) => {
    if (!role) return;
    try {
      const created = await adminService.createRole({
        name: `${role.name} (Custom)`,
        description: `Custom role cloned from ${role.name}.`,
        permissions: [...role.permissions],
      });
      setRolesList((prev) => [...prev, created]);
      setSelectedRoleId(created.id);
      toast.success(`Role "${created.name}" created!`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create role.');
    }
  };

  const handleDeleteRole = async (role: RoleDTO) => {
    try {
      await adminService.deleteRole(role.id);
      setRolesList((prev) => prev.filter((r) => r.id !== role.id));
      toast.success(`Role "${role.name}" deleted.`);
    } catch (err: any) {
      toast.error(err?.message || 'Cannot delete role.');
    }
  };

  const handleToggleUserStatus = async (admin: any) => {
    const nextStatus = String(admin.status).toUpperCase() === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await adminService.toggleStatus(admin.id, nextStatus);
      toast.success(`User marked ${nextStatus}`);
      refetchAdmins();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update user status.');
    }
  };

  const handleResetPassword = async (admin: any) => {
    try {
      await adminService.resetPassword(admin.id);
      toast.success(`Password reset link triggered for ${admin.email}`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to trigger password reset.');
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    if (!inviteEmail || !inviteRoleId) return;
    try {
      const nameToUse = inviteName.trim() || inviteEmail.split('@')[0].replace(/[._-]/g, ' ');
      const created: any = await createAdminMutation.mutateAsync({
        name: nameToUse,
        email: inviteEmail.trim(),
        phone: invitePhone.trim() || undefined,
        roleId: inviteRoleId,
      } as any);
      setInviteLink(created?.inviteLink || 'Invitation dispatched.');
      toast.success(`Invitation sent to ${inviteEmail}`);
      refetchAdmins();
    } catch (err: any) {
      setInviteError(err?.message || 'Failed to send invitation.');
    }
  };

  const resetInviteDialog = () => {
    setInviteModalOpen(false);
    setInviteLink(null);
    setInviteError(null);
    setInviteName('');
    setInviteEmail('');
    setInvitePhone('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center pb-2 border-b border-slate-100">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Administrators & Security RBAC</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live Role-Based Access Control matrix, user status controls, and onboarding invitations
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab('users')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'users' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Users Directory ({safeAdmins.length})
            </button>
            <button
              onClick={() => setActiveTab('roles')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'roles' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Roles & Permissions Matrix ({rolesList.length})
            </button>
          </div>

          <Button
            onClick={() => setInviteModalOpen(true)}
            className="gap-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold h-9 px-3.5 shadow-sm"
          >
            <UserPlus className="h-4 w-4" />
            <span>Invite Admin</span>
          </Button>
        </div>
      </div>

      {activeTab === 'users' && (
        <Card className="border border-slate-200/80 shadow-sm bg-white rounded-2xl overflow-hidden">
          <CardHeader className="p-5 border-b border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="relative flex-1 w-full max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search administrators by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 rounded-xl border-slate-200 h-9 text-xs"
              />
            </div>
          </CardHeader>

          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead className="text-xs font-bold uppercase text-slate-500">Administrator</TableHead>
                  <TableHead className="text-xs font-bold uppercase text-slate-500">Department</TableHead>
                  <TableHead className="text-xs font-bold uppercase text-slate-500">Assigned Role</TableHead>
                  <TableHead className="text-xs font-bold uppercase text-slate-500">Status</TableHead>
                  <TableHead className="text-xs font-bold uppercase text-slate-500">Last Login</TableHead>
                  <TableHead className="text-xs font-bold uppercase text-slate-500 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-xs text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin inline mr-2" /> Loading users...
                    </TableCell>
                  </TableRow>
                ) : safeAdmins.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-xs text-slate-400">
                      No administrative users found.
                    </TableCell>
                  </TableRow>
                ) : (
                  safeAdmins.map((admin) => (
                    <TableRow key={admin.id} className="hover:bg-slate-50/80">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9 bg-indigo-100 text-indigo-700 font-bold border border-indigo-200 text-xs">
                            <AvatarFallback>{(admin.name || 'AD').slice(0, 2).toUpperCase()}</AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="font-semibold text-slate-900 text-xs">{admin.name}</div>
                            <div className="text-[11px] text-slate-400">{admin.email}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600 font-medium">{admin.department || 'Administration'}</TableCell>
                      <TableCell>
                        <Badge className="bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] hover:bg-indigo-50">
                          {admin.role || 'User'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={`text-[10px] ${
                            (admin.status || '').toLowerCase() === 'active'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : (admin.status || '').toLowerCase() === 'invited'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {(admin.status || 'Active').toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-400">
                        {admin.lastLogin ? new Date(admin.lastLogin).toLocaleDateString() : 'Never'}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            title="Reset Password"
                            onClick={() => handleResetPassword(admin)}
                            className="h-8 px-2 text-slate-500 hover:text-indigo-600"
                          >
                            <Key className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            title={admin.status === 'Active' ? 'Deactivate User' : 'Activate User'}
                            disabled={admin.roleKey === 'SUPER_ADMIN'}
                            onClick={() => handleToggleUserStatus(admin)}
                            className="h-8 px-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                          >
                            <Power className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {activeTab === 'roles' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="space-y-3 lg:col-span-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Available Roles</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleCloneRole(activeRole)}
                className="h-7 text-xs text-indigo-600 hover:bg-indigo-50 gap-1"
              >
                <Copy className="h-3 w-3" />
                <span>Clone Active</span>
              </Button>
            </div>

            {isLoadingRoles ? (
              <div className="p-4 text-xs text-slate-500">Loading roles...</div>
            ) : (
              <div className="space-y-2">
                {rolesList.map((role) => {
                  const isSelected = activeRole?.id === role.id;
                  return (
                    <div
                      key={role.id}
                      onClick={() => setSelectedRoleId(role.id)}
                      className={`p-3.5 rounded-xl border-2 transition-all cursor-pointer bg-white ${
                        isSelected ? 'border-indigo-600 shadow-sm ring-2 ring-indigo-50' : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="font-bold text-xs text-slate-900">{role.name}</div>
                        <Badge variant="secondary" className="text-[10px] bg-slate-100 text-slate-600">
                          {role.userCount} users
                        </Badge>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{role.description}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-[10px] font-semibold text-indigo-600">
                          {role.permissions.length} capabilities active
                        </span>
                        {!role.isSystem && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteRole(role);
                            }}
                            className="text-rose-500 hover:text-rose-700 p-1"
                            title="Delete Custom Role"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-3 space-y-4">
            {activeRole && (
              <Card className="border border-slate-200/80 rounded-2xl bg-white p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{activeRole.name}</h3>
                      {activeRole.isSystem && (
                        <Badge className="bg-slate-100 text-slate-600 text-[10px]">System Role</Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{activeRole.description}</p>
                  </div>
                  <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full border border-indigo-100">
                    Active Capabilities: {activeRole.permissions.length}
                  </span>
                </div>

                <div className="space-y-4 pt-2">
                  {permissionGroups.map((mod) => (
                    <div key={mod.module} className="border border-slate-100 rounded-xl overflow-hidden">
                      <div className="bg-slate-50/80 px-4 py-2 border-b border-slate-100 font-bold text-xs text-slate-700 flex items-center justify-between">
                        <span>{mod.module}</span>
                        <span className="text-[10px] text-slate-400 font-normal">
                          {mod.permissions.filter((p) => activeRole.permissions.includes(p.key)).length} of {mod.permissions.length} granted
                        </span>
                      </div>

                      <div className="divide-y divide-slate-100 bg-white">
                        {mod.permissions.map((p) => {
                          const isGranted = activeRole.permissions.includes(p.key);
                          return (
                            <div
                              key={p.key}
                              onClick={() => handleTogglePermission(p.key)}
                              className="px-4 py-2.5 flex items-center justify-between hover:bg-indigo-50/20 cursor-pointer transition-colors"
                            >
                              <div className="flex items-center gap-3">
                                <Checkbox
                                  checked={isGranted}
                                  onCheckedChange={() => handleTogglePermission(p.key)}
                                  className="border-slate-300 data-[state=checked]:bg-indigo-600"
                                />
                                <span className="text-xs font-semibold text-slate-800">{p.label}</span>
                              </div>
                              <span className="text-[10px] font-mono text-slate-400 hidden sm:inline">{p.key}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
        </div>
      )}

      <Dialog open={inviteModalOpen} onOpenChange={resetInviteDialog}>
        <DialogContent className="sm:max-w-md bg-white rounded-2xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Mail className="h-5 w-5 text-indigo-600" />
              <span>Invite Administrative User</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Creates a user account in Postgres and generates an onboarding invite token.
            </DialogDescription>
          </DialogHeader>

          {inviteLink ? (
            <div className="py-4 space-y-3 text-center">
              <div className="h-12 w-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <Check className="h-6 w-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-900">Invitation Created!</h4>
              <p className="text-xs text-slate-500 break-all bg-slate-50 p-2 rounded border border-slate-200">{inviteLink}</p>
              <Button onClick={resetInviteDialog} className="bg-indigo-600 text-white text-xs h-8">
                Done
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSendInvite} className="space-y-3 pt-2">
              {inviteError && <div className="text-xs text-rose-600 bg-rose-50 p-2 rounded-lg">{inviteError}</div>}
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">Full Name *</Label>
                <Input required placeholder="e.g. Rajesh Verma" value={inviteName} onChange={(e) => setInviteName(e.target.value)} className="h-9 text-xs rounded-xl" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">Official Work Email *</Label>
                <Input type="email" required placeholder="e.g. director@school.edu" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} className="h-9 text-xs rounded-xl" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">Phone</Label>
                <Input placeholder="e.g. 9876543210" value={invitePhone} onChange={(e) => setInvitePhone(e.target.value)} className="h-9 text-xs rounded-xl" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">Assign Security Role *</Label>
                <Select value={inviteRoleId} onValueChange={setInviteRoleId}>
                  <SelectTrigger className="h-9 text-xs rounded-xl">
                    <SelectValue placeholder="Select Role" />
                  </SelectTrigger>
                  <SelectContent>
                    {rolesList.map((r) => (
                      <SelectItem key={r.id} value={r.id} className="text-xs">
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={resetInviteDialog} className="text-xs h-9">Cancel</Button>
                <Button type="submit" disabled={createAdminMutation.isPending} className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold h-9 gap-1.5">
                  <Send className="h-3.5 w-3.5" />
                  <span>{createAdminMutation.isPending ? 'Sending...' : 'Send Invitation'}</span>
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
