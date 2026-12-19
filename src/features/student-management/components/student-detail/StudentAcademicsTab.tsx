import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../../components/ui/card";
import { Badge } from "../../../../components/ui/badge";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import studentService from '@/api/services/studentService';

interface StudentRecentResult {
  examId: string;
  examName: string;
  percentage: number;
}

interface StudentAcademicsTabProps {
  studentId?: string;
  initialResults?: StudentRecentResult[];
}

export function StudentAcademicsTab({ studentId, initialResults }: StudentAcademicsTabProps) {
  const [fetched, setFetched] = useState<{ studentId: string; items: StudentRecentResult[] }>({
    studentId: '',
    items: [],
  });

  useEffect(() => {
    if (!studentId || initialResults !== undefined) return;
    let cancelled = false;
    studentService
      .getStudentById(studentId)
      .then((res) => {
        if (!cancelled) {
          setFetched({
            studentId,
            items: Array.isArray(res?.recentResults) ? res.recentResults : [],
          });
        }
      })
      .catch(() => {
        if (!cancelled) setFetched({ studentId, items: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [studentId, initialResults]);

  const recentResults =
    initialResults !== undefined
      ? initialResults
      : fetched.studentId === studentId
      ? fetched.items
      : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card className="border-0 shadow-xl hover-lift glass-card">
        <CardHeader>
          <CardTitle className="text-lg font-semibold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
            Exam Performance Trend
          </CardTitle>
          <CardDescription>Published examination percentages</CardDescription>
        </CardHeader>
        <CardContent>
          {recentResults.length === 0 ? (
            <p className="text-xs text-slate-500 py-16 text-center">No published exam marks recorded yet for this student.</p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={recentResults}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="examName" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} domain={[0, 100]} />
                <Tooltip formatter={(value) => [`${value}%`, 'Score']} />
                <Bar dataKey="percentage" fill="#6366f1" radius={6} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card className="border-0 shadow-xl hover-lift glass-card">
        <CardHeader>
          <CardTitle className="text-lg font-semibold bg-gradient-to-r from-emerald-600 to-cyan-600 bg-clip-text text-transparent">
            Exam Results Breakdown
          </CardTitle>
          <CardDescription>Verified results from Examination module</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {recentResults.length === 0 ? (
            <p className="text-xs text-slate-500 py-10 text-center">No exam assessments published yet.</p>
          ) : (
            recentResults.map((exam) => (
              <div key={exam.examId} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200">
                <h4 className="font-medium text-sm text-slate-900">{exam.examName}</h4>
                <Badge className="bg-indigo-100 text-indigo-800 border-indigo-200">{exam.percentage}%</Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
