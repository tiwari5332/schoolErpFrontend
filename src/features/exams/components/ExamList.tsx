import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Exam } from '../types';
import examService from '../examService';
import { useClassesQuery } from '@/api/queries/useAcademicQuery';
import { CreateExamModal } from './CreateExamModal';
import { MarksEntryModal } from './MarksEntryModal';
import { ReportCardModal } from './ReportCardModal';
import { AdmitCardModal } from './AdmitCardModal';
import { toast } from '@/components/ui/Toast';
import {
  BookOpen,
  Plus,
  Search,
  Calendar,
  CheckCircle2,
  Award,
  ShieldCheck,
  Edit,
  Send,
  FileSpreadsheet,
  Trash2,
} from 'lucide-react';

export function ExamList() {
  const { classes: academicClasses } = useClassesQuery();
  const [exams, setExams] = useState<Exam[]>([]);
  const [search, setSearch] = useState('');
  const [termFilter, setTermFilter] = useState('all');
  const [classFilter, setClassFilter] = useState('all');

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [activeMarksExam, setActiveMarksExam] = useState<Exam | null>(null);
  const [activeReportExam, setActiveReportExam] = useState<Exam | null>(null);
  const [activeAdmitExam, setActiveAdmitExam] = useState<Exam | null>(null);

  const loadExams = () => {
    examService.getExams().then(setExams).catch(() => setExams([]));
  };

  useEffect(() => {
    loadExams();
  }, []);

  const handlePublish = async (examId: string) => {
    try {
      await examService.publishExam(examId);
      toast.success('Examination published. Report cards are now live.');
      loadExams();
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Failed to publish exam.');
    }
  };

  const handleDeleteExam = async (examId: string) => {
    try {
      await examService.deleteExam(examId);
      toast.success('Examination deleted.');
      loadExams();
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Cannot delete published examination.');
    }
  };

  const filteredExams = exams.filter((e) => {
    const matchSearch = e.title.toLowerCase().includes(search.toLowerCase()) || e.className.toLowerCase().includes(search.toLowerCase());
    const matchTerm = termFilter === 'all' || String(e.term).toUpperCase() === termFilter.toUpperCase();
    const matchClass = classFilter === 'all' || e.classId === classFilter || e.className.includes(classFilter);
    return matchSearch && matchTerm && matchClass;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-100">
        <div>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-indigo-600" />
            Examinations, Marks &amp; Report Cards
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Schedule examinations, enter marks matrices, publish verified results, and download or email official report cards.
          </p>
        </div>

        <Button
          onClick={() => setIsCreateOpen(true)}
          className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-md gap-2"
        >
          <Plus className="h-4 w-4" /> Create Examination
        </Button>
      </div>

      {/* Filter Bar */}
      <Card className="rounded-2xl border border-slate-200/80 shadow-sm p-4 bg-white">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search by assessment name or class..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-10 rounded-xl"
            />
          </div>

          <div className="w-[180px]">
            <Select value={termFilter} onValueChange={setTermFilter}>
              <SelectTrigger className="h-10 rounded-xl text-xs">
                <SelectValue placeholder="All Terms" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Terms</SelectItem>
                <SelectItem value="TERM">Term Exam</SelectItem>
                <SelectItem value="MID_TERM">Mid-Term</SelectItem>
                <SelectItem value="UNIT">Unit Test</SelectItem>
                <SelectItem value="FINAL">Annual Finals</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="w-[180px]">
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger className="h-10 rounded-xl text-xs">
                <SelectValue placeholder="All Classes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {academicClasses.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id}>
                    {cls.grade || cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {filteredExams.length === 0 ? (
        <Card className="rounded-2xl border border-dashed border-slate-200 p-12 text-center bg-white">
          <p className="text-sm font-medium text-slate-500">No examinations scheduled matching your filters.</p>
          <p className="text-xs text-slate-400 mt-1">Click &ldquo;Create Examination&rdquo; to schedule an assessment.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredExams.map((exam) => (
            <Card key={exam.id} className="rounded-2xl border border-slate-200/80 shadow-md hover:shadow-lg transition-all bg-white flex flex-col overflow-hidden">
              <CardHeader className="bg-gradient-to-br from-indigo-50/50 to-purple-50/30 border-b border-slate-100 p-4">
                <div className="flex justify-between items-start gap-2">
                  <Badge
                    className={`text-[10px] font-bold ${
                      exam.status === 'Published'
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : exam.status === 'Marks Entry'
                        ? 'bg-blue-100 text-blue-800 border-blue-300'
                        : 'bg-amber-100 text-amber-800 border-amber-300'
                    }`}
                    variant="outline"
                  >
                    {exam.status}
                  </Badge>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-indigo-700 bg-white px-2 py-0.5 rounded-md border border-indigo-100">
                      {exam.term}
                    </span>
                    {exam.status !== 'Published' && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteExam(exam.id)}
                        className="h-6 w-6 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Delete Draft Examination"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
                <CardTitle className="text-base font-bold text-slate-900 mt-2 line-clamp-1">
                  {exam.title}
                </CardTitle>
                <p className="text-xs text-slate-500 font-medium">{exam.className} • {exam.id}</p>
              </CardHeader>

              <CardContent className="p-4 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2 text-xs text-slate-600">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-slate-500">
                      <Calendar className="h-3.5 w-3.5" /> Exam Dates
                    </span>
                    <span className="font-semibold text-slate-800">{exam.startDate} to {exam.endDate}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-slate-500">
                      <BookOpen className="h-3.5 w-3.5" /> Papers Count
                    </span>
                    <span className="font-bold text-slate-900">{exam.papers.length} Papers</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-slate-500">
                      <FileSpreadsheet className="h-3.5 w-3.5" /> Marks Entered
                    </span>
                    <span className="font-bold text-indigo-700">
                      {exam.totalStudents > 0
                        ? `${exam.marksEnteredCount || 0} / ${exam.totalStudents} entries`
                        : `${exam.marksEnteredCount || 0} entries`}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setActiveMarksExam(exam)}
                      className="h-8 text-xs rounded-xl border-slate-200 hover:border-indigo-400 gap-1.5"
                    >
                      <Edit className="h-3.5 w-3.5 text-indigo-600" /> Enter Marks
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setActiveAdmitExam(exam)}
                      className="h-8 text-xs rounded-xl border-slate-200 hover:border-slate-400 gap-1.5"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-slate-600" /> Admit Card
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setActiveReportExam(exam)}
                      className="h-8 text-xs rounded-xl border-slate-200 text-indigo-700 bg-indigo-50/40 hover:bg-indigo-50 gap-1.5"
                    >
                      <Award className="h-3.5 w-3.5" /> Report Card
                    </Button>

                    {exam.status !== 'Published' ? (
                      <Button
                        size="sm"
                        onClick={() => handlePublish(exam.id)}
                        className="h-8 text-xs rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                      >
                        <Send className="h-3 w-3" /> Publish
                      </Button>
                    ) : (
                      <span className="text-[11px] font-bold text-emerald-700 flex items-center justify-center gap-1 h-8">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Published
                      </span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <CreateExamModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSave={async (examData) => {
          try {
            await examService.createExam(examData);
            toast.success('Examination scheduled.');
            loadExams();
          } catch (e: any) {
            toast.error(e?.response?.data?.error?.message || e?.message || 'Failed to schedule exam.');
          }
        }}
      />

      <MarksEntryModal
        exam={activeMarksExam}
        isOpen={Boolean(activeMarksExam)}
        onClose={() => setActiveMarksExam(null)}
        onSaved={() => {
          loadExams();
        }}
      />

      <ReportCardModal
        exam={activeReportExam}
        isOpen={Boolean(activeReportExam)}
        onClose={() => setActiveReportExam(null)}
      />

      <AdmitCardModal
        exam={activeAdmitExam}
        isOpen={Boolean(activeAdmitExam)}
        onClose={() => setActiveAdmitExam(null)}
      />
    </div>
  );
}
