import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Award, Plus, Edit2, Trash2, Save, CheckCircle2, Sparkles } from "lucide-react";
import { GradeScale, GradeBand, ClassGroup } from '../Constants';

interface GradingScalesTabProps {
  gradeScales: GradeScale[];
  classes?: ClassGroup[];
  onSaveGradeScale: (id: string, payload: Omit<GradeScale, 'id'>) => Promise<void> | void;
  onDeleteGradeScale?: (id: string) => void;
}

export function GradingScalesTab({
  gradeScales = [],
  classes = [],
  onSaveGradeScale,
  onDeleteGradeScale,
}: GradingScalesTabProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingScale, setEditingScale] = useState<GradeScale | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'GRADE_POINT' | 'PERCENTAGE' | 'CO_SCHOLASTIC'>('GRADE_POINT');
  const [isDefault, setIsDefault] = useState(false);
  const [applicableClassIds, setApplicableClassIds] = useState<string[]>([]);
  const [bands, setBands] = useState<GradeBand[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const openCreateModal = () => {
    setEditingScale(null);
    setName('');
    setDescription('');
    setType('GRADE_POINT');
    setIsDefault(false);
    setApplicableClassIds([]);
    setBands([
      { grade: 'A+', minPercent: 90, maxPercent: 100, gradePoint: 10, remark: 'Outstanding' },
      { grade: 'A', minPercent: 80, maxPercent: 89, gradePoint: 9, remark: 'Excellent' },
      { grade: 'B', minPercent: 60, maxPercent: 79, gradePoint: 7, remark: 'Good' },
      { grade: 'C', minPercent: 40, maxPercent: 59, gradePoint: 5, remark: 'Average' },
      { grade: 'F', minPercent: 0, maxPercent: 39, gradePoint: 0, remark: 'Needs Improvement' },
    ]);
    setIsModalOpen(true);
  };

  const openEditModal = (scale: GradeScale) => {
    setEditingScale(scale);
    setName(scale.name || '');
    setDescription(scale.description || '');
    setType(scale.type || 'GRADE_POINT');
    setIsDefault(Boolean(scale.isDefault));
    setApplicableClassIds(Array.isArray(scale.applicableClassIds) ? scale.applicableClassIds : []);
    setBands((scale.bands || []).map(b => ({ ...b })));
    setIsModalOpen(true);
  };

  const toggleClassMapping = (classId: string) => {
    setApplicableClassIds(prev =>
      prev.includes(classId) ? prev.filter(id => id !== classId) : [...prev, classId]
    );
  };

  const handleAddBand = () => {
    setBands(prev => [...prev, { grade: '', minPercent: 0, maxPercent: 0, gradePoint: 0, remark: '' }]);
  };

  const handleRemoveBand = (idx: number) => {
    setBands(prev => prev.filter((_, i) => i !== idx));
  };

  const handleBandChange = (idx: number, field: keyof GradeBand, value: string | number) => {
    setBands(prev => prev.map((b, i) => (i === idx ? { ...b, [field]: value } : b)));
  };

  const handleSave = async () => {
    if (!name.trim() || bands.length === 0) return;
    try {
      setIsSaving(true);
      const targetId = editingScale?.id || `grs_${Date.now()}`;
      await onSaveGradeScale(targetId, {
        name: name.trim(),
        description: description.trim(),
        type,
        isDefault,
        applicableClassIds: isDefault ? [] : applicableClassIds,
        bands: bands.map(b => ({
          grade: b.grade.trim(),
          minPercent: Number(b.minPercent) || 0,
          maxPercent: Number(b.maxPercent) || 0,
          gradePoint: Number(b.gradePoint) || 0,
          remark: b.remark?.trim() || '',
        })),
      });
      setIsModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Award className="h-5 w-5 text-amber-500" />
            Grading Scales & Assessment Schemes
          </h3>
          <p className="text-sm text-slate-500">
            Configure multi-tier scholastic (CBSE/ICSE/GPA) and co-scholastic grading rubrics for report cards.
          </p>
        </div>
        <Button onClick={openCreateModal} className="gradient-indigo text-white shadow-colored-indigo shrink-0">
          <Plus className="h-4 w-4 mr-2" />
          Add Grading Scale
        </Button>
      </div>

      {/* Grading Scales Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {gradeScales.map((scale) => (
          <Card key={scale.id} className="border border-slate-200 shadow-sm hover:shadow-md transition-all bg-white overflow-hidden">
            <div className={`h-1.5 w-full ${scale.type === 'CO_SCHOLASTIC' ? 'bg-emerald-500' : 'bg-indigo-600'}`} />
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <CardTitle className="text-base font-bold text-slate-800">{scale.name}</CardTitle>
                    {scale.isDefault && (
                      <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]">
                        <CheckCircle2 className="h-3 w-3 mr-1" /> Default
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-[10px] bg-slate-50 text-slate-600">
                      {(scale.type || 'GRADE_POINT').replace('_', ' ')}
                    </Badge>
                  </div>
                  <CardDescription className="text-xs text-slate-500 mt-1">
                    {scale.description || 'Custom institutional grading scheme.'}
                  </CardDescription>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => openEditModal(scale)}
                    className="h-8 w-8 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                    title="Edit Grading Scale"
                  >
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  {onDeleteGradeScale && !scale.isDefault && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onDeleteGradeScale(scale.id)}
                      className="h-8 w-8 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Delete Grading Scale"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-0">
              <div className="border border-slate-100 rounded-xl overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100">
                    <tr>
                      <th className="py-2 px-3 text-left">Grade</th>
                      <th className="py-2 px-3 text-left">Range (%)</th>
                      <th className="py-2 px-3 text-center">Point</th>
                      <th className="py-2 px-3 text-left">Remark</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(scale.bands || []).map((band, i) => (
                      <tr key={i} className="hover:bg-slate-50/70">
                        <td className="py-2 px-3 font-bold text-indigo-700">{band.grade}</td>
                        <td className="py-2 px-3 text-slate-700">{band.minPercent}% – {band.maxPercent}%</td>
                        <td className="py-2 px-3 text-center font-mono text-slate-600">{band.gradePoint}</td>
                        <td className="py-2 px-3 text-slate-500">{band.remark || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-3 flex items-center gap-1.5 flex-wrap">
                <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                {scale.isDefault ? (
                  <span className="text-[11px] text-emerald-700 font-medium">
                    Default scheme (applies to all {classes.length} classes)
                  </span>
                ) : (scale.applicableClassIds && scale.applicableClassIds.length > 0) ? (
                  scale.applicableClassIds.map(clsId => {
                    const cls = classes.find(c => c.id === clsId);
                    return (
                      <Badge key={clsId} variant="outline" className="text-[10px] bg-indigo-50 text-indigo-700 border-indigo-200">
                        {cls?.name || cls?.grade || clsId}
                      </Badge>
                    );
                  })
                ) : (
                  <span className="text-[11px] text-slate-400">
                    No classes mapped yet — click Edit to assign classes
                  </span>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Add / Edit Grading Scale Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-2xl bg-white border-slate-200 max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-slate-800">
              {editingScale ? 'Edit Grading Scale' : 'Create Grading Scale'}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Define percentage bands, grade labels, grade points, and descriptive remarks.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Scheme Name *</Label>
                <Input
                  placeholder="e.g. CBSE 9-Point Scale"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Scale Type</Label>
                <Select value={type} onValueChange={(v: any) => setType(v)}>
                  <SelectTrigger className="bg-white border-slate-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white z-[100]">
                    <SelectItem value="GRADE_POINT">Grade Point (GPA / CBSE)</SelectItem>
                    <SelectItem value="PERCENTAGE">Percentage Based</SelectItem>
                    <SelectItem value="CO_SCHOLASTIC">Co-Scholastic Rubric</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Description</Label>
              <Input
                placeholder="e.g. Applicable for Grades 6 to 10"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {/* Class Mapping Section */}
            <div className="space-y-2 border border-slate-200 rounded-xl p-3 bg-slate-50/60">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <Checkbox checked={isDefault} onCheckedChange={(c) => setIsDefault(Boolean(c))} />
                <div>
                  <p className="text-xs font-semibold text-slate-800">Set as Default for All Classes</p>
                  <p className="text-[10px] text-slate-500">Automatically applies to any class without a custom grading scale.</p>
                </div>
              </label>

              {!isDefault && classes.length > 0 && (
                <div className="pt-2 border-t border-slate-200/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold text-slate-700">
                      Map to Specific Classes ({applicableClassIds.length} selected)
                    </Label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setApplicableClassIds(classes.map(c => c.id))}
                        className="text-[11px] font-medium text-indigo-600 hover:underline"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setApplicableClassIds([])}
                        className="text-[11px] font-medium text-slate-500 hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-32 overflow-y-auto pr-1">
                    {classes.map((cls) => (
                      <label
                        key={cls.id}
                        className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                          applicableClassIds.includes(cls.id)
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-800 font-semibold'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <Checkbox
                          checked={applicableClassIds.includes(cls.id)}
                          onCheckedChange={() => toggleClassMapping(cls.id)}
                        />
                        <span className="truncate">{cls.name || cls.grade || cls.id}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-slate-700">Grade Bands</Label>
                <Button type="button" variant="outline" size="sm" onClick={handleAddBand} className="h-7 text-xs">
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add Band
                </Button>
              </div>

              <div className="space-y-2 border border-slate-200 rounded-xl p-3 bg-slate-50/50">
                {bands.map((band, idx) => (
                  <div key={idx} className="grid grid-cols-[70px_80px_80px_70px_1fr_32px] gap-2 items-center">
                    <Input
                      placeholder="A1"
                      value={band.grade}
                      onChange={(e) => handleBandChange(idx, 'grade', e.target.value)}
                      className="h-8 text-xs bg-white font-semibold"
                    />
                    <Input
                      type="number"
                      placeholder="Min %"
                      value={band.minPercent}
                      onChange={(e) => handleBandChange(idx, 'minPercent', Number(e.target.value))}
                      className="h-8 text-xs bg-white"
                    />
                    <Input
                      type="number"
                      placeholder="Max %"
                      value={band.maxPercent}
                      onChange={(e) => handleBandChange(idx, 'maxPercent', Number(e.target.value))}
                      className="h-8 text-xs bg-white"
                    />
                    <Input
                      type="number"
                      placeholder="Pt"
                      value={band.gradePoint}
                      onChange={(e) => handleBandChange(idx, 'gradePoint', Number(e.target.value))}
                      className="h-8 text-xs bg-white"
                    />
                    <Input
                      placeholder="Remark"
                      value={band.remark || ''}
                      onChange={(e) => handleBandChange(idx, 'remark', e.target.value)}
                      className="h-8 text-xs bg-white"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveBand(idx)}
                      className="h-8 w-8 text-rose-500 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter className="border-t pt-3">
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={!name.trim() || bands.length === 0 || isSaving} className="gradient-indigo text-white gap-1.5">
              <Save className="h-4 w-4" /> {isSaving ? 'Saving...' : 'Save Scheme'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default GradingScalesTab;

