import React, { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Award, Plus, Trash2, Loader2 } from "lucide-react";
import { Teacher } from '../../constants';
import teacherService from '@/api/services/teacherService';
import { queryKeys } from '@/api/queryKeys';
import { useEmployeeStore } from '@/store';
import { usePermission } from '@/shared/hooks/usePermission';
import { toast } from '@/components/ui/Toast';

interface TeacherAchievementsTabProps {
  teacher: Teacher;
  onUpdated?: (updated: Teacher) => void;
}

export function TeacherAchievementsTab({ teacher, onUpdated }: TeacherAchievementsTabProps) {
  const queryClient = useQueryClient();
  const { can } = usePermission();
  const canUpdateStaff = can('staff.update');

  const rawAchievements = (teacher as any)?.achievements;
  const initialItems: string[] = useMemo(
    () => (Array.isArray(rawAchievements) ? rawAchievements : []),
    [rawAchievements],
  );
  const [localOverride, setLocalOverride] = useState<{ teacherId: string; items: string[] } | null>(null);
  const items =
    localOverride && localOverride.teacherId === teacher.id
      ? localOverride.items
      : initialItems;
  const [newItem, setNewItem] = useState('');
  const [saving, setSaving] = useState(false);

  const persistList = async (nextList: string[], successMsg: string) => {
    if (!canUpdateStaff) return;
    try {
      setSaving(true);
      const updated = await teacherService.updateTeacher(teacher.id, { achievements: nextList });
      setLocalOverride({ teacherId: teacher.id, items: nextList });
      useEmployeeStore.getState().upsertEntity(updated);
      queryClient.setQueryData(queryKeys.teachers.detail(teacher.id), (prev: any) =>
        prev && typeof prev === 'object' && 'staff' in prev && prev.staff
          ? { ...prev, staff: { ...prev.staff, ...updated } }
          : updated,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.teachers.lists() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.teachers.detail(teacher.id) }),
      ]);
      onUpdated?.(updated as any);
      toast.success(successMsg);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to update achievements');
    } finally {
      setSaving(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUpdateStaff) return;
    const trimmed = newItem.trim();
    if (!trimmed) return;
    await persistList([...items, trimmed], 'Achievement added to staff profile');
    setNewItem('');
  };

  const handleRemove = async (idx: number) => {
    if (!canUpdateStaff) return;
    const next = items.filter((_, i) => i !== idx);
    await persistList(next, 'Achievement removed');
  };

  return (
    <Card className="border-0 shadow-xl glass-card">
      <CardHeader>
        <CardTitle className="text-lg font-semibold bg-gradient-to-r from-amber-600 to-orange-600 bg-clip-text text-transparent">
          Achievements, Certifications & Recognitions
        </CardTitle>
        <CardDescription>Verified awards, B.Ed/CTET/PG certifications, and faculty recognitions</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {canUpdateStaff && (
          <form onSubmit={handleAdd} className="flex gap-2">
            <Input
              placeholder="e.g., CBSE Best Science Educator 2025 or CTET Qualified"
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              disabled={saving}
            />
            <Button type="submit" disabled={saving || !newItem.trim()} className="gap-1.5 shrink-0">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add
            </Button>
          </form>
        )}

        {items.length > 0 ? (
          <div className="space-y-2.5">
            {items.map((item, idx) => (
              <div
                key={`${item}-${idx}`}
                className="flex items-center justify-between p-3.5 rounded-xl bg-amber-50/50 border border-amber-200/70"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Award className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-medium text-slate-900">{item}</span>
                </div>
                {canUpdateStaff && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={saving}
                    onClick={() => handleRemove(idx)}
                    className="h-8 w-8 p-0 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="py-10 flex flex-col items-center justify-center text-center space-y-2">
            <div className="h-11 w-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100">
              <Award className="h-5 w-5" />
            </div>
            <h4 className="text-sm font-semibold text-slate-700">No Achievements Recorded Yet</h4>
            <p className="text-xs text-slate-500 max-w-xs">
              Add certifications or recognitions above to maintain an auditable HR credential trail.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
export default TeacherAchievementsTab;
