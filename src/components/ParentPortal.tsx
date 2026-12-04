import React, { useState, useEffect } from 'react';
import { Card } from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import {
  ClipboardCheck,
  Calendar,
  Home,
  Bell,
  LogOut,
  CreditCard,
  Award,
  Clock,
  CheckCircle2,
  Loader2,
  Send,
} from "lucide-react";
import { EduTrioLogo } from "./EduTrioLogo";
import { LogoutConfirmDialog } from "./LogoutConfirmDialog";
import httpClient, { isCancelledError } from '@/api/httpClient';
import authService from '@/api/services/authService';
import useAppStore from '@/store';
import { toast } from '@/components/ui/Toast';

async function fetchChildPortalBundle(studentId: string, signal?: AbortSignal) {
  const month = new Date().toISOString().slice(0, 7);
  const [ov, att, feeRes, resList] = await Promise.all([
    httpClient.get<any>(`/api/portal/children/${studentId}/overview`, { signal }).catch(() => null),
    httpClient.get<any>(`/api/portal/children/${studentId}/attendance`, { params: { month }, signal }).catch(() => null),
    httpClient.get<any>(`/api/portal/children/${studentId}/fees`, { signal }).catch(() => null),
    httpClient.get<any>(`/api/portal/children/${studentId}/results`, { signal }).catch(() => null),
  ]);
  return {
    overview: ov?.data?.data || ov?.data || null,
    attendance: att?.data?.data || att?.data || null,
    fees: feeRes?.data?.data || feeRes?.data || null,
    results: resList?.data?.data?.items || resList?.data?.items || [],
  };
}

