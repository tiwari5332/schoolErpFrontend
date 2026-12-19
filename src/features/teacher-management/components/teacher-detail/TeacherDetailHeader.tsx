import React, { useState } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { BookOpen, CheckCircle, GraduationCap, User, Calendar, Award, Mail, Phone, MapPin, CreditCard, KeyRound, UserCog } from "lucide-react";
import { Teacher } from '../../constants';
import { StaffIdCardModal } from '../StaffIdCardModal';
import { StaffResetPasswordModal } from '../StaffResetPasswordModal';
import { StaffLifecycleStatusModal } from '../StaffLifecycleStatusModal';
import { usePermission } from '@/shared/hooks/usePermission';

interface TeacherDetailHeaderProps {
  teacher: Teacher;
  onClose: () => void;
  onStatusUpdated?: (updated: Teacher) => void;
}

export function TeacherDetailHeader({ teacher, onClose, onStatusUpdated }: TeacherDetailHeaderProps) {
  const [showIdCard, setShowIdCard] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const { can } = usePermission();
  const canResetPassword = can('users.manage');
  const canEditStaff = can('staff.update');
  const canViewIdCard = can('staff.view');
  const teacherName = teacher?.name || (teacher as any)?.fullName || 'Teacher';
  const initials = teacherName
    .split(' ')
    .filter(Boolean)
    .map(n => n[0])
    .join('')
    .toUpperCase() || 'T';

  const department = teacher?.department || 'General';
  const rawStatus = String((teacher as any)?.rawStatus || teacher?.status || 'ACTIVE').toUpperCase();
  const status =
    rawStatus === 'RESIGNED'
      ? 'Resigned'
      : rawStatus === 'TERMINATED'
        ? 'Terminated'
        : rawStatus === 'ON_LEAVE'
          ? 'On Leave'
          : teacher?.status || 'Active';
  const expYears = (teacher as any)?.experienceYears ?? teacher?.experience;
  const experience =
    expYears !== undefined && expYears !== null && expYears !== ''
      ? String(expYears).toLowerCase().includes('yr')
        ? String(expYears)
        : `${expYears} yrs exp`
      : 'N/A';
  const qualification = teacher?.qualification || 'N/A';
  const email = teacher?.email || 'N/A';
  const phone = teacher?.phone || (teacher as any)?.loginMsisdn || 'N/A';
  const address = teacher?.address || 'N/A';
  const empCode = (teacher as any)?.employeeCode || teacher?.id || 'N/A';
  
  let formattedJoinDate = 'N/A';
  if (teacher?.joinDate) {
    const d = new Date(teacher.joinDate);
    if (!isNaN(d.getTime())) {
      formattedJoinDate = d.toLocaleDateString();
    } else {
      formattedJoinDate = String(teacher.joinDate);
    }
  }

  return (
    <Card className="relative overflow-hidden border-0 shadow-xl hover-lift glass-card">
      <div className="absolute inset-0 bg-gradient-to-r from-emerald-50/50 to-cyan-50/50"></div>
      <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-100 rounded-full -translate-y-16 translate-x-16 opacity-20"></div>
      <CardContent className="p-8 relative">
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-6">
            <Avatar className="h-24 w-24 ring-4 ring-emerald-100">
              <AvatarImage src={teacher?.avatar} />
              <AvatarFallback className="gradient-emerald text-white text-2xl font-medium">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div>
              <h2 className="text-3xl font-bold bg-gradient-to-r from-emerald-700 to-cyan-700 bg-clip-text text-transparent mb-2">
                {teacherName}
              </h2>
              <div className="flex items-center gap-4 mb-3">
                <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 gap-1 px-3 py-1.5">
                  <BookOpen className="h-3 w-3" />
                  {department}
                </Badge>
                <Badge className="bg-cyan-100 text-cyan-800 border-cyan-200 gap-1 px-3 py-1.5">
                  <CheckCircle className="h-3 w-3" />
                  {status}
                </Badge>
                <Badge className="bg-purple-100 text-purple-800 border-purple-200 gap-1 px-3 py-1.5">
                  <GraduationCap className="h-3 w-3" />
                  {experience}
                </Badge>
              </div>
              <div className="text-sm text-slate-600 space-y-1">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-slate-400" />
                  <span>Emp Code: {empCode} ({teacher?.id || 'N/A'})</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-slate-400" />
                  <span>Joined: {formattedJoinDate}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-slate-400" />
                  <span>{qualification}</span>
                </div>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start flex-wrap justify-end">
            {canEditStaff && (
              <Button
                variant="outline"
                onClick={() => setShowStatusModal(true)}
                className="gap-1.5 border-purple-200 text-purple-700 hover:bg-purple-50"
              >
                <UserCog className="h-4 w-4" />
                Lifecycle Status
              </Button>
            )}
            {canResetPassword && (
              <Button
                variant="outline"
                onClick={() => setShowResetPassword(true)}
                className="gap-1.5 border-amber-200 text-amber-700 hover:bg-amber-50"
              >
                <KeyRound className="h-4 w-4" />
                Reset Password
              </Button>
            )}
            {canViewIdCard && (
              <Button
                variant="outline"
                onClick={() => setShowIdCard(true)}
                className="gap-1.5 border-emerald-200 text-emerald-700 hover:bg-emerald-50"
              >
                <CreditCard className="h-4 w-4" />
                ID Card
              </Button>
            )}
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>

        {/* Contact Information */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="flex items-center gap-3 p-4 rounded-xl bg-slate-50/50 border border-slate-200">
            <div className="h-10 w-10 rounded-xl bg-emerald-100 flex items-center justify-center">
              <Mail className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wide">Email</p>
              <p className="font-medium text-slate-900">{email}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-4 rounded-xl bg-slate-50/50 border border-slate-200">
            <div className="h-10 w-10 rounded-xl bg-cyan-100 flex items-center justify-center">
              <Phone className="h-5 w-5 text-cyan-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wide">Phone</p>
              <p className="font-medium text-slate-900">{phone}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-4 rounded-xl bg-slate-50/50 border border-slate-200">
            <div className="h-10 w-10 rounded-xl bg-purple-100 flex items-center justify-center">
              <MapPin className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wide">Address</p>
              <p className="font-medium text-slate-900 text-sm">{address}</p>
            </div>
          </div>
        </div>
      </CardContent>
      <StaffIdCardModal teacher={teacher} isOpen={showIdCard} onClose={() => setShowIdCard(false)} />
      <StaffResetPasswordModal
        open={showResetPassword}
        onOpenChange={setShowResetPassword}
        staff={teacher}
      />
      <StaffLifecycleStatusModal
        open={showStatusModal}
        onOpenChange={setShowStatusModal}
        staff={teacher}
        onUpdated={(upd) => onStatusUpdated?.(upd as any)}
      />
    </Card>
  );
}
