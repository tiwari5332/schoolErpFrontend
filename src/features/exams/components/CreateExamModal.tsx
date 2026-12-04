import React, { useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ExamPaper } from '../types';
import { Plus, Trash2, BookOpen } from 'lucide-react';
import { useClassesQuery, useSubjectsQuery } from '@/api/queries/useAcademicQuery';

interface CreateExamModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (exam: any) => Promise<void> | void;
}

export function CreateExamModal({ isOpen, onClose, onSave }: CreateExamModalProps) {
  const { classes } = useClassesQuery();
  const { subjects } = useSubjectsQuery();

  const [step, setStep] = useState<1 | 2>(1);
  const [title, setTitle] = useState('');
  const [term, setTerm] = useState<'Term 1' | 'Term 2' | 'Mid-Term' | 'Annual' | 'Unit Test'>('Term 1');
  const [classId, setClassId] = useState('');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() => new Date(Date.now() + 864000000).toISOString().slice(0, 10));
  const [customPapers, setCustomPapers] = useState<ExamPaper[] | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const effectiveClassId = classId || classes[0]?.id || '';
  const defaultPapers = useMemo<ExamPaper[]>(
    () =>
      subjects.slice(0, 4).map((sub, idx) => ({
        id: `p_${idx}_${sub.id}`,
        subjectId: sub.id,
        subjectName: sub.name,
        examDate: startDate,
        startTime: '09:00',
        endTime: '12:00',
        maxMarks: 100,
        passMarks: 33,
      })),
    [subjects, startDate],
  );
  const papers = customPapers ?? defaultPapers;
  const setPapers = (updater: ExamPaper[] | ((prev: ExamPaper[]) => ExamPaper[])) => {
    setCustomPapers(typeof updater === 'function' ? updater(papers) : updater);
  };

  const handleAddPaper = () => {
    const firstSub = subjects[0];
    setCustomPapers([
      ...papers,
      {
        id: `p_${Date.now()}`,
        subjectId: firstSub?.id || '',
        subjectName: firstSub?.name || 'Subject',
        examDate: endDate,
        startTime: '09:00',
        endTime: '12:00',
        maxMarks: 100,
        passMarks: 33,
      },
    ]);
  };

  const handlePaperChange = (id: string, field: keyof ExamPaper, val: any) => {
    setCustomPapers(
      papers.map((p) => {
        if (p.id !== id) return p;
        if (field === 'subjectId') {
          const found = subjects.find((s) => s.id === val);
          return { ...p, subjectId: val, subjectName: found?.name || p.subjectName };
        }
        return { ...p, [field]: val };
      }),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !effectiveClassId) return;
    try {
      setIsSubmitting(true);
      await onSave({
        title: title.trim(),
        term,
        classId: effectiveClassId,
        startDate,
        endDate,
        papers: papers.filter((p) => p.subjectId),
      });
      setTitle('');
      setStep(1);
      setCustomPapers(null);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          setStep(1);
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-2xl bg-white rounded-2xl p-6 border border-slate-200/80 shadow-2xl">
        <DialogHeader className="border-b border-slate-100 pb-3">
          <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-indigo-600" />
            Create Examination & Date Sheet
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Step {step} of 2: {step === 1 ? 'Exam Schedule & Target Class' : 'Configure Subject Papers & Passing Criteria'}
          </DialogDescription>
        </DialogHeader>

        {step === 1 ? (
          <div className="space-y-4 py-3">
            <div>
              <Label className="text-xs font-semibold text-slate-700">Exam Title *</Label>
              <Input
                placeholder="e.g. Term 1 Summative Assessment 2026"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 h-10 rounded-xl"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs font-semibold text-slate-700">Exam Type</Label>
                <Select value={term} onValueChange={(v: any) => setTerm(v)}>
                  <SelectTrigger className="mt-1 h-10 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Term 1">Term 1</SelectItem>
                    <SelectItem value="Term 2">Term 2</SelectItem>
                    <SelectItem value="Mid-Term">Mid-Term</SelectItem>
                    <SelectItem value="Annual">Annual Finals</SelectItem>
                    <SelectItem value="Unit Test">Unit Test</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700">Target Class *</Label>
                <Select value={classId} onValueChange={setClassId}>
                  <SelectTrigger className="mt-1 h-10 rounded-xl">
                    <SelectValue placeholder="Select Class" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name || c.grade}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs font-semibold text-slate-700">Start Date</Label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="mt-1 h-10 rounded-xl" />
              </div>
              <div>
                <Label className="text-xs font-semibold text-slate-700">End Date</Label>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="mt-1 h-10 rounded-xl" />
              </div>
            </div>

            <DialogFooter className="pt-4 border-t border-slate-100 flex justify-between">
              <Button type="button" variant="outline" onClick={onClose} className="rounded-xl">Cancel</Button>
              <Button
                type="button"
                disabled={!title.trim() || !classId}
                onClick={() => setStep(2)}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                Next: Configure Papers →
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 py-3">
            <div className="flex justify-between items-center">
              <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Subject Papers ({papers.length})</p>
              <Button type="button" size="sm" variant="outline" onClick={handleAddPaper} className="h-8 gap-1 rounded-xl text-xs">
                <Plus className="h-3.5 w-3.5" /> Add Paper
              </Button>
            </div>

            <div className="max-h-[280px] overflow-y-auto space-y-2 pr-1">
              {papers.map((p) => (
                <div key={p.id} className="grid grid-cols-12 gap-2 items-center p-2 rounded-xl border border-slate-200 bg-slate-50/50 text-xs">
                  <div className="col-span-4">
                    <Select value={p.subjectId} onValueChange={(v) => handlePaperChange(p.id, 'subjectId', v)}>
                      <SelectTrigger className="h-8 text-xs bg-white">
                        <SelectValue placeholder="Subject" />
                      </SelectTrigger>
                      <SelectContent>
                        {subjects.map((s) => (
                          <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-3">
                    <Input
                      type="date"
                      value={p.examDate}
                      onChange={(e) => handlePaperChange(p.id, 'examDate', e.target.value)}
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                  <div className="col-span-2">
                    <Input
                      type="number"
                      value={p.maxMarks}
                      onChange={(e) => handlePaperChange(p.id, 'maxMarks', Number(e.target.value))}
                      className="h-8 text-xs bg-white"
                      title="Max Marks"
                    />
                  </div>
                  <div className="col-span-2">
                    <Input
                      type="number"
                      value={p.passMarks}
                      onChange={(e) => handlePaperChange(p.id, 'passMarks', Number(e.target.value))}
                      className="h-8 text-xs bg-white"
                      title="Pass Marks"
                    />
                  </div>
                  <div className="col-span-1 text-right">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setPapers((prev) => prev.filter((item) => item.id !== p.id))}
                      className="h-7 w-7 p-0 text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <DialogFooter className="pt-4 border-t border-slate-100 flex justify-between">
              <Button type="button" variant="outline" onClick={() => setStep(1)} className="rounded-xl">← Back</Button>
              <Button type="submit" disabled={isSubmitting} className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white">
                {isSubmitting ? 'Saving...' : 'Create Examination'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
