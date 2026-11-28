import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Building2, 
  Plus, 
  Users, 
  Crown, 
  Edit2, 
  Trash2, 
  Search, 
  Eye, 
  BookOpen,
  CheckCircle2,
  Clock,
  LayoutGrid,
  List,
  ShieldCheck
} from "lucide-react";
import { Department, SetupTeacher, ClassGroup, SetupStudent, SetupSubject } from '../Constants';

interface DepartmentsTabProps {
  departments: Department[];
  teachers: SetupTeacher[];
  classes?: ClassGroup[];
  subjects?: SetupSubject[];
  students?: SetupStudent[];
  isLoading?: boolean;
  onAddDepartment: () => void;
  onEditDepartment: (dept: Department) => void;
  onDeleteDepartment: (deptId: string) => void;
  onViewDepartment?: (dept: Department) => void;
  onToggleStatus?: (deptId: string, newStatus: 'Active' | 'Inactive') => void;
}

export function DepartmentsTab({ 
  departments = [], 
  teachers = [],
  subjects = [],
  isLoading = false,
  onAddDepartment, 
  onEditDepartment, 
  onDeleteDepartment,
  onViewDepartment,
  onToggleStatus,
}: DepartmentsTabProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'needs_hod'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const safeDepartments: Department[] = Array.isArray(departments)
    ? departments
    : ((departments as any)?.items || (departments as any)?.data || []);

  const getHodDisplayName = (dept: Department): { name: string; isAssigned: boolean } => {
    if (dept.hodName && dept.hodName.trim()) {
      return { name: dept.hodName.trim(), isAssigned: true };
    }
    const id = dept.hodTeacherId || dept.hodId;
    if (!id) return { name: 'Unassigned', isAssigned: false };
    const matched = (teachers || []).find(t => t.id === id);
    if (matched?.name) return { name: matched.name, isAssigned: true };
    return { name: id, isAssigned: true };
  };

  const formatTimestamp = (dateStr?: string | null) => {
    if (!dateStr) return null;
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return null;
      return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
      return null;
    }
  };

  const isDeptActive = (dept: Department) =>
    !dept.status || dept.status.toString().toUpperCase() === 'ACTIVE' || dept.status === 'Active';

  const filteredDepartments = safeDepartments.filter(dept => {
    const q = (searchTerm || '').trim().toLowerCase();
    const matchesSearch = !q ||
      (dept.name || '').toLowerCase().includes(q) ||
      (dept.code || '').toLowerCase().includes(q) ||
      (dept.description || '').toLowerCase().includes(q) ||
      (dept.hodName || '').toLowerCase().includes(q) ||
      (dept.id || '').toLowerCase().includes(q);

    const active = isDeptActive(dept);
    const hasHod = Boolean(dept.hodName || dept.hodTeacherId || dept.hodId);
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && active) ||
      (statusFilter === 'inactive' && !active) ||
      (statusFilter === 'needs_hod' && !hasHod);

    const matchesCategory = categoryFilter === 'all' || (dept.category || 'ACADEMIC') === categoryFilter;

    return matchesSearch && matchesStatus && matchesCategory;
  });

  // Rollup metrics for top summary cards
  const totalDepartments = safeDepartments.length;
  const activeCount = safeDepartments.filter(isDeptActive).length;
  const assignedHodCount = safeDepartments.filter(d => Boolean(d.hodName || d.hodTeacherId || d.hodId)).length;
  const linkedSubjectsCount = subjects.filter(s => Boolean(s.departmentId)).length;

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h3 className="text-lg font-bold text-slate-800">Faculty & School Departments</h3>
          <p className="text-sm text-slate-500">Manage academic faculties, HOD assignments, faculty rosters, and governance rules.</p>
        </div>
        <Button 
          onClick={onAddDepartment}
          className="gradient-indigo text-white shadow-colored-indigo hover:scale-[1.02] transition-transform shrink-0"
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Department
        </Button>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-lg">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Faculties</p>
            <p className="text-lg font-bold text-slate-800">{totalDepartments}</p>
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-lg">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Active Status</p>
            <p className="text-lg font-bold text-slate-800">{activeCount}</p>
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="p-2.5 bg-amber-50 text-amber-600 rounded-lg">
            <Crown className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">HODs Assigned</p>
            <p className="text-lg font-bold text-slate-800">{assignedHodCount}</p>
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="p-2.5 bg-cyan-50 text-cyan-600 rounded-lg">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Linked Subjects</p>
            <p className="text-lg font-bold text-slate-800">{linkedSubjectsCount}</p>
          </div>
        </div>
      </div>

      {/* Search, Filters & View Toggle */}
      <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input 
            placeholder="Search by name, code, HOD, or ID..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 h-9 border-slate-200 bg-white text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={statusFilter} onValueChange={(v: any) => setStatusFilter(v)}>
            <SelectTrigger className="h-9 w-[140px] bg-white border-slate-200 text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent className="bg-white z-[100]">
              <SelectItem value="all" className="text-xs">All Status</SelectItem>
              <SelectItem value="active" className="text-xs">Active Only</SelectItem>
              <SelectItem value="inactive" className="text-xs">Inactive Only</SelectItem>
              <SelectItem value="needs_hod" className="text-xs">Needs HOD</SelectItem>
            </SelectContent>
          </Select>

          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="h-9 w-[155px] bg-white border-slate-200 text-xs">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent className="bg-white z-[100]">
              <SelectItem value="all" className="text-xs">All Categories</SelectItem>
              <SelectItem value="ACADEMIC" className="text-xs">Academic Faculty</SelectItem>
              <SelectItem value="CO_CURRICULAR" className="text-xs">Co-Curricular</SelectItem>
              <SelectItem value="ADMINISTRATIVE" className="text-xs">Administrative</SelectItem>
            </SelectContent>
          </Select>

          <div className="flex items-center bg-white border border-slate-200 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-indigo-100 text-indigo-700' : 'text-slate-400 hover:text-slate-700'}`}
              title="Card Grid View"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-md transition-colors ${viewMode === 'table' ? 'bg-indigo-100 text-indigo-700' : 'text-slate-400 hover:text-slate-700'}`}
              title="Compact Table View"
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Loading Skeleton */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm animate-pulse space-y-4">
              <div className="flex justify-between items-start">
                <div className="h-12 w-12 bg-slate-200 rounded-xl" />
                <div className="h-6 w-16 bg-slate-200 rounded-full" />
              </div>
              <div className="h-6 bg-slate-200 rounded w-2/3" />
              <div className="h-4 bg-slate-100 rounded w-full" />
              <div className="h-10 bg-slate-100 rounded-xl mt-4" />
            </div>
          ))}
        </div>
      ) : filteredDepartments.length > 0 ? (
        viewMode === 'table' ? (
          /* Table View */
          <Card className="border border-slate-200 shadow-sm overflow-hidden bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 text-left">Department</th>
                    <th className="py-3 px-4 text-left">Category</th>
                    <th className="py-3 px-4 text-left">HOD</th>
                    <th className="py-3 px-4 text-center">Subjects / Staff</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDepartments.map((dept, index) => {
                    const deptSubjectsCount = subjects.filter(s => s.departmentId === dept.id).length;
                    const teacherCount = teachers.filter(t => t.department === dept.name || dept.teacherIds?.includes(t.id)).length;
                    const isActive = isDeptActive(dept);
                    const hodInfo = getHodDisplayName(dept);

                    return (
                      <tr key={dept.id || `row_${index}`} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: dept.color || '#6366F1' }} />
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-slate-800">{dept.name}</span>
                                {dept.code && (
                                  <span className="font-mono text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">{dept.code}</span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-400 truncate max-w-[220px]">{dept.description || 'No description'}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant="outline" className="text-[10px] bg-slate-50">
                            {(dept.category || 'ACADEMIC').replace('_', ' ')}
                          </Badge>
                        </td>
                        <td className="py-3 px-4">
                          <span className={hodInfo.isAssigned ? 'font-semibold text-slate-700' : 'text-slate-400 italic'}>
                            {hodInfo.name}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center text-slate-600 font-medium">
                          {deptSubjectsCount} Subjects • {teacherCount} Staff
                        </td>
                        <td className="py-3 px-4 text-center">
                          <Badge
                            onClick={() => onToggleStatus && onToggleStatus(dept.id, isActive ? 'Inactive' : 'Active')}
                            className={`cursor-pointer text-[10px] ${
                              isActive ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'
                            }`}
                          >
                            {isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            {onViewDepartment && (
                              <Button variant="ghost" size="icon" onClick={() => onViewDepartment(dept)} className="h-7 w-7 text-slate-400 hover:text-indigo-600">
                                <Eye className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            <Button variant="ghost" size="icon" onClick={() => onEditDepartment(dept)} className="h-7 w-7 text-slate-400 hover:text-indigo-600">
                              <Edit2 className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => onDeleteDepartment(dept.id)} className="h-7 w-7 text-slate-400 hover:text-rose-600">
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          /* Grid of Department Cards */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDepartments.map((dept, index) => {
              const deptSubjectsCount = subjects.filter(s => s.departmentId === dept.id).length;
              const teacherCount = teachers.filter(t => t.department === dept.name || dept.teacherIds?.includes(t.id)).length;
              const isActive = isDeptActive(dept);
              const hodInfo = getHodDisplayName(dept);
              const createdDateFormatted = formatTimestamp(dept.createdAt);

              return (
                <Card 
                  key={dept.id || `dept_${index}`} 
                  className="border-0 shadow-lg glass-card group hover:shadow-xl transition-all duration-300 relative overflow-hidden flex flex-col justify-between bg-white"
                >
                  {/* Top Accent Line */}
                  <div 
                    className="absolute top-0 left-0 w-full h-1.5 transition-colors"
                    style={{ backgroundColor: dept.color || '#6366F1' }}
                  />

                  <CardHeader className="pb-3 pt-5">
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-2">
                        <div 
                          className="p-3 text-white rounded-xl shadow-md shrink-0 transition-transform group-hover:scale-105"
                          style={{ backgroundColor: dept.color || '#6366F1' }}
                        >
                          <Building2 className="h-6 w-6" />
                        </div>
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge 
                              onClick={() => onToggleStatus && onToggleStatus(dept.id, isActive ? 'Inactive' : 'Active')}
                              className={`cursor-pointer transition-colors w-fit text-[11px] font-medium px-2 py-0.5 ${
                                isActive 
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100' 
                                  : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                              }`}
                            >
                              <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1.5 ${isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                              {isActive ? 'Active' : 'Inactive'}
                            </Badge>
                            {dept.code && (
                              <span className="text-[10px] font-mono font-bold bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded border border-indigo-100">
                                {dept.code}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] text-slate-500 font-medium">
                              {(dept.category || 'ACADEMIC').replace('_', ' ')}
                            </span>
                            {dept.hodApprovalRequired && (
                              <span title="HOD Approval Enabled">
                                <ShieldCheck className="h-3.5 w-3.5 text-indigo-500" />
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 opacity-90 group-hover:opacity-100 transition-opacity">
                        {onViewDepartment && (
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => onViewDepartment(dept)}
                            className="h-8 w-8 p-0 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg"
                            title="View Linked Details"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        )}
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => onEditDepartment(dept)}
                          className="h-8 w-8 p-0 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg"
                          title="Edit Department"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => onDeleteDepartment(dept.id)}
                          className="h-8 w-8 p-0 text-slate-400 hover:bg-rose-50 hover:text-rose-600 rounded-lg"
                          title="Delete Department"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    <CardTitle className="text-xl font-bold text-slate-800 mt-3">{dept.name}</CardTitle>
                    <CardDescription className="line-clamp-2 mt-1 min-h-[2.5rem] text-xs text-slate-500">
                      {dept.description || 'No description provided.'}
                    </CardDescription>
                  </CardHeader>
                  
                  <CardContent className="pt-2 pb-5">
                    <div className="space-y-3 pt-3 border-t border-slate-100">
                      {/* Head of Department (HOD) */}
                      <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50/80 border border-slate-100">
                        <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 border ${
                          hodInfo.isAssigned 
                            ? 'bg-amber-100 text-amber-700 border-amber-200' 
                            : 'bg-slate-100 text-slate-400 border-slate-200'
                        }`}>
                          <Crown className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Head of Department</p>
                          <p className={`text-xs font-semibold truncate ${
                            hodInfo.isAssigned ? 'text-slate-800' : 'text-slate-400 italic'
                          }`}>
                            {hodInfo.name}
                          </p>
                        </div>
                      </div>

                      {/* Rollup Stats */}
                      <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-xs text-slate-600">
                        <div className="flex items-center gap-1.5 font-medium">
                          <BookOpen className="h-3.5 w-3.5 text-indigo-500" />
                          <span>{deptSubjectsCount} {deptSubjectsCount === 1 ? 'Subject' : 'Subjects'}</span>
                        </div>
                        <div className="flex items-center gap-1.5 font-medium">
                          <Users className="h-3.5 w-3.5 text-emerald-500" />
                          <span>{teacherCount} {teacherCount === 1 ? 'Teacher' : 'Teachers'}</span>
                        </div>
                      </div>

                      {/* Timestamp metadata if available */}
                      {createdDateFormatted && (
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 px-1">
                          <Clock className="h-3 w-3 text-slate-400" />
                          <span>Created {createdDateFormatted}</span>
                        </div>
                      )}

                      {onViewDepartment && (
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={() => onViewDepartment(dept)}
                          className="w-full text-xs h-8 border-indigo-200 text-indigo-700 hover:bg-indigo-50 mt-1"
                        >
                          View Department Details →
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )
      ) : (
        /* Empty State */
        <div className="flex flex-col items-center justify-center p-12 bg-slate-50/50 border border-dashed border-slate-200 rounded-2xl text-center">
          <div className="h-16 w-16 rounded-full bg-indigo-50 flex items-center justify-center mb-4 border border-indigo-100">
            <Building2 className="h-8 w-8 text-indigo-400" />
          </div>
          <h4 className="text-lg font-bold text-slate-700 mb-1">No Departments Found</h4>
          <p className="text-sm text-slate-500 max-w-sm mb-4">
            {searchTerm || statusFilter !== 'all' || categoryFilter !== 'all'
              ? 'No departments match the current search or filters.'
              : 'Get started by creating your school faculty departments.'}
          </p>
          <Button onClick={onAddDepartment} className="gradient-indigo text-white shadow-colored-indigo">
            <Plus className="h-4 w-4 mr-2" /> Add New Department
          </Button>
        </div>
      )}
    </div>
  );
}

export default DepartmentsTab;
