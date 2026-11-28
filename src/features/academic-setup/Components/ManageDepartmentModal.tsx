import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Building2, Save, Check, Loader2, Users, ShieldCheck } from "lucide-react";
import { Department, DepartmentCategory, SetupTeacher } from '../Constants';

interface ManageDepartmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (department: Partial<Department>) => Promise<void> | void;
  departmentData?: Department | null;
  teachers: SetupTeacher[];
}

const PRESET_COLORS = [
  '#3B82F6', // Blue
  '#6366F1', // Indigo
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#10B981', // Emerald
  '#F59E0B', // Amber
  '#06B6D4', // Cyan
  '#64748B', // Slate
];

export function ManageDepartmentModal({ isOpen, onClose, onSave, departmentData, teachers }: ManageDepartmentModalProps) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [category, setCategory] = useState<DepartmentCategory>('ACADEMIC');
  const [description, setDescription] = useState('');
  const [hodId, setHodId] = useState<string>('unassigned');
  const [hodApprovalRequired, setHodApprovalRequired] = useState(false);
  const [teacherIds, setTeacherIds] = useState<string[]>([]);
  const [status, setStatus] = useState<'Active' | 'Inactive'>('Active');
  const [color, setColor] = useState<string>('#6366F1');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && departmentData) {
      setName(departmentData.name || '');
      setCode(departmentData.code || '');
      setCategory(departmentData.category || 'ACADEMIC');
      setDescription(departmentData.description || '');
      setHodId(departmentData.hodTeacherId || departmentData.hodId || 'unassigned');
      setHodApprovalRequired(Boolean(departmentData.hodApprovalRequired));
      setTeacherIds(Array.isArray(departmentData.teacherIds) ? departmentData.teacherIds : []);
      const isAct = !departmentData.status || departmentData.status.toString().toUpperCase() === 'ACTIVE' || departmentData.status === 'Active';
      setStatus(isAct ? 'Active' : 'Inactive');
      setColor(departmentData.color || '#6366F1');
    } else if (isOpen && !departmentData) {
      setName('');
      setCode('');
      setCategory('ACADEMIC');
      setDescription('');
      setHodId('unassigned');
      setHodApprovalRequired(false);
      setTeacherIds([]);
      setStatus('Active');
      setColor('#6366F1');
    }
    setApiError(null);
    setIsSubmitting(false);
  }, [isOpen, departmentData]);

  const handleHodChange = (val: string) => {
    setHodId(val);
    if (val !== 'unassigned' && !teacherIds.includes(val)) {
      setTeacherIds(prev => [...prev, val]);
    }
  };

  const toggleTeacher = (id: string) => {
    setTeacherIds(prev => (prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]));
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    try {
      setIsSubmitting(true);
      setApiError(null);
      const selectedHod = hodId === 'unassigned' ? null : hodId;
      await onSave({
        id: departmentData?.id,
        name: name.trim(),
        code: code.trim().toUpperCase() || undefined,
        category,
        description: description.trim(),
        hodTeacherId: selectedHod,
        hodId: selectedHod,
        hodApprovalRequired,
        status,
        color,
        teacherIds,
      });
      onClose();
    } catch (err: any) {
      console.error('[ManageDepartmentModal] Department save failed:', err);
      setApiError(err?.message || 'Failed to save department. Server error encountered.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[540px] bg-white border-slate-200 max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div
              className="p-3 text-white rounded-xl shadow-md shrink-0"
              style={{ backgroundColor: color }}
            >
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <DialogTitle className="text-xl font-semibold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                {departmentData ? 'Edit Department' : 'New Department'}
              </DialogTitle>
              <DialogDescription>
                {departmentData ? 'Update faculty department details, HOD, and assigned staff.' : 'Create a new school department and assign faculty.'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {apiError && (
          <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
            {apiError}
          </div>
        )}
        
        <div className="grid gap-4 py-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 grid gap-1.5">
              <Label htmlFor="dept-name" className="text-xs font-semibold text-slate-700">Department Name *</Label>
              <Input 
                id="dept-name"
                placeholder="e.g. Science Faculty" 
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="border-slate-200 focus:border-indigo-400"
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="dept-code" className="text-xs font-semibold text-slate-700">Short Code</Label>
              <Input 
                id="dept-code"
                placeholder="e.g. SCI" 
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="border-slate-200 uppercase font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label className="text-xs font-semibold text-slate-700">Category</Label>
              <Select value={category} onValueChange={(val: DepartmentCategory) => setCategory(val)}>
                <SelectTrigger className="border-slate-200 bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white text-slate-900 z-[100]">
                  <SelectItem value="ACADEMIC">Academic Faculty</SelectItem>
                  <SelectItem value="CO_CURRICULAR">Co-Curricular & Sports</SelectItem>
                  <SelectItem value="ADMINISTRATIVE">Administrative / Support</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label className="text-xs font-semibold text-slate-700">Status</Label>
              <Select value={status} onValueChange={(val: 'Active' | 'Inactive') => setStatus(val)}>
                <SelectTrigger className="border-slate-200 bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white text-slate-900 z-[100]">
                  <SelectItem value="Active" className="text-emerald-700 font-medium">Active</SelectItem>
                  <SelectItem value="Inactive" className="text-slate-500 font-medium">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="dept-desc" className="text-xs font-semibold text-slate-700">Description</Label>
            <Textarea 
              id="dept-desc"
              placeholder="Short description of the department..." 
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="border-slate-200 focus:border-indigo-400 resize-none h-16"
            />
          </div>

          <div className="grid gap-1.5">
            <Label className="text-xs font-semibold text-slate-700">Head of Department (HOD)</Label>
            <Select value={hodId} onValueChange={handleHodChange}>
              <SelectTrigger className="border-slate-200 focus:border-indigo-400 bg-white">
                <SelectValue placeholder="Select HOD" />
              </SelectTrigger>
              <SelectContent className="bg-white text-slate-900 z-[100]">
                <SelectItem value="unassigned" className="text-slate-400 italic">Unassigned</SelectItem>
                {(teachers || []).map(t => (
                  <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Faculty Members Multi-Select */}
          {teachers.length > 0 && (
            <div className="space-y-1.5 border border-slate-200 rounded-xl p-3 bg-slate-50/60">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-indigo-600" />
                  Assign Faculty Members ({teacherIds.length} selected)
                </Label>
                <button
                  type="button"
                  onClick={() => setTeacherIds([])}
                  className="text-[11px] text-slate-500 hover:underline"
                >
                  Clear
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 max-h-32 overflow-y-auto pr-1">
                {teachers.map((t) => (
                  <label
                    key={t.id}
                    className={`flex items-center gap-2 p-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                      teacherIds.includes(t.id)
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-800 font-medium'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Checkbox
                      checked={teacherIds.includes(t.id)}
                      onCheckedChange={() => toggleTeacher(t.id)}
                    />
                    <span className="truncate">{t.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* HOD Governance Toggle */}
          <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 cursor-pointer">
            <Checkbox checked={hodApprovalRequired} onCheckedChange={(c) => setHodApprovalRequired(Boolean(c))} />
            <div>
              <p className="text-xs font-semibold text-slate-800 flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
                Route Faculty Leave & Syllabus Approvals to HOD
              </p>
              <p className="text-[11px] text-slate-500">HOD reviews department teacher requests before final admin approval.</p>
            </div>
          </label>

          <div className="grid gap-1.5">
            <Label className="text-xs font-semibold text-slate-700">Department Tag Color</Label>
            <div className="flex items-center gap-2">
              {PRESET_COLORS.map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className="h-7 w-7 rounded-full flex items-center justify-center transition-transform hover:scale-110 focus:outline-none"
                  style={{ backgroundColor: c }}
                >
                  {color === c && <Check className="h-4 w-4 text-white drop-shadow" />}
                </button>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter className="border-t pt-4">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting} className="border-slate-200 text-slate-600 hover:bg-slate-50">
            Cancel
          </Button>
          <Button 
            onClick={handleSave} 
            disabled={!name.trim() || isSubmitting}
            className="gradient-indigo text-white shadow-colored-indigo hover:scale-[1.02] transition-transform flex items-center gap-2 disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                {departmentData ? 'Save Changes' : 'Create Department'}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default ManageDepartmentModal;
