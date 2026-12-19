import React, { useEffect, useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../../components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../../../components/ui/card";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { Calendar, BookOpen, Star, Sparkles, FileText, HeartPulse, IndianRupee, Check, X, History } from "lucide-react";
import { Student } from '../constant';
import studentService from '@/api/services/studentService';
import { StudentDetailHeader } from './student-detail/StudentDetailHeader';
import { StudentPerformanceOverview } from './student-detail/StudentPerformanceOverview';
import { StudentAttendanceTab } from './student-detail/StudentAttendanceTab';
import { StudentAcademicsTab } from './student-detail/StudentAcademicsTab';
import { StudentBehaviorTab } from './student-detail/StudentBehaviorTab';
import { StudentActivitiesTab } from './student-detail/StudentActivitiesTab';
import { StudentDocumentsTab } from './student-detail/StudentDocumentsTab';
import { StudentFeeStructureTab } from './student-detail/StudentFeeStructureTab';
import { usePermission } from '@/shared/hooks/usePermission';
import { toast } from '@/components/ui/Toast';

interface StudentDetailViewProps {
  student: Student;
  onClose: () => void;
}

export function StudentDetailView({ student, onClose }: StudentDetailViewProps) {
  const { can } = usePermission();
  const canApproveLeave = can('leave.approve');
  const [detailPayload, setDetailPayload] = useState<any>(null);
  const [detailStats, setDetailStats] = useState<{
    attendancePct: number;
    overallGrade: number;
    testsCompleted: number;
    avgPerformance: number;
  }>({
    attendancePct: Number((student as any).attendancePercent || 0),
    overallGrade: 0,
    testsCompleted: 0,
    avgPerformance: 0,
  });

  const refreshDetail = React.useCallback((isCancelled?: () => boolean) => {
    studentService
      .getStudentById(student.id)
      .then((res) => {
        if (!res || isCancelled?.()) return;
        setDetailPayload(res);
        const att = Number(
          res.attendanceSummary?.percent ??
            res.student?.attendancePercent ??
            (student as any).attendancePercent ??
            0,
        );
        const results = Array.isArray(res.recentResults) ? res.recentResults : [];
        const completed = results.length;
        const avgPct =
          completed > 0
            ? Math.round(
                (results.reduce((sum: number, r: any) => sum + (Number(r.percentage) || 0), 0) / completed) * 10,
              ) / 10
            : 0;
        setDetailStats({
          attendancePct: att,
          overallGrade: avgPct,
          testsCompleted: completed,
          avgPerformance: Math.round((avgPct / 10) * 10) / 10,
        });
      })
      .catch(() => {});
  }, [student]);

  useEffect(() => {
    let cancelled = false;
    refreshDetail(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [refreshDetail]);

  const handleLeaveDecision = async (leaveId: string, decision: 'APPROVED' | 'REJECTED') => {
    try {
      await studentService.decideLeave(student.id, leaveId, { status: decision });
      toast.success(`Leave ${decision.toLowerCase()}.`);
      refreshDetail();
    } catch {
      toast.error('Failed to update leave request.');
    }
  };

  const fullStudent = detailPayload?.student || student;
  const medical = fullStudent?.medical || fullStudent?.extendedProfile?.medical || {};
  const enrollments = Array.isArray(detailPayload?.enrollmentHistory) ? detailPayload.enrollmentHistory : [];
  const siblings = Array.isArray(detailPayload?.siblings) ? detailPayload.siblings : [];
  const feeLines = Array.isArray(detailPayload?.feeLines) ? detailPayload.feeLines : [];
  const recentPayments = Array.isArray(detailPayload?.recentPayments) ? detailPayload.recentPayments : [];
  const leaveRequests = Array.isArray(detailPayload?.leaveRequests) ? detailPayload.leaveRequests : [];

  return (
    <div className="space-y-6">
      <StudentDetailHeader student={fullStudent} onClose={onClose} onStatusUpdated={() => refreshDetail()} />

      <StudentPerformanceOverview
        overallAttendance={detailStats.attendancePct}
        overallGrade={detailStats.overallGrade}
        testsCompleted={detailStats.testsCompleted}
        avgPerformance={detailStats.avgPerformance}
      />

      <Tabs defaultValue="attendance" className="w-full">
        <TabsList className="grid w-full grid-cols-4 md:grid-cols-7 mb-6 h-auto gap-1">
          <TabsTrigger value="attendance" className="gap-1.5 text-xs">
            <Calendar className="h-3.5 w-3.5" />
            Attendance
          </TabsTrigger>
          <TabsTrigger value="academics" className="gap-1.5 text-xs">
            <BookOpen className="h-3.5 w-3.5" />
            Test Results
          </TabsTrigger>
          <TabsTrigger value="fees" className="gap-1.5 text-xs">
            <IndianRupee className="h-3.5 w-3.5" />
            Fees
          </TabsTrigger>
          <TabsTrigger value="profile" className="gap-1.5 text-xs">
            <HeartPulse className="h-3.5 w-3.5" />
            Health &amp; Family
          </TabsTrigger>
          <TabsTrigger value="behavior" className="gap-1.5 text-xs">
            <Star className="h-3.5 w-3.5" />
            Behavior
          </TabsTrigger>
          <TabsTrigger value="activities" className="gap-1.5 text-xs">
            <Sparkles className="h-3.5 w-3.5" />
            Timeline
          </TabsTrigger>
          <TabsTrigger value="documents" className="gap-1.5 text-xs">
            <FileText className="h-3.5 w-3.5" />
            Documents
          </TabsTrigger>
        </TabsList>

        <TabsContent value="attendance" className="space-y-6">
          <StudentAttendanceTab studentId={student.id} initialSummary={detailPayload ? detailPayload.attendanceSummary ?? null : undefined} />

          {/* Student Leave Requests Panel */}
          <Card className="border-0 shadow-xl glass-card">
            <CardHeader>
              <CardTitle className="text-base font-semibold text-slate-800">Student Leave Requests</CardTitle>
              <CardDescription>Review and approve parent/student leave applications</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {leaveRequests.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No leave applications submitted.</p>
              ) : (
                leaveRequests.map((lv: any) => (
                  <div key={lv.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
                    <div>
                      <p className="text-sm font-medium text-slate-800">{lv.fromDate} → {lv.toDate}</p>
                      <p className="text-xs text-slate-500">{lv.reason}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">{lv.status}</Badge>
                      {canApproveLeave && lv.status === 'PENDING' && (
                        <>
                          <Button size="sm" onClick={() => handleLeaveDecision(lv.id, 'APPROVED')} className="h-7 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1">
                            <Check className="h-3 w-3" /> Approve
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => handleLeaveDecision(lv.id, 'REJECTED')} className="h-7 px-2.5 text-xs text-rose-600 border-rose-200 hover:bg-rose-50 gap-1">
                            <X className="h-3 w-3" /> Reject
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="academics" className="space-y-6">
          <StudentAcademicsTab
            studentId={student.id}
            initialResults={Array.isArray(detailPayload?.recentResults) ? detailPayload.recentResults : undefined}
          />
        </TabsContent>

        <TabsContent value="fees" className="space-y-6">
          <StudentFeeStructureTab
            student={fullStudent}
            feeLines={feeLines}
            recentPayments={recentPayments}
            feeSummary={detailPayload?.feeSummary}
            onRefresh={refreshDetail}
          />
        </TabsContent>

        <TabsContent value="profile" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border-0 shadow-xl glass-card">
              <CardHeader>
                <CardTitle className="text-base font-semibold text-slate-800 flex items-center gap-2">
                  <HeartPulse className="h-4 w-4 text-rose-500" /> Medical, Personal &amp; Family Details
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50"><span className="text-slate-500 block">Blood Group</span><strong className="text-slate-800">{fullStudent.bloodGroup || '—'}</strong></div>
                <div className="p-3 rounded-xl bg-slate-50"><span className="text-slate-500 block">Aadhaar / ID</span><strong className="text-slate-800">{fullStudent.aadharNumber || '—'}</strong></div>
                <div className="p-3 rounded-xl bg-slate-50"><span className="text-slate-500 block">Allergies</span><strong className="text-slate-800">{medical.allergies || 'None recorded'}</strong></div>
                <div className="p-3 rounded-xl bg-slate-50"><span className="text-slate-500 block">Medical Conditions</span><strong className="text-slate-800">{medical.chronicConditions || 'None'}</strong></div>
                <div className="p-3 rounded-xl bg-slate-50"><span className="text-slate-500 block">Father</span><strong className="text-slate-800">{fullStudent.fatherName || '—'}</strong></div>
                <div className="p-3 rounded-xl bg-slate-50"><span className="text-slate-500 block">Mother</span><strong className="text-slate-800">{fullStudent.motherName || '—'}</strong></div>
                <div className="p-3 rounded-xl bg-slate-50 col-span-2"><span className="text-slate-500 block">Emergency Contact</span><strong className="text-slate-800">{medical.emergencyContactPhone || fullStudent.guardianPhone || '—'}</strong></div>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-xl glass-card">
              <CardHeader>
                <CardTitle className="text-base font-semibold text-slate-800 flex items-center gap-2">
                  <History className="h-4 w-4 text-indigo-600" /> Session Enrollment History &amp; Siblings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-600 uppercase">Academic Progression</p>
                  {enrollments.length === 0 ? (
                    <p className="text-xs text-slate-500">Current: {fullStudent.className} - Sec {fullStudent.sectionName} (Student ID: {fullStudent.admissionNo || fullStudent.id})</p>
                  ) : (
                    enrollments.map((enr: any) => (
                      <div key={enr.id} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                        <span><strong>{enr.sessionName}</strong> — {enr.className} ({enr.sectionName})</span>
                        <Badge variant="outline">{enr.status}</Badge>
                      </div>
                    ))
                  )}
                </div>
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <p className="text-xs font-semibold text-slate-600 uppercase">Linked Siblings</p>
                  {siblings.length === 0 ? (
                    <p className="text-xs text-slate-500">No sibling records matched by guardian phone/email.</p>
                  ) : (
                    siblings.map((sib: any) => (
                      <div key={sib.id} className="flex items-center justify-between p-2.5 rounded-lg bg-indigo-50/50 border border-indigo-100 text-xs">
                        <span><strong>{sib.fullName}</strong> ({sib.admissionNo})</span>
                        <Badge variant="outline" className="bg-white">{sib.className} - {sib.sectionName}</Badge>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="behavior" className="space-y-6">
          <StudentBehaviorTab studentId={student.id} />
        </TabsContent>

        <TabsContent value="activities" className="space-y-6">
          <StudentActivitiesTab studentId={student.id} activities={detailPayload?.recentActivities} />
        </TabsContent>

        <TabsContent value="documents" className="space-y-6">
          <StudentDocumentsTab
            studentId={student.id}
            initialDocuments={Array.isArray(detailPayload?.documents) ? detailPayload.documents : undefined}
            onDocumentsChanged={() => refreshDetail()}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
