import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { UserPlus, Plus, CheckCircle2, ArrowRight, Phone, GraduationCap, Loader2, Users } from 'lucide-react';
import httpClient from '@/api/httpClient';
import { queryKeys } from '@/api/queryKeys';
import { toast } from '@/components/ui/Toast';

const STAGES = [
  { key: 'ENQUIRY', label: 'New Enquiry', color: 'bg-slate-100 text-slate-700 border-slate-200' },
  { key: 'INTERACTION_TEST', label: 'Interaction / Test', color: 'bg-amber-50 text-amber-800 border-amber-200' },
  { key: 'OFFER_SENT', label: 'Offer Sent', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { key: 'ENROLLED', label: 'Enrolled', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { key: 'DROPPED', label: 'Dropped', color: 'bg-rose-50 text-rose-700 border-rose-200' },
];

export function AdmissionsFeature() {
  const queryClient = useQueryClient();
  const [stageFilter, setStageFilter] = useState('ALL');
  const [isAddOpen, setIsAddOpen] = useState(false);

  const [studentName, setStudentName] = useState('');
  const [parentName, setParentName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [targetClassId, setTargetClassId] = useState('');
  const [notes, setNotes] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admissions', 'enquiries'],
    queryFn: async () => {
      const res = await httpClient.get('/api/admissions/enquiries');
      return res.data?.data || res.data;
    },
  });

  const enquiries: any[] = data?.items || [];
  const seatAvailability: any[] = data?.seatAvailability || [];

  const createMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await httpClient.post('/api/admissions/enquiries', payload);
      return res.data;
    },
    onSuccess: () => {
      toast.success('Admission enquiry added!');
      queryClient.invalidateQueries({ queryKey: ['admissions', 'enquiries'] });
      setIsAddOpen(false);
      setStudentName('');
      setParentName('');
      setPhone('');
      setEmail('');
      setNotes('');
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to add enquiry'),
  });

  const updateStageMutation = useMutation({
    mutationFn: async ({ id, stage }: { id: string; stage: string }) => {
      await httpClient.patch(`/api/admissions/enquiries/${id}`, { stage });
    },
    onSuccess: () => {
      toast.success('Enquiry stage updated');
      queryClient.invalidateQueries({ queryKey: ['admissions', 'enquiries'] });
    },
  });

  const convertMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await httpClient.post(`/api/admissions/enquiries/${id}/convert`, {});
      return res.data?.data || res.data;
    },
    onSuccess: (res) => {
      toast.success(`Student enrolled! Student ID: ${res?.admissionNo || 'Generated'}`);
      queryClient.invalidateQueries({ queryKey: ['admissions', 'enquiries'] });
      import('@/api/crossModuleSync').then(({ syncAfterMutation }) => syncAfterMutation('ADMISSION'));
    },
    onError: (e: any) => toast.error(e?.message || 'Conversion failed'),
  });

  const filtered = enquiries.filter((e) => stageFilter === 'ALL' || e.stage === stageFilter);

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-[1600px] mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-indigo-600 to-cyan-600 bg-clip-text text-transparent flex items-center gap-2">
            <UserPlus className="h-6 w-6 text-indigo-600" />
            Admissions Pipeline &amp; Seat Availability
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Track prospective enquiries, conduct entrance interactions, monitor live seats per class, and enroll in 1 click.
          </p>
        </div>
        <Button onClick={() => setIsAddOpen(true)} className="gradient-indigo text-white shadow-colored-indigo gap-1.5">
          <Plus className="h-4 w-4" /> New Admission Enquiry
        </Button>
      </div>

      {/* Live Seat Availability Strip */}
      {seatAvailability.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {seatAvailability.map((seat) => (
            <Card key={seat.classId} className="border border-slate-200 shadow-sm bg-white p-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-slate-800 truncate">{seat.className}</span>
                <GraduationCap className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
              </div>
              <p className={`text-lg font-black ${seat.available > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                {seat.available} <span className="text-[11px] font-medium text-slate-500">seats left</span>
              </p>
              <p className="text-[10px] text-slate-400">
                {seat.enrolled} / {seat.capacity} filled
              </p>
            </Card>
          ))}
        </div>
      )}

      {/* Stage Filter Chips */}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={stageFilter === 'ALL' ? 'default' : 'outline'}
          onClick={() => setStageFilter('ALL')}
          className="h-8 text-xs"
        >
          All ({enquiries.length})
        </Button>
        {STAGES.map((st) => {
          const count = enquiries.filter((e) => e.stage === st.key).length;
          return (
            <Button
              key={st.key}
              size="sm"
              variant={stageFilter === st.key ? 'default' : 'outline'}
              onClick={() => setStageFilter(st.key)}
              className="h-8 text-xs"
            >
              {st.label} ({count})
            </Button>
          );
        })}
      </div>

      {/* Enquiries Table */}
      <Card className="border border-slate-200 shadow-sm bg-white overflow-hidden">
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Users className="h-4 w-4 text-indigo-600" />
            Prospective Student Applications
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-10 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-sm">
              No enquiries found. Click &quot;New Admission Enquiry&quot; to log your first prospective student.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 text-left">Applicant</th>
                    <th className="py-3 px-4 text-left">Parent &amp; Contact</th>
                    <th className="py-3 px-4 text-left">Target Class</th>
                    <th className="py-3 px-4 text-left">Stage</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((enq) => {
                    const stageMeta = STAGES.find((s) => s.key === enq.stage) || STAGES[0];
                    return (
                      <tr key={enq.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <p className="font-bold text-slate-800">{enq.studentName}</p>
                          <p className="text-[10px] text-slate-400">{enq.notes || 'Walk-in / Portal Enquiry'}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-700">{enq.parentName}</p>
                          <p className="text-[11px] text-slate-500 flex items-center gap-1">
                            <Phone className="h-3 w-3" /> {enq.phone}
                          </p>
                        </td>
                        <td className="py-3 px-4 font-semibold text-indigo-700">
                          {enq.targetClassName || enq.targetClassId}
                        </td>
                        <td className="py-3 px-4">
                          <Select
                            value={enq.stage}
                            disabled={enq.stage === 'ENROLLED'}
                            onValueChange={(val) => updateStageMutation.mutate({ id: enq.id, stage: val })}
                          >
                            <SelectTrigger className={`h-7 w-40 text-[11px] font-semibold ${stageMeta.color}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-white z-[100]">
                              {STAGES.filter((s) => s.key !== 'ENROLLED').map((st) => (
                                <SelectItem key={st.key} value={st.key} className="text-xs">
                                  {st.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {enq.stage === 'ENROLLED' ? (
                            <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]">
                              <CheckCircle2 className="h-3 w-3 mr-1" /> Enrolled
                            </Badge>
                          ) : (
                            <Button
                              size="sm"
                              disabled={convertMutation.isPending}
                              onClick={() => convertMutation.mutate(enq.id)}
                              className="h-7 text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                            >
                              Convert to Student <ArrowRight className="h-3 w-3" />
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Enquiry Modal */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="sm:max-w-md bg-white border-slate-200">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-800">New Admission Enquiry</DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Record a prospective student enquiry and check seat availability.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Student Name *</Label>
              <Input value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="e.g. Aarav Verma" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Parent / Guardian *</Label>
                <Input value={parentName} onChange={(e) => setParentName(e.target.value)} placeholder="e.g. Rajesh Verma" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Phone *</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98..." />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Target Class *</Label>
                <Select value={targetClassId} onValueChange={setTargetClassId}>
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Select Class" />
                  </SelectTrigger>
                  <SelectContent className="bg-white z-[100]">
                    {seatAvailability.map((c) => (
                      <SelectItem key={c.classId} value={c.classId}>
                        {c.className} ({c.available} free)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Email (Optional)</Label>
                <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="parent@mail.com" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Notes</Label>
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Previous school, transport needed..." />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddOpen(false)}>Cancel</Button>
            <Button
              disabled={!studentName.trim() || !parentName.trim() || !phone.trim() || !targetClassId || createMutation.isPending}
              onClick={() =>
                createMutation.mutate({
                  studentName: studentName.trim(),
                  parentName: parentName.trim(),
                  phone: phone.trim(),
                  email: email.trim(),
                  targetClassId,
                  notes: notes.trim(),
                })
              }
              className="gradient-indigo text-white"
            >
              {createMutation.isPending ? 'Saving...' : 'Save Enquiry'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default AdmissionsFeature;

