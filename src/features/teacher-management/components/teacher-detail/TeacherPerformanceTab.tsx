import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, CalendarDays, ShieldCheck, Building2 } from 'lucide-react';
import { Teacher } from '../../constants';
import { AttendanceSummaryDTO, LeaveBalanceItemDTO } from './TeacherPerformanceOverview';

interface TeacherPerformanceTabProps {
  teacher: Teacher;
  attendanceSummary?: AttendanceSummaryDTO | null;
  leaveBalance?: LeaveBalanceItemDTO[];
}

export function TeacherPerformanceTab({ teacher, attendanceSummary, leaveBalance = [] }: TeacherPerformanceTabProps) {
  const present = attendanceSummary?.present ?? 0;
  const absent = attendanceSummary?.absent ?? 0;
  const leave = attendanceSummary?.leave ?? 0;
  const totalMarked = present + absent + leave;
  const percent =
    totalMarked > 0
      ? (attendanceSummary?.percent ?? Math.round((present / totalMarked) * 100))
      : 0;
  const percentLabel = totalMarked > 0 ? `${percent}%` : '—';

  const tAny = teacher as any;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card className="border-0 shadow-xl glass-card">
        <CardHeader>
          <CardTitle className="text-lg font-semibold flex items-center gap-2 text-slate-900">
            <CheckCircle2 className="h-5 w-5 text-indigo-600" />
            Attendance & Leave Utilization
          </CardTitle>
          <CardDescription>Live biometric/register attendance & annual leave quota tracking</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-100 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-indigo-950">Overall Attendance Rate</span>
              <span className="font-bold text-indigo-700">{percentLabel}</span>
            </div>
            <Progress value={percent} className="h-2" />
            <div className="grid grid-cols-3 gap-2 pt-2 text-center text-xs">
              <div className="p-2 rounded-lg bg-white border border-slate-100">
                <div className="font-bold text-emerald-700 text-base">{present}</div>
                <div className="text-slate-500">Present</div>
              </div>
              <div className="p-2 rounded-lg bg-white border border-slate-100">
                <div className="font-bold text-rose-700 text-base">{absent}</div>
                <div className="text-slate-500">Absent</div>
              </div>
              <div className="p-2 rounded-lg bg-white border border-slate-100">
                <div className="font-bold text-amber-700 text-base">{leave}</div>
                <div className="text-slate-500">On Leave</div>
              </div>
            </div>
            {totalMarked === 0 && (
              <p className="text-[11px] text-slate-500 pt-1">
                No daily attendance registers recorded yet for this staff member.
              </p>
            )}
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" />
              Leave Quota Breakdown
            </h4>
            {leaveBalance.length > 0 ? (
              leaveBalance.map((lb) => {
                const pct = lb.total > 0 ? Math.min(100, Math.round((lb.used / lb.total) * 100)) : 0;
                return (
                  <div key={lb.type} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{lb.type} LEAVE</span>
                      <span className="text-slate-600">
                        {lb.used} used / {lb.total} total ({Math.max(0, lb.total - lb.used)} left)
                      </span>
                    </div>
                    <Progress value={pct} className="h-1.5" />
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-slate-500 italic">Leave policy balances not yet configured.</p>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="border-0 shadow-xl glass-card">
        <CardHeader>
          <CardTitle className="text-lg font-semibold flex items-center gap-2 text-slate-900">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            HR, Bank & Statutory Profile
          </CardTitle>
          <CardDescription>Shift timings, KYC identifiers, and payroll disbursement details</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div className="text-slate-500">Employment Type</div>
              <div className="font-semibold text-slate-900 mt-0.5">{tAny.employeeType || 'Full Time'}</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div className="text-slate-500">Shift Hours</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {tAny.startTime && tAny.endTime ? `${tAny.startTime} – ${tAny.endTime}` : '08:00 – 15:30'}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div className="text-slate-500">Blood Group</div>
              <div className="font-semibold text-rose-700 mt-0.5">{tAny.bloodGroup || '—'}</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div className="text-slate-500">Emergency Contact</div>
              <div className="font-semibold text-slate-900 mt-0.5">{tAny.emergencyContact || '—'}</div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800">
              <Building2 className="h-3.5 w-3.5 text-slate-500" />
              Banking & Compliance
            </div>
            <div className="grid grid-cols-2 gap-y-1.5 gap-x-4 text-slate-600">
              <div><span className="font-medium text-slate-700">Bank:</span> {tAny.bankName || '—'}</div>
              <div><span className="font-medium text-slate-700">Account:</span> {tAny.bankAccountNumber ? `••••${String(tAny.bankAccountNumber).slice(-4)}` : '—'}</div>
              <div><span className="font-medium text-slate-700">IFSC:</span> {tAny.ifscCode || '—'}</div>
              <div><span className="font-medium text-slate-700">PAN:</span> {tAny.panNumber || '—'}</div>
              <div><span className="font-medium text-slate-700">PF No:</span> {tAny.pfNumber || '—'}</div>
              <div><span className="font-medium text-slate-700">UAN No:</span> {tAny.uanNumber || '—'}</div>
            </div>
            <div className="pt-1 flex items-center gap-2">
              <Badge variant="outline" className="text-[10px]">
                {tAny.userId ? 'Portal Login Active' : 'No Portal Login Linked'}
              </Badge>
              {tAny.salaryTemplate && (
                <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200">
                  {tAny.salaryTemplate}
                </Badge>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
export default TeacherPerformanceTab;
