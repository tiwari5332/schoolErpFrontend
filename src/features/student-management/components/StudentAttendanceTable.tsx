import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../../../components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../../components/ui/select";
import { Input } from "../../../components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "../../../components/ui/avatar";
import { Badge } from "../../../components/ui/badge";
import { Search } from "lucide-react";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "../../../components/ui/pagination";
import { Student } from '../constant';
import httpClient from '@/api/httpClient';
import { toast } from '@/components/ui/Toast';

interface StudentAttendanceTableProps {
  students: Student[];
}

type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Leave';

function mapApiToUi(status?: string): AttendanceStatus {
  const up = String(status || '').toUpperCase();
  if (up === 'ABSENT') return 'Absent';
  if (up === 'LATE' || up === 'HALF_DAY') return 'Late';
  if (up === 'ON_LEAVE' || up === 'LEAVE') return 'Leave';
  return 'Present';
}

function mapUiToApi(status: AttendanceStatus): 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' {
  if (status === 'Absent') return 'ABSENT';
  if (status === 'Late') return 'LATE';
  if (status === 'Leave') return 'HALF_DAY';
  return 'PRESENT';
}

export function StudentAttendanceTable({ students = [] }: StudentAttendanceTableProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [attendanceRecords, setAttendanceRecords] = useState<Record<string, AttendanceStatus>>({});

  useEffect(() => {
    // Load real attendance marks per unique class/section pair
    const safeList = Array.isArray(students) ? students : [];
    const pairs = new Map<string, { classId: string; sectionId: string }>();
    for (const s of safeList) {
      const cid = (s as any).classId;
      const sid = (s as any).sectionId;
      if (cid && sid) pairs.set(`${cid}:${sid}`, { classId: cid, sectionId: sid });
    }
    if (pairs.size === 0) return;

    Promise.all(
      Array.from(pairs.values()).map((p) =>
        httpClient
          .get<any>('/api/attendance/students', {
            params: { classId: p.classId, sectionId: p.sectionId, date: selectedDate },
          })
          .catch(() => null),
      ),
    ).then((responses) => {
      const nextMap: Record<string, AttendanceStatus> = {};
      for (const res of responses) {
        const recs = res?.data?.data?.records || res?.data?.records || [];
        for (const r of recs) {
          if (r.studentId) {
            nextMap[`${r.studentId}-${selectedDate}`] = mapApiToUi(r.status);
          }
        }
      }
      setAttendanceRecords((prev) => ({ ...prev, ...nextMap }));
    });
  }, [students, selectedDate]);

  const safeStudents = Array.isArray(students) ? students : [];

  const filteredStudents = safeStudents.filter((student) => {
    if (!student) return false;
    const name = student.name || '';
    const id = student.id || '';
    const query = (searchTerm || '').toLowerCase();
    return name.toLowerCase().includes(query) || id.toLowerCase().includes(query);
  });

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / itemsPerPage));
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, filteredStudents.length);
  const paginatedStudents = filteredStudents.slice(startIndex, endIndex);

  const getStatusColor = (status: AttendanceStatus) => {
    switch (status) {
      case 'Present':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Absent':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'Late':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Leave':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  const handleStatusChange = async (student: Student, status: AttendanceStatus) => {
    const key = `${student.id}-${selectedDate}`;
    const prev = attendanceRecords[key];
    setAttendanceRecords((p) => ({ ...p, [key]: status }));
    const classId = (student as any).classId;
    const sectionId = (student as any).sectionId;
    if (classId && sectionId) {
      try {
        await httpClient.post('/api/attendance/students', {
          classId,
          sectionId,
          date: selectedDate,
          records: [{ studentId: student.id, status: mapUiToApi(status) }],
        });
        toast.success(`Marked ${student.name} as ${status}`);
      } catch (e: any) {
        if (prev) setAttendanceRecords((p) => ({ ...p, [key]: prev }));
        toast.error(e?.message || 'Failed to save attendance.');
      }
    }
  };

  return (
    <Card className="border-0 shadow-xl hover-lift glass-card">
      <CardHeader className="pb-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <CardTitle className="text-lg font-semibold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
              Student Attendance
            </CardTitle>
            <CardDescription className="text-sm text-slate-500">
              Live daily attendance records &amp; status updates
            </CardDescription>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search student..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="pl-10 h-10 w-full sm:w-[200px] border-2 border-slate-200 focus:border-indigo-300"
              />
            </div>
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="h-10 w-full sm:w-[150px] border-2 border-slate-200 focus:border-indigo-300"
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
                <TableHead className="font-medium text-slate-600">Class &amp; Section</TableHead>
                <TableHead className="font-medium text-slate-600 text-center">Overall %</TableHead>
                <TableHead className="font-medium text-slate-600 text-center">Date Status</TableHead>
                <TableHead className="font-medium text-slate-600 text-right pr-6">Update Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedStudents.map((student) => {
                const recordKey = `${student.id}-${selectedDate}`;
                const currentStatus = attendanceRecords[recordKey] || 'Present';
                const overallPct = Number((student as any).attendancePercent || 0);

                return (
                  <TableRow key={student.id} className="border-slate-100 hover:bg-slate-50/50 transition-colors">
                    <TableCell className="pl-6">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9 ring-1 ring-slate-200">
                          <AvatarImage src={student.avatar} />
                          <AvatarFallback className="gradient-indigo text-white font-medium text-xs">
                            {(student.name || 'S').split(' ').filter(Boolean).map((n) => n[0]).join('')}
                          </AvatarFallback>
                        </Avatar>
                        <div className="space-y-0.5">
                          <div className="font-medium text-slate-900">{student.name}</div>
                          <div className="text-xs text-slate-500">{(student as any).admissionNo || student.id}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <Badge className="bg-indigo-100 text-indigo-800 border-indigo-200">
                          {student.grade}
                        </Badge>
                        <div className="text-xs text-slate-600 ml-1">Section {student.class}</div>
                      </div>
                    </TableCell>
                    <TableCell className="text-center font-semibold text-xs text-slate-700">
                      {overallPct}%
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant="outline" className={`${getStatusColor(currentStatus)} px-3 py-1 font-medium`}>
                        {currentStatus}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right pr-6">
                      <Select
                        value={currentStatus}
                        onValueChange={(val: AttendanceStatus) => handleStatusChange(student, val)}
                      >
                        <SelectTrigger className="w-[130px] h-9 inline-flex border-slate-200">
                          <SelectValue placeholder="Mark Status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Present">Present</SelectItem>
                          <SelectItem value="Absent">Absent</SelectItem>
                          <SelectItem value="Late">Late</SelectItem>
                          <SelectItem value="Leave">Leave</SelectItem>
                        </SelectContent>
                      </Select>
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
                    onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                    className={currentPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  />
                </PaginationItem>
                {Array.from({ length: totalPages }).map((_, idx) => (
                  <PaginationItem key={idx}>
                    <PaginationLink
                      onClick={() => setCurrentPage(idx + 1)}
                      isActive={currentPage === idx + 1}
                      className="cursor-pointer"
                    >
                      {idx + 1}
                    </PaginationLink>
                  </PaginationItem>
                ))}
                <PaginationItem>
                  <PaginationNext
                    onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                    className={currentPage === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
