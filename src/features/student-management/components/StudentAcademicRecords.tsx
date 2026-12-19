import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../../../components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { Input } from "../../../components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "../../../components/ui/avatar";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { Search, FileText, Download, Mail, Loader2 } from "lucide-react";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "../../../components/ui/pagination";
import { Student } from '../constant';
import { StudentReportCardModal } from './StudentReportCardModal';
import httpClient from '@/api/httpClient';
import documentTemplateService from '@/api/services/documentTemplateService';
import { toast } from '@/components/ui/Toast';

interface StudentAcademicRecordsProps {
  students: Student[];
}

interface StudentExamSummary {
  studentId?: string;
  admissionNo?: string;
  studentName?: string;
  totalMarks: number;
  maxMarks: number;
  percentage: number;
  grade: string;
  status: string;
}

export function StudentAcademicRecords({ students = [] }: StudentAcademicRecordsProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [selectedGrades, setSelectedGrades] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [examIndex, setExamIndex] = useState<{
    byId: Map<string, StudentExamSummary>;
    byAdm: Map<string, StudentExamSummary>;
    byName: Map<string, StudentExamSummary>;
  }>({
    byId: new Map(),
    byAdm: new Map(),
    byName: new Map(),
  });
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [emailingId, setEmailingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    httpClient
      .post<any>('/api/reports/exam_results/data', { pageSize: 500 })
      .then((res) => {
        if (cancelled) return;
        const rows = res.data?.data?.rows || res.data?.rows || [];
        const byId = new Map<string, StudentExamSummary>();
        const byAdm = new Map<string, StudentExamSummary>();
        const byName = new Map<string, StudentExamSummary>();
        for (const r of rows) {
          const pctNum = parseFloat(String(r.percentage || '0').replace('%', '')) || 0;
          const entry: StudentExamSummary = {
            studentId: r.studentId ? String(r.studentId) : undefined,
            admissionNo: r.admissionNo ? String(r.admissionNo) : undefined,
            studentName: r.studentName ? String(r.studentName) : undefined,
            totalMarks: Number(r.totalMarks || 0),
            maxMarks: Number(r.maxMarks || 0),
            percentage: pctNum,
            grade: r.grade || '—',
            status: r.status || 'EVALUATED',
          };
          if (entry.studentId && !byId.has(entry.studentId)) byId.set(entry.studentId, entry);
          if (entry.admissionNo) {
            const admKey = entry.admissionNo.trim().toLowerCase();
            if (admKey && !byAdm.has(admKey)) byAdm.set(admKey, entry);
          }
          if (entry.studentName) {
            const nameKey = entry.studentName.trim().toLowerCase();
            if (nameKey && !byName.has(nameKey)) byName.set(nameKey, entry);
          }
        }
        setExamIndex({ byId, byAdm, byName });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [students]);

  const safeStudents = Array.isArray(students) ? students : [];

  const filteredStudents = safeStudents.filter((student) => {
    if (!student) return false;
    const name = student.name || '';
    const id = student.id || '';
    const adm = (student as any).admissionNo || '';
    const query = (searchTerm || '').toLowerCase();
    return name.toLowerCase().includes(query) || id.toLowerCase().includes(query) || adm.toLowerCase().includes(query);
  });

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, filteredStudents.length);
  const paginatedStudents = filteredStudents.slice(startIndex, endIndex);

  const handleOpenModal = (student: Student, summary?: StudentExamSummary) => {
    setSelectedStudent(student);
    setSelectedGrades(
      summary
        ? { total: summary.percentage, gradeLetter: summary.grade }
        : { total: 0, gradeLetter: '—' },
    );
    setIsModalOpen(true);
  };

  const handleDirectDownload = async (student: Student) => {
    try {
      setDownloadingId(student.id);
      await documentTemplateService.downloadReportCardPdf(student.id);
      toast.success(`Report Card PDF downloaded for ${student.name}.`);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to download Report Card PDF.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDirectEmail = async (student: Student) => {
    try {
      setEmailingId(student.id);
      const res = await documentTemplateService.emailReportCardPdf(student.id);
      if (res.sent) {
        toast.success(`Report Card emailed to ${res.to}`);
      } else {
        toast.error(res.error || 'Email not sent. Configure SMTP under Settings → Messaging Channels.');
      }
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Could not email Report Card.');
    } finally {
      setEmailingId(null);
    }
  };

  return (
    <Card className="border-0 shadow-xl hover-lift glass-card">
      <CardHeader className="pb-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <CardTitle className="text-lg font-semibold bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent">
              Academic Records &amp; Report Cards
            </CardTitle>
            <CardDescription className="text-sm text-slate-500">
              Live exam scores, report cards, PDF downloads &amp; email delivery
            </CardDescription>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search student..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-10 h-10 w-full sm:w-[230px] border-2 border-slate-200 focus:border-blue-300"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-slate-100">
                <TableHead className="font-medium text-slate-600 pl-6">Student Info</TableHead>
                <TableHead className="font-medium text-slate-600">Marks</TableHead>
                <TableHead className="font-medium text-slate-600">Score</TableHead>
                <TableHead className="font-medium text-slate-600">Grade</TableHead>
                <TableHead className="font-medium text-slate-600 text-right pr-6">Report Card</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedStudents.map((student) => {
                const admKey = String((student as any).admissionNo || '').trim().toLowerCase();
                const nameKey = (student.name || '').trim().toLowerCase();
                const summary =
                  examIndex.byId.get(student.id) ||
                  (admKey ? examIndex.byAdm.get(admKey) : undefined) ||
                  examIndex.byName.get(nameKey);
                const gradeLetter = summary?.grade || '—';

                return (
                  <TableRow key={student.id} className="border-slate-100 hover:bg-slate-50/50 transition-colors">
                    <TableCell className="pl-6">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9 ring-1 ring-slate-200">
                          <AvatarImage src={student.avatar} />
                          <AvatarFallback className="gradient-blue text-white font-medium text-xs">
                            {(student.name || 'S').split(' ').filter(Boolean).map((n) => n[0]).join('')}
                          </AvatarFallback>
                        </Avatar>
                        <div className="space-y-0.5">
                          <div className="font-medium text-slate-900">{student.name}</div>
                          <div className="text-xs text-slate-500">{(student as any).admissionNo || student.id} • {student.grade}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs font-medium text-slate-700">
                        {summary ? `${summary.totalMarks} / ${summary.maxMarks}` : 'Not graded'}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="font-bold text-slate-900">
                        {summary ? `${summary.percentage}%` : '—'}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          gradeLetter.startsWith('A')
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : gradeLetter.startsWith('B')
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : gradeLetter === '—'
                            ? 'bg-slate-50 text-slate-500 border-slate-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }
                      >
                        {gradeLetter}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right pr-6">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 h-8 text-xs"
                          onClick={() => handleOpenModal(student, summary)}
                        >
                          <FileText className="h-3.5 w-3.5 mr-1" />
                          View
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={downloadingId === student.id}
                          className="h-8 w-8 p-0 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50"
                          onClick={() => handleDirectDownload(student)}
                          title="Download Report Card PDF"
                        >
                          {downloadingId === student.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={emailingId === student.id}
                          className="h-8 w-8 p-0 text-slate-500 hover:text-teal-700 hover:bg-teal-50"
                          onClick={() => handleDirectEmail(student)}
                          title="Send Report Card via Email"
                        >
                          {emailingId === student.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Mail className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {filteredStudents.length === 0 && (
            <div className="p-8 text-center text-slate-400 text-xs">No students found.</div>
          )}
        </div>

        {filteredStudents.length > 0 && (
          <div className="py-4 border-t border-slate-100 flex items-center justify-between px-6">
            <div className="text-xs text-slate-500">
              Showing {startIndex + 1} to {endIndex} of {filteredStudents.length} entries
            </div>
            <Pagination className="w-auto mx-0">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
                    className={safePage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  />
                </PaginationItem>
                {Array.from({ length: totalPages }).map((_, idx) => (
                  <PaginationItem key={idx}>
                    <PaginationLink
                      onClick={() => setCurrentPage(idx + 1)}
                      isActive={safePage === idx + 1}
                      className="cursor-pointer"
                    >
                      {idx + 1}
                    </PaginationLink>
                  </PaginationItem>
                ))}
                <PaginationItem>
                  <PaginationNext
                    onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
                    className={safePage === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        )}
      </CardContent>

      <StudentReportCardModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        student={selectedStudent || undefined}
        grades={selectedGrades}
      />
    </Card>
  );
}
