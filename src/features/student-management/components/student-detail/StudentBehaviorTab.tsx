import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Award, AlertOctagon, ThumbsUp, ThumbsDown, User, Calendar, Trash2, Loader2, X } from "lucide-react";
import studentService from '@/api/services/studentService';
import { usePermission } from '@/shared/hooks/usePermission';
import { toast } from '@/components/ui/Toast';

interface StudentIncident {
  id: string;
  studentId: string;
  title: string;
  description: string;
  type: 'Merit' | 'Demerit';
  points: number;
  reportedBy: string;
  date: string;
}

interface StudentBehaviorTabProps {
  studentId: string;
}

export function StudentBehaviorTab({ studentId }: StudentBehaviorTabProps) {
  const { can } = usePermission();
  const canEditStudent = can('students.update');
  const [incidentState, setIncidentState] = useState<{ studentId: string; items: StudentIncident[] }>({
    studentId: '',
    items: [],
  });
  const [loadedStudentId, setLoadedStudentId] = useState('');
  const incidents = incidentState.studentId === studentId ? incidentState.items : [];
  const isLoading = Boolean(studentId && loadedStudentId !== studentId);
  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'Merit' | 'Demerit'>('Merit');
  const [points, setPoints] = useState(5);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!studentId) return;
    let cancelled = false;
    studentService
      .getIncidents(studentId)
      .then((items) => {
        if (!cancelled) setIncidentState({ studentId, items: Array.isArray(items) ? items : [] });
      })
      .catch(() => {
        if (!cancelled) setIncidentState({ studentId, items: [] });
      })
      .finally(() => {
        if (!cancelled) setLoadedStudentId(studentId);
      });
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  const handleLogIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Please enter an incident title.');
      return;
    }
    try {
      setIsSaving(true);
      const created = await studentService.createIncident(studentId, {
        title: title.trim(),
        description: description.trim(),
        type,
        points: Math.abs(Number(points) || 5),
      });
      setIncidentState((prev) => ({
        studentId,
        items: [created, ...(prev.studentId === studentId ? prev.items : [])],
      }));
      setTitle('');
      setDescription('');
      setIsAdding(false);
      toast.success('Incident logged to student record.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to log incident.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await studentService.deleteIncident(studentId, id);
      setIncidentState((prev) => ({
        studentId,
        items: (prev.studentId === studentId ? prev.items : []).filter((i) => i.id !== id),
      }));
      toast.success('Incident removed.');
    } catch {
      toast.error('Failed to remove incident.');
    }
  };

  const totalPoints = incidents.reduce((sum, inc) => sum + Number(inc.points || 0), 0);
  const merits = incidents.filter((i) => i.type === 'Merit').length;
  const demerits = incidents.filter((i) => i.type === 'Demerit').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h3 className="text-xl font-bold text-slate-800">Behavior & Discipline</h3>
          <p className="text-sm text-slate-500">Track student merits, demerits, and overall conduct</p>
        </div>
        {canEditStudent && (
          <Button
            onClick={() => setIsAdding((v) => !v)}
            className="gap-2 gradient-indigo text-white shadow-colored-indigo hover:scale-[1.02] transition-all"
          >
            {isAdding ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {isAdding ? 'Cancel' : 'Log Incident'}
          </Button>
        )}
      </div>

      {canEditStudent && isAdding && (
        <Card className="border border-indigo-200 bg-indigo-50/40 shadow-sm">
          <CardContent className="p-4">
            <form onSubmit={handleLogIncident} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div>
                <Label className="text-xs font-semibold">Type</Label>
                <Select value={type} onValueChange={(v) => setType(v as 'Merit' | 'Demerit')}>
                  <SelectTrigger className="h-9 bg-white text-xs mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Merit">Merit (+ Points)</SelectItem>
                    <SelectItem value="Demerit">Demerit (- Points)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs font-semibold">Points</Label>
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={points}
                  onChange={(e) => setPoints(Number(e.target.value))}
                  className="h-9 bg-white text-xs mt-1"
                />
              </div>
              <div className="md:col-span-2">
                <Label className="text-xs font-semibold">Title *</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Inter-school Science Quiz Winner"
                  className="h-9 bg-white text-xs mt-1"
                />
              </div>
              <div className="md:col-span-3">
                <Label className="text-xs font-semibold">Notes / Observation</Label>
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional details recorded by faculty..."
                  className="h-9 bg-white text-xs mt-1"
                />
              </div>
              <Button type="submit" disabled={isSaving} className="h-9 bg-indigo-600 hover:bg-indigo-700 text-white text-xs">
                {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null} Save Incident
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-0 shadow-sm bg-gradient-to-br from-indigo-50 to-white">
          <CardContent className="p-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-slate-500 mb-1">Net Conduct Score</p>
                <h4 className={`text-3xl font-bold ${totalPoints >= 0 ? 'text-indigo-600' : 'text-rose-600'}`}>
                  {totalPoints > 0 ? `+${totalPoints}` : totalPoints}
                </h4>
              </div>
              <div className="p-3 bg-indigo-100 rounded-xl text-indigo-600">
                <Award className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm bg-gradient-to-br from-emerald-50 to-white">
          <CardContent className="p-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-slate-500 mb-1">Total Merits</p>
                <h4 className="text-3xl font-bold text-emerald-600">{merits}</h4>
              </div>
              <div className="p-3 bg-emerald-100 rounded-xl text-emerald-600">
                <ThumbsUp className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm bg-gradient-to-br from-rose-50 to-white">
          <CardContent className="p-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-slate-500 mb-1">Total Demerits</p>
                <h4 className="text-3xl font-bold text-rose-600">{demerits}</h4>
              </div>
              <div className="p-3 bg-rose-100 rounded-xl text-rose-600">
                <ThumbsDown className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-0 shadow-md glass-card">
        <CardHeader className="border-b border-slate-100 bg-white/50 pb-4">
          <CardTitle className="text-lg text-slate-800">Incident Timeline</CardTitle>
          <CardDescription>Chronological log of all recorded behaviors</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading conduct history...
            </div>
          ) : incidents.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No disciplinary or merit incidents recorded for this student yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {incidents.map((incident) => (
                <div key={incident.id} className="p-6 hover:bg-slate-50/50 transition-colors">
                  <div className="flex gap-4">
                    <div className="mt-1 flex-shrink-0">
                      {incident.type === 'Merit' ? (
                        <div className="h-10 w-10 rounded-full bg-emerald-100 flex items-center justify-center border border-emerald-200">
                          <Award className="h-5 w-5 text-emerald-600" />
                        </div>
                      ) : (
                        <div className="h-10 w-10 rounded-full bg-rose-100 flex items-center justify-center border border-rose-200">
                          <AlertOctagon className="h-5 w-5 text-rose-600" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <h4 className="font-semibold text-slate-900">{incident.title}</h4>
                          <p className="text-sm text-slate-600 mt-1">{incident.description || '—'}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="outline"
                            className={
                              incident.type === 'Merit'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }
                          >
                            {incident.points > 0 ? `+${incident.points}` : incident.points} pts
                          </Badge>
                          {canEditStudent && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete(incident.id)}
                              className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-4 text-xs text-slate-400 pt-1">
                        <span className="flex items-center gap-1">
                          <User className="h-3 w-3" /> {incident.reportedBy}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" /> {new Date(incident.date).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
