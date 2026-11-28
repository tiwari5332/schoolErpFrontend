import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Calendar, Plus, Lock, CheckCircle2, Copy, Sparkles, ArrowRight, Loader2 } from "lucide-react";
import { useSessions, useActivateSession, useLockSession, useRolloverSession } from '../../academic-sessions/hooks/useSessions';
import { AddSessionModal } from '../../academic-sessions/components/AddSessionModal';
import { AcademicSession } from '../../../types/session';

const ROLLOVER_MODULES = [
  { id: 'CLASSES', label: 'Classes & Sections Hierarchy' },
  { id: 'SUBJECTS', label: 'Subjects & Class Curriculum Mappings' },
  { id: 'FEE_STRUCTURES', label: 'Fee Structures & Installments' },
  { id: 'TIMETABLE', label: 'Bell Schedule & Timetable Templates' },
];

export function SessionsRolloverTab() {
  const { sortedSessions, isLoading } = useSessions();
  const activateMutation = useActivateSession();
  const lockMutation = useLockSession();
  const rolloverMutation = useRolloverSession();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isRolloverOpen, setIsRolloverOpen] = useState(false);
  const [sourceSessionId, setSourceSessionId] = useState('');
  const [targetSessionId, setTargetSessionId] = useState('');
  const [selectedModules, setSelectedModules] = useState<string[]>(['CLASSES', 'SUBJECTS', 'FEE_STRUCTURES']);

  const openRolloverFor = (session: AcademicSession) => {
    setSourceSessionId(session.id);
    const other = sortedSessions.find(s => s.id !== session.id);
    setTargetSessionId(other?.id || '');
    setIsRolloverOpen(true);
  };

  const toggleModule = (modId: string) => {
    setSelectedModules(prev =>
      prev.includes(modId) ? prev.filter(id => id !== modId) : [...prev, modId]
    );
  };

  const handleRunRollover = async () => {
    if (!sourceSessionId || !targetSessionId || selectedModules.length === 0) return;
    await rolloverMutation.mutateAsync({
      sessionId: sourceSessionId,
      payload: {
        targetSessionId,
        copy: selectedModules,
      } as any,
    });
    setIsRolloverOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Calendar className="h-5 w-5 text-indigo-600" />
            Academic Sessions & Year Rollover
          </h3>
          <p className="text-sm text-slate-500">
            Manage academic years, activate the current operating session, lock closed years, and clone structures forward.
          </p>
        </div>

        <Button onClick={() => setIsAddModalOpen(true)} className="gradient-indigo text-white shadow-colored-indigo shrink-0">
          <Plus className="h-4 w-4 mr-2" />
          New Academic Session
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map(i => (
            <div key={i} className="h-36 bg-slate-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : sortedSessions.length === 0 ? (
        <Card className="border-dashed border-2 border-slate-200 bg-slate-50/50 p-10 text-center">
          <Calendar className="h-10 w-10 text-indigo-400 mx-auto mb-3" />
          <h4 className="text-base font-bold text-slate-700">No Academic Sessions Configured</h4>
          <p className="text-xs text-slate-500 mt-1 mb-4">Create your first academic year (e.g. 2026-27) to begin.</p>
          <Button onClick={() => setIsAddModalOpen(true)} className="gradient-indigo text-white text-xs">
            <Plus className="h-3.5 w-3.5 mr-1" /> Create Session
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {sortedSessions.map((session) => {
            const isCurrent = Boolean(session.isCurrent || session.status === 'current');
            const isLocked = Boolean((session as any).isLocked || session.status === 'archived');

            return (
              <Card key={session.id} className={`border shadow-sm bg-white overflow-hidden ${isCurrent ? 'border-emerald-300 ring-1 ring-emerald-200' : 'border-slate-200'}`}>
                <div className={`h-1.5 w-full ${isCurrent ? 'bg-emerald-500' : isLocked ? 'bg-slate-400' : 'bg-indigo-500'}`} />
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <CardTitle className="text-lg font-bold text-slate-800">{session.name}</CardTitle>
                        {isCurrent && (
                          <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]">
                            <CheckCircle2 className="h-3 w-3 mr-1" /> Current Active
                          </Badge>
                        )}
                        {isLocked && (
                          <Badge className="bg-slate-100 text-slate-600 border-slate-200 text-[10px]">
                            <Lock className="h-3 w-3 mr-1" /> Locked
                          </Badge>
                        )}
                        {!isCurrent && !isLocked && (
                          <Badge variant="outline" className="text-[10px] text-amber-700 bg-amber-50 border-amber-200">
                            {session.status || 'Draft'}
                          </Badge>
                        )}
                      </div>
                      <CardDescription className="text-xs text-slate-500 mt-1">
                        {session.startDate ? new Date(session.startDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                        {' → '}
                        {session.endDate ? new Date(session.endDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="pt-0 flex flex-wrap items-center gap-2">
                  {!isCurrent && !isLocked && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={activateMutation.isPending}
                      onClick={() => activateMutation.mutate(session.id)}
                      className="text-xs h-8 border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Set as Current
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openRolloverFor(session)}
                    disabled={sortedSessions.length < 2}
                    className="text-xs h-8 border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                  >
                    <Copy className="h-3.5 w-3.5 mr-1" /> Rollover Data
                  </Button>
                  {!isLocked && !isCurrent && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={lockMutation.isPending}
                      onClick={() => lockMutation.mutate(session.id)}
                      className="text-xs h-8 text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                    >
                      <Lock className="h-3.5 w-3.5 mr-1" /> Lock Session
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <AddSessionModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} />

      {/* Rollover Wizard Modal */}
      <Dialog open={isRolloverOpen} onOpenChange={setIsRolloverOpen}>
        <DialogContent className="sm:max-w-md bg-white border-slate-200">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-indigo-600" />
              Session Rollover Wizard
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Clone academic configuration from one session into another without rebuilding from scratch.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-[1fr_auto_1fr] gap-2 items-center">
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-slate-600">Source Session</Label>
                <Select value={sourceSessionId} onValueChange={setSourceSessionId}>
                  <SelectTrigger className="h-9 text-xs bg-white">
                    <SelectValue placeholder="Source" />
                  </SelectTrigger>
                  <SelectContent className="bg-white z-[100]">
                    {sortedSessions.map(s => (
                      <SelectItem key={s.id} value={s.id} className="text-xs">{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 mt-5" />
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-slate-600">Target Session</Label>
                <Select value={targetSessionId} onValueChange={setTargetSessionId}>
                  <SelectTrigger className="h-9 text-xs bg-white">
                    <SelectValue placeholder="Target" />
                  </SelectTrigger>
                  <SelectContent className="bg-white z-[100]">
                    {sortedSessions.filter(s => s.id !== sourceSessionId).map(s => (
                      <SelectItem key={s.id} value={s.id} className="text-xs">{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-semibold text-slate-700">Modules to Copy</Label>
              <div className="space-y-2 border border-slate-200 rounded-xl p-3 bg-slate-50/50">
                {ROLLOVER_MODULES.map((mod) => (
                  <label key={mod.id} className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                    <Checkbox
                      checked={selectedModules.includes(mod.id)}
                      onCheckedChange={() => toggleModule(mod.id)}
                    />
                    <span className="font-medium">{mod.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter className="border-t pt-3">
            <Button variant="outline" onClick={() => setIsRolloverOpen(false)}>Cancel</Button>
            <Button
              onClick={handleRunRollover}
              disabled={!sourceSessionId || !targetSessionId || selectedModules.length === 0 || rolloverMutation.isPending}
              className="gradient-indigo text-white gap-1.5"
            >
              {rolloverMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />}
              Execute Rollover
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default SessionsRolloverTab;