export function ParentPortal() {
  const [activeTab, setActiveTab] = useState<'overview' | 'attendance' | 'fees' | 'results' | 'leave' | 'notices'>('overview');
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);

  const [children, setChildren] = useState<any[]>([]);
  const [selectedChildId, setSelectedChildId] = useState('');
  const [overview, setOverview] = useState<any>(null);
  const [attendance, setAttendance] = useState<any>(null);
  const [fees, setFees] = useState<any>(null);
  const [results, setResults] = useState<any[]>([]);
  const [notices, setNotices] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPaying, setIsPaying] = useState(false);

  const [leaveFrom, setLeaveFrom] = useState(() => new Date().toISOString().split('T')[0]);
  const [leaveTo, setLeaveTo] = useState(() => new Date().toISOString().split('T')[0]);
  const [leaveReason, setLeaveReason] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      httpClient.get<any>('/api/portal/children', { signal: controller.signal }),
      httpClient.get<any>('/api/portal/notices', { signal: controller.signal }).catch(() => null),
    ])
      .then(([childRes, noticeRes]) => {
        if (controller.signal.aborted) return;
        const list = childRes.data?.data?.items || childRes.data?.items || [];
        setChildren(list);
        if (list.length > 0) setSelectedChildId(list[0].id);
        const noticeList = noticeRes?.data?.data?.items || noticeRes?.data?.items || [];
        setNotices(noticeList);
      })
      .catch((err) => {
        if (!isCancelledError(err) && !controller.signal.aborted) {
          setChildren([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, []);

  const applyChildBundle = (bundle: Awaited<ReturnType<typeof fetchChildPortalBundle>>) => {
    setOverview(bundle.overview);
    setAttendance(bundle.attendance);
    setFees(bundle.fees);
    setResults(bundle.results);
  };

  useEffect(() => {
    if (!selectedChildId) return;
    const controller = new AbortController();
    fetchChildPortalBundle(selectedChildId, controller.signal)
      .then((bundle) => {
        if (!controller.signal.aborted) {
          applyChildBundle(bundle);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [selectedChildId]);

  const handlePayOnline = async () => {
    if (!selectedChildId || !fees || Number(fees.totalDue) <= 0) return;
    try {
      setIsPaying(true);
      const unpaidIds = (fees.lines || []).filter((l: any) => l.balance > 0).map((l: any) => l.id);
      const initRes = await httpClient.post<any>('/api/fees/online/initiate', {
        studentId: selectedChildId,
        lineIds: unpaidIds.length > 0 ? unpaidIds : ['default'],
        amount: Number(fees.totalDue),
      });
      const ord = initRes.data?.data || initRes.data;
      const confirmRes = await httpClient.post<any>('/api/fees/online/confirm', {
        orderId: ord.orderId,
        paymentId: `PAY-${ord.orderId}`,
        studentId: selectedChildId,
        amount: Number(fees.totalDue),
      });
      const receipt = confirmRes.data?.data?.receiptNo || '';
      toast.success(`Online fee payment confirmed! Receipt ${receipt}`);
      const refreshed = await fetchChildPortalBundle(selectedChildId);
      applyChildBundle(refreshed);
    } catch (e: any) {
      toast.error(e?.message || 'Online fee payment failed.');
    } finally {
      setIsPaying(false);
    }
  };

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChildId || !leaveReason.trim()) return;
    try {
      await httpClient.post(`/api/portal/children/${selectedChildId}/leave`, {
        fromDate: leaveFrom,
        toDate: leaveTo,
        reason: leaveReason.trim(),
      });
      toast.success('Leave application submitted to class teacher!');
      setLeaveReason('');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to submit leave application.');
    }
  };

  const handleLogout = () => {
    authService.logout().catch(() => {}).finally(() => {
      useAppStore.getState().clearSession();
      window.location.href = '/login';
    });
  };

  const selectedChild = children.find((c) => c.id === selectedChildId);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <EduTrioLogo />
          <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs">Parent Portal</Badge>
        </div>

        <div className="flex items-center gap-3">
          {children.length > 0 && (
            <Select value={selectedChildId} onValueChange={setSelectedChildId}>
              <SelectTrigger className="w-[220px] h-9 text-xs rounded-xl">
                <SelectValue placeholder="Select Student" />
              </SelectTrigger>
              <SelectContent>
                {children.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name} ({c.className})</SelectItem>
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
            { id: 'overview', label: 'Overview', icon: Home },
            { id: 'attendance', label: 'Attendance', icon: ClipboardCheck },
            { id: 'fees', label: 'Fees & Receipts', icon: CreditCard },
            { id: 'results', label: 'Exam Results', icon: Award },
            { id: 'leave', label: 'Apply Leave', icon: Calendar },
            { id: 'notices', label: 'School Notices', icon: Bell },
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
            <Loader2 className="h-5 w-5 animate-spin inline mr-2" /> Loading parent portal...
          </div>
        ) : children.length === 0 ? (
          <Card className="p-10 text-center text-sm text-slate-500">No linked students found for your account.</Card>
        ) : (
          <>
            {activeTab === 'overview' && overview && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <Card className="p-4 bg-white">
                    <div className="text-xs text-slate-500">Student</div>
                    <div className="text-base font-bold text-slate-900 mt-1">{overview.student?.name || selectedChild?.name}</div>
                    <div className="text-xs text-indigo-600">{overview.student?.className}</div>
                  </Card>
                  <Card className="p-4 bg-white">
                    <div className="text-xs text-slate-500">Attendance Rate</div>
                    <div className="text-2xl font-bold text-emerald-600 mt-1">{overview.attendance?.monthPercent ?? 0}%</div>
                    <div className="text-[11px] text-slate-500">Today: {overview.attendance?.todayStatus}</div>
                  </Card>
                  <Card className="p-4 bg-white">
                    <div className="text-xs text-slate-500">Pending Fee Dues</div>
                    <div className="text-2xl font-bold text-rose-600 mt-1">₹{Number(overview.fees?.totalDue || 0).toLocaleString('en-IN')}</div>
                    <div className="text-[11px] text-slate-500">{overview.fees?.nextDueDate ? `Due ${overview.fees.nextDueDate}` : 'Cleared'}</div>
                  </Card>
                  <Card className="p-4 bg-white">
                    <div className="text-xs text-slate-500">Latest Result</div>
                    <div className="text-2xl font-bold text-indigo-600 mt-1">{overview.latestResult?.percentage ?? 0}%</div>
                    <div className="text-[11px] text-slate-500">{overview.latestResult?.examName}</div>
                  </Card>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <Card className="p-5 bg-white">
                    <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                      <Clock className="h-4 w-4 text-indigo-600" /> Today&apos;s Timetable
                    </h3>
                    {(overview.timetableToday || []).length === 0 ? (
                      <p className="text-xs text-slate-400">No scheduled classes today.</p>
                    ) : (
                      <div className="space-y-2">
                        {overview.timetableToday.map((t: any, i: number) => (
                          <div key={`${t.period}-${t.subject}-${i}`} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex justify-between text-xs">
                            <span className="font-semibold text-slate-800">{t.period}: {t.subject}</span>
                            <span className="text-slate-500">{t.teacher}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>

                  <Card className="p-5 bg-white">
                    <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                      <Bell className="h-4 w-4 text-amber-600" /> Latest School Notices
                    </h3>
                    {(overview.notices || []).length === 0 ? (
                      <p className="text-xs text-slate-400">No recent circulars.</p>
                    ) : (
                      <div className="space-y-2">
                        {overview.notices.map((n: any) => (
                          <div key={n.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                            <p className="font-semibold text-slate-800">{n.title}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">{new Date(n.sentAt).toLocaleDateString()}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>
              </div>
            )}

            {activeTab === 'attendance' && (
              <Card className="p-6 bg-white space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900">Monthly Attendance ({attendance?.month})</h3>
                  <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200">{attendance?.percent ?? 0}% Overall</Badge>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                  {Object.entries(attendance?.marks || {}).map(([dt, st]: [string, any]) => (
                    <div key={dt} className="p-2.5 rounded-xl border border-slate-200 text-center text-xs">
                      <div className="font-mono text-slate-500">{dt}</div>
                      <Badge className={`mt-1 text-[10px] ${st === 'PRESENT' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                        {st}
                      </Badge>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {activeTab === 'fees' && fees && (
              <Card className="p-6 bg-white space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Fee Ledger & Online Payment</h3>
                    <p className="text-xs text-slate-500">Outstanding Balance: <strong className="text-rose-600">₹{Number(fees.totalDue || 0).toLocaleString('en-IN')}</strong></p>
                  </div>
                  {Number(fees.totalDue) > 0 ? (
                    <Button disabled={isPaying} onClick={handlePayOnline} className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-9 gap-1.5">
                      {isPaying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CreditCard className="h-3.5 w-3.5" />}
                      Pay ₹{Number(fees.totalDue).toLocaleString('en-IN')} Online
                    </Button>
                  ) : (
                    <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> All Fees Cleared
                    </Badge>
                  )}
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase text-slate-500">Fee Installments</h4>
                  {(fees.lines || []).map((l: any) => (
                    <div key={l.id} className="p-3 rounded-xl border border-slate-100 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-slate-800">{l.title}</p>
                        <p className="text-slate-400">Due {l.dueDate}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-slate-900">₹{Number(l.balance).toLocaleString('en-IN')}</p>
                        <Badge variant="outline" className="text-[10px]">{l.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>

                {(fees.payments || []).length > 0 && (
                  <div className="space-y-2 pt-2">
                    <h4 className="text-xs font-bold uppercase text-slate-500">Recent Payment Receipts</h4>
                    {fees.payments.map((p: any) => (
                      <div key={p.id} className="p-3 rounded-xl bg-emerald-50/40 border border-emerald-100 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-mono font-bold text-slate-800">{p.receiptNo}</span>
                          <span className="text-slate-500 ml-2">{p.paymentDate} • {p.paymentMode}</span>
                        </div>
                        <span className="font-bold text-emerald-700">₹{Number(p.amount).toLocaleString('en-IN')}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}

            {activeTab === 'results' && (
              <Card className="p-6 bg-white space-y-4">
                <h3 className="text-base font-bold text-slate-900">Published Examination Results</h3>
                {results.length === 0 ? (
                  <p className="text-xs text-slate-400">No published examination results available yet.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {results.map((r: any) => (
                      <div key={r.examId} className="p-4 rounded-xl border border-slate-200 flex items-center justify-between">
                        <div>
                          <p className="font-bold text-sm text-slate-900">{r.examName}</p>
                          <p className="text-xs text-slate-500">Published {r.publishedAt ? new Date(r.publishedAt).toLocaleDateString() : ''}</p>
                        </div>
                        <div className="text-right">
                          <div className="text-xl font-bold text-indigo-600">{r.percentage}%</div>
                          <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 text-xs">Grade {r.grade}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}

            {activeTab === 'leave' && (
              <Card className="p-6 bg-white max-w-lg">
                <h3 className="text-base font-bold text-slate-900 mb-3">Submit Student Leave Request</h3>
                <form onSubmit={handleApplyLeave} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs">From Date</Label>
                      <Input type="date" value={leaveFrom} onChange={(e) => setLeaveFrom(e.target.value)} className="h-9 text-xs mt-1" />
                    </div>
                    <div>
                      <Label className="text-xs">To Date</Label>
                      <Input type="date" value={leaveTo} onChange={(e) => setLeaveTo(e.target.value)} className="h-9 text-xs mt-1" />
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs">Reason *</Label>
                    <Input required placeholder="Family function / Medical rest..." value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} className="h-9 text-xs mt-1" />
                  </div>
                  <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-9 gap-1.5">
                    <Send className="h-3.5 w-3.5" /> Submit Leave Request
                  </Button>
                </form>
              </Card>
            )}

            {activeTab === 'notices' && (
              <Card className="p-6 bg-white space-y-3">
                <h3 className="text-base font-bold text-slate-900">School Circulars & Notices</h3>
                {notices.length === 0 ? (
                  <p className="text-xs text-slate-400">No notices posted.</p>
                ) : (
                  notices.map((n: any) => (
                    <div key={n.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50/60">
                      <div className="flex justify-between items-center">
                        <h4 className="text-sm font-bold text-slate-900">{n.title}</h4>
                        <span className="text-[11px] text-slate-400">{n.sentAt ? new Date(n.sentAt).toLocaleDateString() : ''}</span>
                      </div>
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
