import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../../components/ui/card";
import { Badge } from "../../../../components/ui/badge";
import studentService from '@/api/services/studentService';

interface StudentAttendanceSummary {
  present: number;
  absent: number;
  late: number;
  percent: number;
}

interface StudentAttendanceTabProps {
  studentId?: string;
  initialSummary?: StudentAttendanceSummary | null;
}

export function StudentAttendanceTab({ studentId, initialSummary }: StudentAttendanceTabProps) {
  const [fetched, setFetched] = useState<{ studentId: string; data: StudentAttendanceSummary | null }>({
    studentId: '',
    data: null,
  });

  useEffect(() => {
    if (!studentId || initialSummary !== undefined) return;
    let cancelled = false;
    studentService
      .getStudentById(studentId)
      .then((res) => {
        if (!cancelled) {
          setFetched({ studentId, data: res?.attendanceSummary ?? null });
        }
      })
      .catch(() => {
        if (!cancelled) setFetched({ studentId, data: null });
      });
    return () => {
      cancelled = true;
    };
  }, [studentId, initialSummary]);

  const summary =
    initialSummary !== undefined
      ? initialSummary
      : fetched.studentId === studentId
      ? fetched.data
      : null;

  const total = summary ? summary.present + summary.absent + summary.late : 0;

  return (
    <Card className="border-0 shadow-xl hover-lift glass-card">
      <CardHeader>
        <CardTitle className="text-lg font-semibold bg-gradient-to-r from-emerald-600 to-cyan-600 bg-clip-text text-transparent">
          Recorded Attendance Summary
        </CardTitle>
        <CardDescription>Live daily roll-call records synced from Attendance</CardDescription>
      </CardHeader>
      <CardContent>
        {!summary || total === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">No daily attendance marked yet for this student.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-100 text-center">
              <div className="text-2xl font-bold text-emerald-700">{summary.present}</div>
              <div className="text-xs text-slate-600 mt-1">Present Days</div>
            </div>
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-100 text-center">
              <div className="text-2xl font-bold text-rose-700">{summary.absent}</div>
              <div className="text-xs text-slate-600 mt-1">Absent Days</div>
            </div>
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-100 text-center">
              <div className="text-2xl font-bold text-amber-700">{summary.late}</div>
              <div className="text-xs text-slate-600 mt-1">Late / Half-day</div>
            </div>
            <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-100 text-center">
              <Badge className="bg-indigo-100 text-indigo-800 border-indigo-200 text-base font-bold px-3 py-1">
                {summary.percent}%
              </Badge>
              <div className="text-xs text-slate-600 mt-1">Overall Rate</div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
