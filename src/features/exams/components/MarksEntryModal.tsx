import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Exam, StudentMarksRecord, calculateGrade } from '../types';
import examService from '../examService';
import { useClassesQuery } from '@/api/queries/useAcademicQuery';
import { toast } from '@/components/ui/Toast';
import { CheckCircle2, Save, Lock, BookOpen, Loader2 } from 'lucide-react';

interface MarksEntryModalProps {
  exam: Exam | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export function MarksEntryModal({ exam, isOpen, onClose, onSaved }: MarksEntryModalProps) {
  const { classes } = useClassesQuery();
  const [selectedPaperId, setSelectedPaperId] = useState<string>('');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('');
  const [records, setRecords] = useState<StudentMarksRecord[]>([]);
  const [isLocked, setIsLocked] = useState(false);
  const [loadedKey, setLoadedKey] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isSavedToast, setIsSavedToast] = useState(false);
  const savedToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (savedToastTimerRef.current) clearTimeout(savedToastTimerRef.current);
    };
  }, []);

  const currentPaper = useMemo(
    () => (exam?.papers || []).find((p) => p.id === selectedPaperId) || exam?.papers?.[0],
    [exam, selectedPaperId]
  );
  const effectivePaperId = currentPaper?.id || '';

  const targetClassId = (currentPaper as any)?.classId || exam?.classId || '';
  const targetClass = useMemo(
    () => classes.find((c) => c.id === targetClassId),
    [classes, targetClassId]
  );

  const effectiveSectionId = useMemo(() => {
    const secs = targetClass?.sections || [];
    if (secs.length === 0) return '';
    return secs.some((s) => s.id === selectedSectionId) ? selectedSectionId : secs[0].id;
  }, [targetClass, selectedSectionId]);

  const requestKey =
    isOpen && exam && currentPaper && targetClassId && effectiveSectionId
      ? `${exam.id}:${targetClassId}:${effectiveSectionId}:${currentPaper.subjectId}`
      : '';
  const isLoading = Boolean(requestKey && loadedKey !== requestKey);

  useEffect(() => {
    if (!requestKey || !exam || !currentPaper || !targetClassId || !effectiveSectionId) return;
    let cancelled = false;
    examService
      .getMarksForPaper(
        exam.id,
        targetClassId,
        effectiveSectionId,
        currentPaper.subjectId,
        currentPaper.maxMarks
      )
      .then((res) => {
        if (cancelled) return;
        setRecords(res.students);
        setIsLocked(res.isLocked);
      })
      .catch(() => {
        if (!cancelled) setRecords([]);
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey);
      });
    return () => {
      cancelled = true;
    };
  }, [requestKey, exam, currentPaper, targetClassId, effectiveSectionId]);

  if (!exam) return null;

  const maxMarks = currentPaper ? currentPaper.maxMarks : 100;
  const passMarks = currentPaper ? currentPaper.passMarks : 33;

  const handleMarkChange = (index: number, val: string) => {
    if (isLocked) return;
    const num = Math.min(maxMarks, Math.max(0, Number(val) || 0));
    const updated = [...records];
    const gradeInfo = calculateGrade(num, maxMarks);
    updated[index] = {
      ...updated[index],
      marksObtained: num,
      grade: gradeInfo.grade,
      isAbsent: false,
    };
    setRecords(updated);
  };

  const handleToggleAbsent = (index: number) => {
    if (isLocked) return;
    const updated = [...records];
    const curr = updated[index].isAbsent;
    updated[index] = {
      ...updated[index],
      isAbsent: !curr,
      marksObtained: !curr ? 0 : updated[index].marksObtained,
      grade: !curr ? 'AB' : calculateGrade(updated[index].marksObtained, maxMarks).grade,
    };
    setRecords(updated);
  };

  const handleSave = async () => {
    if (!currentPaper || !targetClassId || !effectiveSectionId) return;
    try {
      setIsSaving(true);
      await examService.saveMarksForPaper(
        exam.id,
        targetClassId,
        effectiveSectionId,
        currentPaper.subjectId,
        records
      );
      setIsSavedToast(true);
      if (savedToastTimerRef.current) clearTimeout(savedToastTimerRef.current);
      savedToastTimerRef.current = setTimeout(() => setIsSavedToast(false), 2500);
      toast.success('Marks saved to database!');
      onSaved();
    } catch (e: any) {
      toast.error(e?.message || 'Failed to save marks.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLock = async () => {
    if (!currentPaper || !targetClassId || !effectiveSectionId) return;
    try {
      await examService.lockMarksForPaper(exam.id, targetClassId, effectiveSectionId, currentPaper.subjectId);
      setIsLocked(true);
      toast.success('Marks locked for this paper.');
    } catch (e: any) {
      toast.error(e?.message || 'Failed to lock marks.');
    }
  };

  const passingCount = records.filter((r) => !r.isAbsent && r.marksObtained >= passMarks).length;
  const failingCount = records.filter((r) => !r.isAbsent && r.marksObtained < passMarks).length;
  const absentCount = records.filter((r) => r.isAbsent).length;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl bg-white rounded-2xl p-6 border border-slate-200/80 shadow-2xl max-h-[90vh] flex flex-col">
        <DialogHeader className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-indigo-600" />
              Marks Entry Console — {exam.title}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Class: {exam.className} | Type: {exam.term}
            </DialogDescription>
          </div>

          <div className="flex items-center gap-2 pr-6">
            <Select value={effectiveSectionId} onValueChange={setSelectedSectionId}>
              <SelectTrigger className="h-9 text-xs rounded-xl w-[130px]">
                <SelectValue placeholder="Section" />
              </SelectTrigger>
              <SelectContent>
                {(targetClass?.sections || []).map((s) => (
                  <SelectItem key={s.id} value={s.id}>Section {s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={effectivePaperId} onValueChange={setSelectedPaperId}>
              <SelectTrigger className="h-9 text-xs rounded-xl w-[200px]">
                <SelectValue placeholder="Select Paper" />
              </SelectTrigger>
              <SelectContent>
                {exam.papers.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.subjectName} (/{p.maxMarks})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </DialogHeader>

        <div className="grid grid-cols-4 gap-3 py-3">
          <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/60 text-center">
            <p className="text-[10px] uppercase font-bold text-slate-500">Total Students</p>
            <p className="text-base font-bold text-slate-900">{records.length}</p>
          </div>
          <div className="bg-emerald-50 p-2.5 rounded-xl border border-emerald-200/60 text-center">
            <p className="text-[10px] uppercase font-bold text-emerald-700">Passing (&ge;{passMarks})</p>
            <p className="text-base font-bold text-emerald-800">{passingCount}</p>
          </div>
          <div className="bg-rose-50 p-2.5 rounded-xl border border-rose-200/60 text-center">
            <p className="text-[10px] uppercase font-bold text-rose-700">Below Pass (&lt;{passMarks})</p>
            <p className="text-base font-bold text-rose-800">{failingCount}</p>
          </div>
          <div className="bg-amber-50 p-2.5 rounded-xl border border-amber-200/60 text-center">
            <p className="text-[10px] uppercase font-bold text-amber-700">Absent</p>
            <p className="text-base font-bold text-amber-800">{absentCount}</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto border border-slate-200 rounded-xl">
          {isLoading ? (
            <div className="p-10 text-center text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin inline mr-2" /> Loading student marks...
            </div>
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100/80 sticky top-0 border-b border-slate-200 text-slate-700 font-bold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-2.5 px-3">Roll No</th>
                  <th className="py-2.5 px-3">Student Name</th>
                  <th className="py-2.5 px-3 text-center">Marks (/{maxMarks})</th>
                  <th className="py-2.5 px-3 text-center">Grade</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-400">
                      No active students found in selected section.
                    </td>
                  </tr>
                ) : (
                  records.map((r, idx) => (
                    <tr key={r.studentId} className={r.isAbsent ? 'bg-amber-50/40' : 'hover:bg-slate-50/60'}>
                      <td className="py-2 px-3 font-semibold text-slate-700">{r.rollNo || '—'}</td>
                      <td className="py-2 px-3 font-bold text-slate-900">{r.studentName}</td>
                      <td className="py-2 px-3 text-center">
                        <Input
                          type="number"
                          min={0}
                          max={maxMarks}
                          disabled={r.isAbsent || isLocked}
                          value={r.isAbsent ? '' : r.marksObtained}
                          onChange={(e) => handleMarkChange(idx, e.target.value)}
                          className="h-8 w-20 text-center text-xs font-bold rounded-lg mx-auto"
                        />
                      </td>
                      <td className="py-2 px-3 text-center">
                        <Badge variant="outline" className="font-bold">
                          {r.grade}
                        </Badge>
                      </td>
                      <td className="py-2 px-3 text-center">
                        <Button
                          size="sm"
                          disabled={isLocked}
                          variant={r.isAbsent ? 'destructive' : 'outline'}
                          onClick={() => handleToggleAbsent(idx)}
                          className="h-7 text-[10px] rounded-lg px-2"
                        >
                          {r.isAbsent ? 'Absent' : 'Present'}
                        </Button>
                      </td>
                      <td className="py-2 px-3">
                        <Input
                          disabled={isLocked}
                          placeholder="Optional remark"
                          value={r.remarks}
                          onChange={(e) => {
                            const updated = [...records];
                            updated[idx].remarks = e.target.value;
                            setRecords(updated);
                          }}
                          className="h-8 text-xs rounded-lg"
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        <div className="pt-4 border-t border-slate-100 flex justify-between items-center mt-3">
          <div className="flex items-center gap-2">
            {isLocked && (
              <Badge className="bg-amber-100 text-amber-800 border-amber-200 text-xs">
                <Lock className="h-3 w-3 mr-1" /> Marks Locked
              </Badge>
            )}
            {isSavedToast && (
              <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                <CheckCircle2 className="h-4 w-4" /> Saved
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={onClose} className="rounded-xl">Close</Button>
            {!isLocked && (
              <>
                <Button variant="outline" onClick={handleLock} className="rounded-xl border-amber-300 text-amber-700 gap-1.5 text-xs">
                  <Lock className="h-3.5 w-3.5" /> Lock Paper
                </Button>
                <Button disabled={isSaving || records.length === 0} onClick={handleSave} className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white gap-2">
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save Marks
                </Button>
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
