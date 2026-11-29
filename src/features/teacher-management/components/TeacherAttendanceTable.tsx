import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Search } from "lucide-react";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Teacher } from '../constants';
import { Badge } from '@/components/ui/badge';
import httpClient from '@/api/httpClient';
import { toast } from '@/components/ui/Toast';

interface TeacherAttendanceTableProps {
  teachers: Teacher[];
}

type AttendanceStatus = 'Present' | 'Absent' | 'Half Day' | 'Leave';

function mapApiToUi(status?: string): AttendanceStatus {
  const up = String(status || '').toUpperCase();
  if (up === 'ABSENT') return 'Absent';
  if (up === 'HALF_DAY') return 'Half Day';
  if (up === 'ON_LEAVE' || up === 'LEAVE') return 'Leave';
  return 'Present';
}

function mapUiToApi(status: AttendanceStatus): 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'ON_LEAVE' {
  if (status === 'Absent') return 'ABSENT';
  if (status === 'Half Day') return 'HALF_DAY';
  if (status === 'Leave') return 'ON_LEAVE';
  return 'PRESENT';
}

export function TeacherAttendanceTable({ teachers }: TeacherAttendanceTableProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [attendanceRecords, setAttendanceRecords] = useState<Record<string, AttendanceStatus>>({});

  useEffect(() => {
    httpClient
      .get<any>('/api/attendance/staff', { params: { date: selectedDate } })
      .then((res) => {
        const recs = res.data?.data?.records || res.data?.records || [];
        const next: Record<string, AttendanceStatus> = {};
        for (const r of recs) {
          if (r.staffId) {
            next[`${r.staffId}-${selectedDate}`] = mapApiToUi(r.status);
          }
        }
        setAttendanceRecords((prev) => ({ ...prev, ...next }));
      })
      .catch(() => {});
  }, [selectedDate]);

  const filteredTeachers = (teachers || []).filter((teacher) => {
    if (!teacher) return false;
    const name = String(teacher.name || '');
    const id = String(teacher.id || '');
    return (
      name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      id.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  const totalPages = Math.max(1, Math.ceil(filteredTeachers.length / itemsPerPage));
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, filteredTeachers.length);
  const paginatedTeachers = filteredTeachers.slice(startIndex, endIndex);

  const getStatusColor = (status: AttendanceStatus) => {
    switch (status) {
      case 'Present':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Absent':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'Half Day':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Leave':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  const handleStatusChange = async (teacher: Teacher, status: AttendanceStatus) => {
    const key = `${teacher.id}-${selectedDate}`;
    const prev = attendanceRecords[key];
    setAttendanceRecords((p) => ({ ...p, [key]: status }));
    try {
      await httpClient.post('/api/attendance/staff', {
        date: selectedDate,
        records: [{ staffId: teacher.id, status: mapUiToApi(status) }],
      });
      import('@/api/crossModuleSync').then(({ syncAfterMutation }) => syncAfterMutation('ATTENDANCE'));
      toast.success(`Marked ${teacher.name} as ${status}`);
    } catch (e: any) {
      if (prev) setAttendanceRecords((p) => ({ ...p, [key]: prev }));
      toast.error(e?.message || 'Failed to save staff attendance.');
    }
  };

  return (
    <Card className="border-0 shadow-xl hover-lift glass-card">
      <CardHeader className="pb-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <CardTitle className="text-lg font-semibold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
              Employee Attendance
            </CardTitle>
            <CardDescription className="text-sm text-slate-500">
              Live daily attendance tracking synced to Staff Attendance Registry
            </CardDescription>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search employee..."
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
                <TableHead className="font-medium text-slate-600 pl-6">Employee Info</TableHead>
                <TableHead className="font-medium text-slate-600">Department</TableHead>
                <TableHead className="font-medium text-slate-600 text-center">Status Badge</TableHead>
                <TableHead className="font-medium text-slate-600 text-right pr-6">Update Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedTeachers.map((teacher) => {
                const recordKey = `${teacher.id}-${selectedDate}`;
                const currentStatus = attendanceRecords[recordKey] || 'Present';

                return (
                  <TableRow key={teacher.id} className="border-slate-100 hover:bg-slate-50/50 transition-colors">
                    <TableCell className="pl-6">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9 ring-1 ring-slate-200">
                          <AvatarImage src={teacher.avatar} />
                          <AvatarFallback className="gradient-indigo text-white font-medium text-xs">
                            {(teacher.name || 'Staff')
                              .split(' ')
                              .filter(Boolean)
                              .map((n) => n[0])
                              .join('') || 'S'}
                          </AvatarFallback>
                        </Avatar>
                        <div className="space-y-0.5">
                          <div className="font-medium text-slate-900">{teacher.name}</div>
                          <div className="text-xs text-slate-500">{teacher.id}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200">
                        {teacher.department}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant="outline" className={`${getStatusColor(currentStatus)} px-3 py-1 font-medium`}>
                        {currentStatus}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right pr-6">
                      <Select
                        value={currentStatus}
                        onValueChange={(val: AttendanceStatus) => handleStatusChange(teacher, val)}
                      >
                        <SelectTrigger className="w-[130px] h-9 inline-flex border-slate-200">
                          <SelectValue placeholder="Mark Status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Present">Present</SelectItem>
                          <SelectItem value="Absent">Absent</SelectItem>
                          <SelectItem value="Half Day">Half Day</SelectItem>
                          <SelectItem value="Leave">Leave</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {filteredTeachers.length === 0 && (
            <div className="p-8 text-center text-slate-400 text-xs">No employees found.</div>
          )}
        </div>

        {filteredTeachers.length > 0 && (
          <div className="py-4 border-t border-slate-100 flex items-center justify-between px-6">
            <div className="text-xs text-slate-500">
              Showing {startIndex + 1} to {endIndex} of {filteredTeachers.length} entries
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
