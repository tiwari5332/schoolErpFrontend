import React, { useMemo, useState } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "../../../components/ui/avatar";
import { Card, CardContent } from "../../../components/ui/card";
import { Checkbox } from "../../../components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../../components/ui/select";
import { Eye, Edit, Trash2, ArrowUpDown, Inbox, ShieldCheck, Download, X, ListOrdered } from "lucide-react";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious
} from "../../../components/ui/pagination";
import { Student } from '../constant';
import { STUDENT_FIELD_KEYS, getStudentValue } from '../constant/studentKeys';
import { usePermission } from '@/shared/hooks/usePermission';

interface StudentTableProps {
  students: Student[];
  onViewStudent: (student: Student) => void;
  onEditStudent: (student: Student) => void;
  onDeleteStudent: (student: Student) => void;
  onBatchIdCards?: (studentIds: string[]) => Promise<void> | void;
  onBulkStatusChange?: (studentIds: string[], status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'ALUMNI') => Promise<void> | void;
  onExportSelected?: (students: Student[]) => void;
  onOpenAutoRoll?: () => void;
}

export function StudentTable({
  students = [],
  onViewStudent,
  onEditStudent,
  onDeleteStudent,
  onBatchIdCards,
  onBulkStatusChange,
  onExportSelected,
  onOpenAutoRoll,
}: StudentTableProps) {
  const { can } = usePermission();
  const canUpdateStudent = can('students.update');
  const canDeleteStudent = can('students.delete');
  const safeStudents = useMemo(() => (Array.isArray(students) ? students : []), [students]);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<'name' | 'studentId'>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const itemsPerPage = 10;

  const sortedStudents = useMemo(() => {
    const copy = [...safeStudents];
    copy.sort((a, b) => {
      const av = String(sortBy === 'studentId' ? (a.admissionNo || a.id || '') : (a.name || '')).toLowerCase();
      const bv = String(sortBy === 'studentId' ? (b.admissionNo || b.id || '') : (b.name || '')).toLowerCase();
      const cmp = av.localeCompare(bv, undefined, { numeric: true });
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [safeStudents, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedStudents.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, sortedStudents.length);
  const paginatedStudents = sortedStudents.slice(startIndex, endIndex);

  const toggleSort = (col: 'name' | 'studentId') => {
    setCurrentPage(1);
    if (sortBy === col) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const validIdSet = useMemo(() => new Set(sortedStudents.map((s) => s.id)), [sortedStudents]);
  const activeSelectedIds = useMemo(
    () => selectedIds.filter((id) => validIdSet.has(id)),
    [selectedIds, validIdSet],
  );

  const toggleSelectAll = () => {
    if (paginatedStudents.length > 0 && paginatedStudents.every((s) => activeSelectedIds.includes(s.id))) {
      setSelectedIds([]);
    } else {
      setSelectedIds(paginatedStudents.map(s => getStudentValue(s, STUDENT_FIELD_KEYS.ID)));
    }
  };

  const toggleSelectRow = (id: string) => {
    if (activeSelectedIds.includes(id)) {
      setSelectedIds(activeSelectedIds.filter(i => i !== id));
    } else {
      setSelectedIds([...activeSelectedIds, id]);
    }
  };

  const selectedStudentObjs = sortedStudents.filter((s) => activeSelectedIds.includes(s.id));

  return (
    <Card className="border border-indigo-100/70 shadow-md bg-white rounded-2xl overflow-hidden">
      {/* Contextual Bulk Action Bar + Utility Toolbar */}
      <div className="px-4 py-2.5 bg-slate-50/70 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
        {activeSelectedIds.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-indigo-600 text-white text-xs px-2.5 py-1">
              {activeSelectedIds.length} Selected
            </Badge>
            {onBatchIdCards && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onBatchIdCards(activeSelectedIds)}
                className="h-8 text-xs gap-1.5 rounded-xl border-indigo-200 text-indigo-700 hover:bg-indigo-50"
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Print Batch ID Cards
              </Button>
            )}
            {onBulkStatusChange && canUpdateStudent && (
              <Select onValueChange={(v) => { void onBulkStatusChange(activeSelectedIds, v as any); setSelectedIds([]); }}>
                <SelectTrigger className="h-8 w-[150px] text-xs rounded-xl border-slate-200 bg-white">
                  <SelectValue placeholder="Bulk Set Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Mark Active</SelectItem>
                  <SelectItem value="INACTIVE">Mark Inactive</SelectItem>
                  <SelectItem value="SUSPENDED">Mark Suspended</SelectItem>
                  <SelectItem value="ALUMNI">Mark Alumni</SelectItem>
                </SelectContent>
              </Select>
            )}
            {onExportSelected && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onExportSelected(selectedStudentObjs)}
                className="h-8 text-xs gap-1.5 rounded-xl border-slate-200"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelectedIds([])}
              className="h-8 w-8 p-0 text-slate-400 hover:text-slate-700"
              title="Clear selection"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        ) : (
          <span className="text-xs text-slate-500">Showing {sortedStudents.length} student(s)</span>
        )}

        <div className="flex items-center gap-2 ml-auto">
          {onOpenAutoRoll && canUpdateStudent && (
            <Button
              size="sm"
              variant="outline"
              onClick={onOpenAutoRoll}
              className="h-8 text-xs gap-1.5 rounded-xl border-indigo-200 text-indigo-700 hover:bg-indigo-50"
            >
              <ListOrdered className="h-3.5 w-3.5" /> Auto Roll Numbers
            </Button>
          )}
          {onExportSelected && sortedStudents.length > 0 && activeSelectedIds.length === 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onExportSelected(sortedStudents)}
              className="h-8 text-xs gap-1.5 rounded-xl border-slate-200 text-slate-700"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" /> Export Roster
            </Button>
          )}
        </div>
      </div>

      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50/80">
              <TableRow className="border-b border-slate-200/80">
                <TableHead className="w-12 pl-4">
                  <Checkbox
                    checked={paginatedStudents.length > 0 && paginatedStudents.every((s) => activeSelectedIds.includes(s.id))}
                    onCheckedChange={toggleSelectAll}
                    aria-label="Select all"
                  />
                </TableHead>
                <TableHead className="font-semibold text-xs text-slate-700">
                  <button
                    type="button"
                    onClick={() => toggleSort('name')}
                    className="flex items-center gap-1.5 cursor-pointer hover:text-indigo-600 transition-colors"
                  >
                    Student Name
                    <ArrowUpDown className="h-3 w-3 text-slate-400" />
                  </button>
                </TableHead>
                <TableHead className="font-semibold text-xs text-slate-700">Class</TableHead>
                <TableHead className="font-semibold text-xs text-slate-700">Section</TableHead>
                <TableHead className="font-semibold text-xs text-slate-700">Status</TableHead>
                <TableHead className="font-semibold text-xs text-slate-700">
                  <button
                    type="button"
                    onClick={() => toggleSort('studentId')}
                    className="flex items-center gap-1.5 cursor-pointer hover:text-indigo-600 transition-colors"
                  >
                    Student ID
                    <ArrowUpDown className="h-3 w-3 text-slate-400" />
                  </button>
                </TableHead>
                <TableHead className="font-semibold text-xs text-slate-700">Guardian</TableHead>
                <TableHead className="font-semibold text-xs text-slate-700 text-right pr-6">Actions</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {paginatedStudents.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-64 text-center">
                    <div className="flex flex-col items-center justify-center space-y-2 py-8">
                      <div className="h-12 w-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-400">
                        <Inbox className="h-6 w-6" />
                      </div>
                      <p className="text-xs font-medium text-slate-500">No students match your filters</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                paginatedStudents.map((student, idx) => {
                  const id = getStudentValue(student, STUDENT_FIELD_KEYS.ID, `stu-${idx}`);
                  const admNo = student.admissionNo || id;
                  const name = getStudentValue(student, STUDENT_FIELD_KEYS.NAME, 'Unknown Student');
                  const avatar = getStudentValue(student, STUDENT_FIELD_KEYS.AVATAR, '');
                  const grade = getStudentValue(student, STUDENT_FIELD_KEYS.GRADE, 'Unassigned');
                  const sectionDisplay = student.section || student.class || 'A';
                  const statusLabel = student.status || 'Active';
                  const fatherName = getStudentValue(student, STUDENT_FIELD_KEYS.FATHER_NAME, '');
                  const guardian = getStudentValue(student, STUDENT_FIELD_KEYS.GUARDIAN, '');

                  const initials = name.split(' ').filter(Boolean).map((n: string) => n[0]).join('').toUpperCase() || 'S';
                  const fatherDisplay = fatherName || guardian || '—';

                  const statusClass =
                    statusLabel === 'Active'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : statusLabel === 'Suspended'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-slate-100 text-slate-700 border-slate-200';

                  return (
                    <TableRow key={id} className="border-b border-slate-100 hover:bg-slate-50/70 transition-colors">
                      <TableCell className="pl-4">
                        <Checkbox
                          checked={selectedIds.includes(id)}
                          onCheckedChange={() => toggleSelectRow(id)}
                          aria-label={`Select ${name}`}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8 ring-1 ring-slate-200">
                            <AvatarImage src={avatar} />
                            <AvatarFallback className="gradient-indigo text-white font-medium text-xs">
                              {initials}
                            </AvatarFallback>
                          </Avatar>
                          <div className="space-y-0.5">
                            <div className="font-semibold text-xs text-slate-900">{name}</div>
                            <div className="text-[11px] text-slate-400">{admNo}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-slate-700 font-medium">{grade}</span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[11px] bg-slate-50 text-slate-700 border-slate-200 px-2 py-0.5">
                          {sectionDisplay}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`text-[11px] px-2 py-0.5 ${statusClass}`}>
                          {statusLabel}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs font-mono font-medium text-indigo-700 bg-indigo-50/70 px-2 py-0.5 rounded-lg border border-indigo-100">
                          {admNo}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-slate-700">{fatherDisplay}</span>
                      </TableCell>
                      <TableCell className="text-right pr-6">
                        <div className="flex justify-end items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            title="View 360° Profile"
                            className="h-7 w-7 p-0 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                            onClick={() => onViewStudent(student)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          {canUpdateStudent && (
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Edit Student"
                              className="h-7 w-7 p-0 text-slate-500 hover:text-cyan-600 hover:bg-cyan-50 rounded-lg transition-colors"
                              onClick={() => onEditStudent(student)}
                            >
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {canDeleteStudent && (
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Delete / Archive"
                              className="h-7 w-7 p-0 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                              onClick={() => onDeleteStudent(student)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {sortedStudents.length > 0 && (
          <div className="py-3 border-t border-slate-100 flex items-center justify-between px-6 bg-slate-50/40">
            <div className="text-xs text-slate-500">
              Showing {startIndex + 1} to {endIndex} of {sortedStudents.length} entries
            </div>
            <Pagination className="w-auto mx-0">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
                    className={safePage === 1 ? "pointer-events-none opacity-50 text-xs" : "cursor-pointer text-xs"}
                  />
                </PaginationItem>
                {Array.from({ length: totalPages }).map((_, idx) => (
                  <PaginationItem key={idx}>
                    <PaginationLink
                      onClick={() => setCurrentPage(idx + 1)}
                      isActive={safePage === idx + 1}
                      className="cursor-pointer text-xs h-8 w-8"
                    >
                      {idx + 1}
                    </PaginationLink>
                  </PaginationItem>
                ))}
                <PaginationItem>
                  <PaginationNext
                    onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
                    className={safePage === totalPages ? "pointer-events-none opacity-50 text-xs" : "cursor-pointer text-xs"}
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
