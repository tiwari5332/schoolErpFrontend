import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  UserCheck,
  Users,
  Wallet,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { useMorningOperations, useAssignSubstitute } from '../hooks/useDashboardQueries';

export function MorningActionQueue() {
  const { data, isLoading } = useMorningOperations();
  const assignSubMutation = useAssignSubstitute();
  const [selectedSubs, setSelectedSubs] = useState<Record<string, string>>({});

  if (isLoading || !data) return null;

  const unmarkedClasses = data.unmarkedClasses || [];
  const substitutionsNeeded = data.substitutionsNeeded || [];
  const overdueFeesCount = Number(data.overdueFeeStudentsCount || 0);
  const pendingApprovalsCount = Number(data.pendingApprovalsCount || 0);

  const hasUrgentItems =
    unmarkedClasses.length > 0 ||
    substitutionsNeeded.length > 0 ||
    overdueFeesCount > 0 ||
    pendingApprovalsCount > 0;

  return (
    <Card className="border border-slate-200/80 shadow-sm bg-white rounded-2xl overflow-hidden">
      <CardHeader className="p-4 sm:p-5 pb-3 border-b border-slate-100 bg-gradient-to-r from-indigo-50/50 via-white to-amber-50/40">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-100 text-indigo-700 rounded-xl">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="text-sm sm:text-base font-bold text-slate-800">
                Principal&apos;s Morning Action Queue
              </CardTitle>
              <p className="text-xs text-slate-500">
                Live operational exceptions requiring attention today ({data.date})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Badge variant="outline" className={`text-[11px] ${unmarkedClasses.length > 0 ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
              <Clock className="h-3 w-3 mr-1" />
              {unmarkedClasses.length} Unmarked Classes
            </Badge>
            <Badge variant="outline" className={`text-[11px] ${substitutionsNeeded.length > 0 ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
              <UserCheck className="h-3 w-3 mr-1" />
              {substitutionsNeeded.length} Substitutions Needed
            </Badge>
            {overdueFeesCount > 0 && (
              <Link to="/admin/fees">
                <Badge variant="outline" className="text-[11px] bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100 cursor-pointer">
                  <Wallet className="h-3 w-3 mr-1" />
                  {overdueFeesCount} Fee Dues
                </Badge>
              </Link>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-5 space-y-4">
        {!hasUrgentItems ? (
          <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 p-3 rounded-xl border border-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span className="font-medium">All classes have attendance marked and zero uncovered periods today.</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Substitutions Needed */}
            <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/40 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-rose-600" />
                  Leave Substitutions ({substitutionsNeeded.length})
                </h4>
                <Link to="/admin/schedule" className="text-[11px] font-semibold text-indigo-600 hover:underline">
                  Full Timetable →
                </Link>
              </div>

              {substitutionsNeeded.length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">No uncovered classes due to teacher leave today.</p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {substitutionsNeeded.map((sub: any) => (
                    <div key={sub.entryId} className="bg-white p-2.5 rounded-lg border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 truncate">
                          {sub.className} - Sec {sub.sectionName} • {sub.subjectName}
                        </p>
                        <p className="text-[11px] text-rose-600">
                          Absent: {sub.absentTeacherName}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Select
                          value={selectedSubs[sub.entryId] || ''}
                          onValueChange={(val) => setSelectedSubs(prev => ({ ...prev, [sub.entryId]: val }))}
                        >
                          <SelectTrigger className="h-8 w-40 text-xs bg-white">
                            <SelectValue placeholder="Pick Free Teacher" />
                          </SelectTrigger>
                          <SelectContent className="bg-white z-[100]">
                            {(sub.suggestedSubstitutes || []).map((t: any) => (
                              <SelectItem key={t.id} value={t.id} className="text-xs">
                                {t.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          size="sm"
                          disabled={!selectedSubs[sub.entryId] || assignSubMutation.isPending}
                          onClick={() =>
                            assignSubMutation.mutate({
                              date: sub.date,
                              entryId: sub.entryId,
                              substituteTeacherId: selectedSubs[sub.entryId],
                              reason: `Covering for ${sub.absentTeacherName}`,
                            })
                          }
                          className="h-8 text-xs bg-indigo-600 hover:bg-indigo-700 text-white"
                        >
                          Assign
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Unmarked Attendance Sections */}
            <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/40 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  Attendance Pending Today ({unmarkedClasses.length})
                </h4>
                <Link to="/admin/attendance" className="text-[11px] font-semibold text-indigo-600 hover:underline">
                  Mark Attendance →
                </Link>
              </div>

              {unmarkedClasses.length === 0 ? (
                <p className="text-xs text-emerald-700 py-3 text-center font-medium">All sections have attendance marked!</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                  {unmarkedClasses.slice(0, 8).map((cls: any) => (
                    <Link
                      key={cls.sectionId}
                      to="/admin/attendance"
                      className="bg-white p-2.5 rounded-lg border border-amber-200/80 hover:border-amber-400 flex items-center justify-between transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 truncate">
                          {cls.className} - Sec {cls.sectionName}
                        </p>
                        <p className="text-[10px] text-slate-500 truncate">
                          {cls.classTeacherName ? `CT: ${cls.classTeacherName}` : 'No Class Teacher'}
                        </p>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default MorningActionQueue;

