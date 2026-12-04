import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Exam } from '../types';
import { Printer, ShieldCheck, User, AlertTriangle } from 'lucide-react';
import { EduTrioLogoSimple } from '@/components/EduTrioLogo';
import studentService, { StudentDTO } from '@/api/services/studentService';

interface AdmitCardModalProps {
  exam: Exam | null;
  studentId?: string;
  isOpen: boolean;
  onClose: () => void;
}

export function AdmitCardModal({ exam, studentId: initialStudentId, isOpen, onClose }: AdmitCardModalProps) {
  const [students, setStudents] = useState<StudentDTO[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState(initialStudentId || '');
  const [schoolName, setSchoolName] = useState('Official Examination Hall Ticket');
  const [blockOnDues, setBlockOnDues] = useState(false);

  useEffect(() => {
    if (!isOpen || !exam) return;
    let cancelled = false;
    import('@/store').then(({ useSchoolStore }) => {
      const store = useSchoolStore.getState();
      store.fetchSchoolProfileOnce().then((s) => {
        if (!cancelled && s?.name) setSchoolName(s.name);
      }).catch(() => {});
      store.fetchSchoolPreferencesOnce().then((p) => {
        if (!cancelled) setBlockOnDues(Boolean(p?.blockAdmitCardOnDues));
      }).catch(() => {});
    });

    studentService
      .getStudents({ classId: exam.classId || undefined, pageSize: 100 })
      .then((list) => {
        if (cancelled) return;
        setStudents(list);
        setSelectedStudentId((prev) => {
          if (list.length > 0 && (!prev || !list.some((s) => s.id === prev))) {
            return list[0].id;
          }
          return prev;
        });
      })
      .catch(() => {
        if (!cancelled) setStudents([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, exam]);

  if (!exam || !isOpen) return null;

  const student = students.find((s) => s.id === selectedStudentId) || students[0];
  const hasDuesBlock = Boolean(blockOnDues && student && Number(student.feeDue || 0) > 0);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl bg-white rounded-2xl p-0 overflow-hidden border border-slate-200 shadow-2xl">
        <DialogHeader className="p-4 border-b border-slate-100 print:hidden flex flex-row items-center justify-between gap-2">
          <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-indigo-600" /> Examination Admit Card
          </DialogTitle>
          <div className="flex items-center gap-2 pr-6">
            {students.length > 0 && (
              <Select value={selectedStudentId} onValueChange={setSelectedStudentId}>
                <SelectTrigger className="h-8 text-xs rounded-xl w-[190px]">
                  <SelectValue placeholder="Select Student" />
                </SelectTrigger>
                <SelectContent>
                  {students.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.rollNo ? `#${s.rollNo} ` : ''}{s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Button
              size="sm"
              variant="outline"
              disabled={hasDuesBlock || !student}
              onClick={() => window.print()}
              className="gap-1.5 rounded-xl h-8 text-xs"
            >
              <Printer className="h-3.5 w-3.5" /> Print Hall Ticket
            </Button>
          </div>
        </DialogHeader>

        {!student ? (
          <div className="p-16 text-center text-xs text-slate-400">
            No enrolled students found for {exam.className}.
          </div>
        ) : (
          <div id="admit-card-printable" className="p-8 bg-white max-h-[80vh] overflow-y-auto space-y-5">
            {hasDuesBlock && (
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-800 flex items-center gap-2 print:hidden">
                <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                <span>
                  Admit Card download/print is blocked by School Preferences because this student has pending dues of ₹
                  {Number(student.feeDue || 0).toLocaleString('en-IN')}.
                </span>
              </div>
            )}

            <div className="text-center border-b-2 border-slate-900 pb-3">
              <div className="flex justify-center mb-1">
                <EduTrioLogoSimple size="md" />
              </div>
              <h1 className="text-lg font-black text-slate-900 uppercase tracking-wide">{schoolName}</h1>
              <div className="mt-1.5 inline-block px-3 py-0.5 bg-slate-900 text-white rounded text-[11px] font-bold uppercase tracking-wider">
                Official Examination Hall Ticket / Admit Card
              </div>
            </div>

            <div className="flex justify-between items-start bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div className="space-y-1 text-xs">
                <p><span className="font-bold text-slate-700">Exam Title:</span> <span className="font-semibold text-slate-900">{exam.title}</span></p>
                <p><span className="font-bold text-slate-700">Candidate Name:</span> <span className="font-bold text-indigo-700 text-sm">{student.name}</span></p>
                <p><span className="font-bold text-slate-700">Admission / Roll No:</span> <span className="font-bold text-slate-900">{student.admissionNo || student.id} {student.rollNo ? `• Roll #${student.rollNo}` : ''}</span></p>
                <p><span className="font-bold text-slate-700">Class &amp; Section:</span> {student.grade} ({student.class})</p>
                <p><span className="font-bold text-slate-700">Guardian Name:</span> {student.guardian || 'Parent / Guardian'}</p>
              </div>
              <div className="h-28 w-24 border-2 border-dashed border-slate-300 rounded-lg flex flex-col items-center justify-center text-slate-400 bg-white overflow-hidden">
                {student.avatar ? (
                  <img src={student.avatar} alt={student.name} className="h-full w-full object-cover" />
                ) : (
                  <>
                    <User className="h-8 w-8 text-slate-300 mb-1" />
                    <span className="text-[9px] uppercase font-bold text-slate-400">Affix Photo</span>
                  </>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Scheduled Papers &amp; Timetable</h3>
              <table className="w-full text-xs border border-slate-200 rounded-xl overflow-hidden">
                <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3 text-left">Subject</th>
                    <th className="py-2 px-3 text-left">Exam Date</th>
                    <th className="py-2 px-3 text-left">Timings</th>
                    <th className="py-2 px-3 text-center">Max Marks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {exam.papers.map((paper) => (
                    <tr key={paper.id}>
                      <td className="py-2 px-3 font-semibold text-slate-900">{paper.subjectName}</td>
                      <td className="py-2 px-3 text-slate-700">{paper.examDate}</td>
                      <td className="py-2 px-3 text-slate-600">{paper.startTime} - {paper.endTime}</td>
                      <td className="py-2 px-3 text-center font-bold">{paper.maxMarks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-8 flex justify-between text-center text-xs text-slate-600">
              <div><div className="w-32 border-b border-slate-400 mb-1" />Candidate Sign</div>
              <div><div className="w-32 border-b border-slate-400 mb-1" />Controller of Exams</div>
              <div><div className="w-32 border-b border-slate-400 mb-1" />Principal (Seal)</div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
