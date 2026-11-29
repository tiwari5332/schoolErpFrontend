import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Award, Plus, Trash2, Loader2 } from "lucide-react";
import { Teacher } from '../../constants';
import teacherService from '@/api/services/teacherService';
import { toast } from '@/components/ui/Toast';

interface TeacherAchievementsTabProps {
  teacher: Teacher;
  onUpdated?: (updated: Teacher) => void;
}

export function TeacherAchievementsTab({ teacher, onUpdated }: TeacherAchievementsTabProps) {
  const initialItems: string[] = Array.isArray((teacher as any)?.achievements)
    ? (teacher as any).achievements
    : [];
  const [items, setItems] = useState<string[]>(initialItems);
  const [newItem, setNewItem] = useState('');
  const [saving, setSaving] = useState(false);

  const persistList = async (nextList: string[], successMsg: string) => {
    try {
      setSaving(true);
      const updated = await teacherService.updateTeacher(teacher.id, { achievements: nextList });
      setItems(nextList);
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
    const trimmed = newItem.trim();
    if (!trimmed) return;
    await persistList([...items, trimmed], 'Achievement added to staff profile');
    setNewItem('');
  };

  const handleRemove = async (idx: number) => {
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
