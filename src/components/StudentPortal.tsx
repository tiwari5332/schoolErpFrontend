import React, { useState, useEffect } from 'react';
import { Card } from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import {
  Home,
  Calendar,
  Award,
  Bell,
  LogOut,
  Clock,
  ClipboardCheck,
  Loader2,
} from "lucide-react";
import { EduTrioLogo } from "./EduTrioLogo";
import { LogoutConfirmDialog } from "./LogoutConfirmDialog";
import httpClient, { isCancelledError } from '@/api/httpClient';
import authService from '@/api/services/authService';
import useAppStore from '@/store';

export function StudentPortal() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'schedule' | 'exams' | 'notices'>('dashboard');
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);

  const [students, setStudents] = useState<any[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [overview, setOverview] = useState<any>(null);
  const [results, setResults] = useState<any[]>([]);
  const [timetable, setTimetable] = useState<any[]>([]);
  const [notices, setNotices] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      httpClient.get<any>('/api/portal/children', { signal: controller.signal }),
      httpClient.get<any>('/api/portal/notices', { signal: controller.signal }).catch(() => null),
    ])
      .then(([stuRes, noticeRes]) => {
        if (controller.signal.aborted) return;
        const list = stuRes.data?.data?.items || stuRes.data?.items || [];
        setStudents(list);
        if (list.length > 0) setSelectedStudentId(list[0].id);
        setNotices(noticeRes?.data?.data?.items || noticeRes?.data?.items || []);
      })
      .catch((err) => {
        if (!isCancelledError(err) && !controller.signal.aborted) {
          setStudents([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selectedStudentId) return;
    const controller = new AbortController();
    const stu = students.find((s) => s.id === selectedStudentId);
    Promise.all([
      httpClient.get<any>(`/api/portal/children/${selectedStudentId}/overview`, { signal: controller.signal }).catch(() => null),
      httpClient.get<any>(`/api/portal/children/${selectedStudentId}/results`, { signal: controller.signal }).catch(() => null),
      stu?.classId && stu?.sectionId
        ? httpClient.get<any>('/api/timetable/class', { params: { classId: stu.classId, sectionId: stu.sectionId }, signal: controller.signal }).catch(() => null)
        : Promise.resolve(null),
    ]).then(([ovRes, resRes, ttRes]) => {
      if (controller.signal.aborted) return;
      setOverview(ovRes?.data?.data || ovRes?.data || null);
      setResults(resRes?.data?.data?.items || resRes?.data?.items || []);
      setTimetable(ttRes?.data?.data?.entries || ttRes?.data?.entries || []);
    });
    return () => controller.abort();
  }, [selectedStudentId, students]);

  const handleLogout = () => {
    authService.logout().catch(() => {}).finally(() => {
      useAppStore.getState().clearSession();
      window.location.href = '/login';
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <EduTrioLogo />
          <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 text-xs">Student Portal</Badge>
        </div>

        <div className="flex items-center gap-3">
          {students.length > 0 && (
            <Select value={selectedStudentId} onValueChange={setSelectedStudentId}>
              <SelectTrigger className="w-[220px] h-9 text-xs rounded-xl">
                <SelectValue placeholder="Select Profile" />
              </SelectTrigger>
              <SelectContent>
                {students.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.name} ({s.className})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button variant="outline" size="sm" onClick={() => setShowLogoutDialog(true)} className="text-xs gap-1.5">
            <LogOut className="h-3.5 w-3.5" /> Logout
          </Button>
        </div>
      </header>

      <div className="max-w-6xl w-full mx-auto p-6 space-y-6 flex-1">
        <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm">
          {[
            { id: 'dashboard', label: 'Dashboard', icon: Home },
            { id: 'schedule', label: 'My Timetable', icon: Calendar },
            { id: 'exams', label: 'Exam Results', icon: Award },
            { id: 'notices', label: 'Circulars', icon: Bell },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === tab.id ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {tab.label}
              </button>
            );
          })}
        </div>

        {isLoading ? (
          <div className="p-16 text-center text-xs text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin inline mr-2" /> Loading student portal...
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && overview && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="p-5 bg-white">
                  <ClipboardCheck className="h-5 w-5 text-emerald-600 mb-2" />
                  <div className="text-xs text-slate-500">My Attendance</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">{overview.attendance?.monthPercent ?? 0}%</div>
                </Card>
                <Card className="p-5 bg-white">
                  <Award className="h-5 w-5 text-indigo-600 mb-2" />
                  <div className="text-xs text-slate-500">Latest Exam Performance</div>
                  <div className="text-2xl font-bold text-indigo-600 mt-1">{overview.latestResult?.percentage ?? 0}%</div>
                  <div className="text-xs text-slate-500">{overview.latestResult?.examName}</div>
                </Card>
                <Card className="p-5 bg-white">
                  <Clock className="h-5 w-5 text-amber-600 mb-2" />
                  <div className="text-xs text-slate-500">Today&apos;s Classes</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">{(overview.timetableToday || []).length} Periods</div>
                </Card>
              </div>
            )}

            {activeTab === 'schedule' && (
              <Card className="p-6 bg-white space-y-3">
                <h3 className="text-base font-bold text-slate-900">Weekly Class Timetable</h3>
                {timetable.length === 0 ? (
                  <p className="text-xs text-slate-400">No timetable periods scheduled for your class yet.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {timetable.map((entry: any) => (
                      <div key={entry.id} className="p-3 rounded-xl border border-slate-200 text-xs">
                        <div className="font-bold text-slate-900">{entry.subjectName}</div>
                        <div className="text-slate-500 mt-0.5">Day {entry.dayOfWeek} • Period {entry.periodId}</div>
                        <div className="text-indigo-600 mt-0.5">{entry.teacherName} {entry.room ? `(${entry.room})` : ''}</div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}

            {activeTab === 'exams' && (
              <Card className="p-6 bg-white space-y-4">
                <h3 className="text-base font-bold text-slate-900">Published Exam Scores</h3>
                {results.length === 0 ? (
                  <p className="text-xs text-slate-400">No published results yet.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {results.map((r: any) => (
                      <div key={r.examId} className="p-4 rounded-xl border border-slate-200 flex justify-between items-center">
                        <div>
                          <div className="font-bold text-sm text-slate-900">{r.examName}</div>
                          <div className="text-xs text-slate-500">{r.publishedAt ? new Date(r.publishedAt).toLocaleDateString() : ''}</div>
                        </div>
                        <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 text-xs">{r.percentage}% ({r.grade})</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}

            {activeTab === 'notices' && (
              <Card className="p-6 bg-white space-y-3">
                <h3 className="text-base font-bold text-slate-900">School Announcements</h3>
                {notices.length === 0 ? (
                  <p className="text-xs text-slate-400">No announcements posted yet.</p>
                ) : (
                  notices.map((n: any) => (
                    <div key={n.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                      <div className="font-bold text-sm text-slate-900">{n.title}</div>
                      <p className="text-xs text-slate-600 mt-1">{n.body || n.message || ''}</p>
                    </div>
                  ))
                )}
              </Card>
            )}
          </>
        )}
      </div>

      <LogoutConfirmDialog open={showLogoutDialog} onOpenChange={setShowLogoutDialog} onConfirm={handleLogout} />
    </div>
  );
}
