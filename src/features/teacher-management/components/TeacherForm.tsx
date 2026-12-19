import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { FormStepper, StepItem } from "@/components/ui/FormStepper";
import academicService from '@/api/services/academicService';
import adminService, { RoleDTO } from '@/api/services/adminService';
import teacherService, {
  LeaveTemplateDTO,
  SalaryTemplateDTO,
  StaffAssignmentDTO,
} from '@/api/services/teacherService';
import { ClassGroup, SetupSubject } from '@/features/academic-setup/Constants';
import { usePermission } from '@/shared/hooks/usePermission';
import { DEPARTMENTS } from '../constants';
import { 
  ArrowLeft, 
  ArrowRight,
  Save, 
  UserPlus,
  User,
  Building2,
  FileText,
  Clock,
  ShieldCheck,
  UploadCloud,
  AlertCircle,
  Plus,
  Trash2,
  KeyRound,
  BookOpen,
} from "lucide-react";

const FALLBACK_SYSTEM_ROLES: Array<Pick<RoleDTO, 'id' | 'key' | 'name'>> = [
  { id: 'rol_sys_teacher', key: 'TEACHER', name: 'Teacher' },
  { id: 'rol_sys_hr_manager', key: 'HR_MANAGER', name: 'HR Manager' },
  { id: 'rol_sys_accountant', key: 'ACCOUNTANT', name: 'Accountant' },
  { id: 'rol_sys_principal', key: 'PRINCIPAL', name: 'Principal' },
  { id: 'rol_sys_receptionist', key: 'RECEPTIONIST', name: 'Receptionist / Front Desk' },
  { id: 'rol_sys_admin', key: 'ADMIN', name: 'Administrator' },
];

interface TeacherFormProps {
  teacher?: any;
  onClose: () => void;
  onSave: (teacherData: any) => void;
}

const STEP_ITEMS: StepItem[] = [
  { id: 'profile', label: 'Staff Profile', subtitle: 'Personal & Photo Details', icon: User },
  { id: 'role', label: 'Role & Department', subtitle: 'Designation & Joining', icon: Building2 },
  { id: 'identity', label: 'Identity & Accounts', subtitle: 'Aadhar, PAN & Bank', icon: FileText },
  { id: 'schedule', label: 'Work Schedule & Leave', subtitle: 'Timing & Salary Template', icon: Clock },
  { id: 'statutory', label: 'Statutory Details', subtitle: 'ESI, PF & UAN Numbers', icon: ShieldCheck },
];

export function TeacherForm({ teacher, onClose, onSave }: TeacherFormProps) {
  const isEditMode = !!teacher;
  const tAny: any = teacher || {};
  const { can } = usePermission();
  const canViewAcademic = can('academic.view');
  const canViewSalaryTemplates = can('payroll.view') || can('hr.settings.manage');
  const canViewLeaveTemplates = can('hr.settings.manage') || can('leave.approve') || can('staff.view');

  const [currentStep, setCurrentStep] = useState<number>(0);
  const [profileImage, setProfileImage] = useState<string>(tAny.photoUrl || tAny.avatar || '');
  const [signatureImage, setSignatureImage] = useState<string>(tAny.signatureImage || '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [departmentOptions, setDepartmentOptions] = useState<string[]>(DEPARTMENTS);
  const [designationOptions, setDesignationOptions] = useState<string[]>([
    'Teacher', 'Senior Teacher', 'Head Teacher', 'Assistant Teacher', 'Lab Assistant', 'Admin Officer',
  ]);
  const [employeeTypeOptions, setEmployeeTypeOptions] = useState<string[]>([
    'Full Time', 'Part Time', 'Contract', 'Visiting Faculty',
  ]);
  const [roleOptions, setRoleOptions] = useState<Array<Pick<RoleDTO, 'id' | 'key' | 'name'>>>(FALLBACK_SYSTEM_ROLES);
  const [classOptions, setClassOptions] = useState<ClassGroup[]>([]);
  const [subjectOptions, setSubjectOptions] = useState<SetupSubject[]>([]);
  const [salaryTemplateOptions, setSalaryTemplateOptions] = useState<SalaryTemplateDTO[]>([]);
  const [leaveTemplateOptions, setLeaveTemplateOptions] = useState<LeaveTemplateDTO[]>([]);

  const [assignments, setAssignments] = useState<StaffAssignmentDTO[]>(() =>
    Array.isArray(tAny.assignments) ? tAny.assignments : [],
  );
  const [draftAssignment, setDraftAssignment] = useState<{
    classId: string;
    sectionId: string;
    subjectId: string;
    isClassTeacher: boolean;
  }>({
    classId: '',
    sectionId: '',
    subjectId: '',
    isClassTeacher: false,
  });

  const rawGender = String(tAny.gender || '').toUpperCase();
  const initialGender = rawGender === 'FEMALE' ? 'Female' : rawGender === 'OTHER' ? 'Other' : rawGender === 'MALE' ? 'Male' : '';

  const [formData, setFormData] = useState({
    // Step 1: Staff Profile
    employeeName: tAny.fullName || tAny.name || '',
    email: tAny.email || '',
    phoneNumber: tAny.phone || '',
    dateOfBirth: tAny.dob || tAny.dateOfBirth || '',
    gender: initialGender,
    bloodGroup: tAny.bloodGroup || '',
    address: tAny.address || '',
    emergencyNumber: tAny.emergencyContact || tAny.emergencyNumber || '',
    qualification: tAny.qualification || '',
    experienceYears: tAny.experienceYears !== undefined && tAny.experienceYears !== null ? String(tAny.experienceYears) : '',

    // Step 2: Role & Department
    employeeCode: tAny.employeeCode || (!isEditMode ? 'AUTO' : tAny.id || ''),
    dateOfJoining: tAny.joiningDate || tAny.joinDate || new Date().toISOString().split('T')[0],
    designation: tAny.designation || tAny.subject || '',
    department: tAny.department || '',
    employeeType: tAny.employeeType || 'Full Time',
    roleId: tAny.roleId || 'rol_sys_teacher',
    status: tAny.status || 'Active',
    createLogin: isEditMode ? false : true,

    // Step 3: Identity & Bank
    aadharNumber: tAny.aadharNumber || '',
    panNumber: tAny.panNumber || '',
    bankAccountNumber: tAny.bankAccountNumber || '',
    bank: tAny.bankName || tAny.bank || '',
    ifscCode: tAny.ifscCode || '',

    // Step 4: Work Schedule, Leave & Payroll Security
    leaveTemplateId: tAny.leaveTemplateId || '',
    leaveTemplate: tAny.leaveTemplate || '',
    salaryTemplate: tAny.salaryTemplate || '',
    startTime: tAny.startTime || '08:00',
    endTime: tAny.endTime || '15:30',
    payrollPin: '',
    clearPayrollPin: false,

    // Step 5: Statutory
    esiNumber: tAny.esiNumber || '',
    pfNumber: tAny.pfNumber || '',
    uanNumber: tAny.uanNumber || '',
  });

  useEffect(() => {
    let cancelled = false;

    academicService
      .getDepartments()
      .then((depts) => {
        if (cancelled) return;
        const names = Array.from(new Set(depts.map((d) => d.name).filter(Boolean)));
        if (names.length > 0) setDepartmentOptions(names);
      })
      .catch(() => {});

    teacherService
      .getStaffSettings()
      .then((cfg) => {
        if (cancelled) return;
        if (Array.isArray(cfg?.designations) && cfg.designations.length > 0) {
          setDesignationOptions(cfg.designations);
        }
        if (Array.isArray(cfg?.employeeTypes) && cfg.employeeTypes.length > 0) {
          setEmployeeTypeOptions(cfg.employeeTypes);
        }
      })
      .catch(() => {});

    adminService
      .getRoles()
      .then((roles) => {
        if (cancelled || !Array.isArray(roles) || roles.length === 0) return;
        const staffAssignable = roles.filter(
          (r) => !['PARENT', 'STUDENT'].includes(String(r.key || '').toUpperCase()),
        );
        const list = staffAssignable.length > 0 ? staffAssignable : roles;
        setRoleOptions(list);
        if (!tAny.roleId) {
          const defaultTeacher =
            list.find((r) => String(r.key).toUpperCase() === 'TEACHER') || list[0];
          if (defaultTeacher?.id) {
            setFormData((prev) =>
              prev.roleId === 'rol_sys_teacher' ? { ...prev, roleId: defaultTeacher.id } : prev,
            );
          }
        }
      })
      .catch(() => {
        // Gracefully fall back to system roles when caller lacks roles.manage (e.g. 403).
      });

    if (canViewAcademic) {
      Promise.all([
        academicService.getClasses().catch(() => []),
        academicService.getSubjects().catch(() => []),
      ]).then(([clsList, subList]) => {
        if (cancelled) return;
        setClassOptions(Array.isArray(clsList) ? clsList : []);
        setSubjectOptions(Array.isArray(subList) ? subList : []);
      });
    }

    if (canViewSalaryTemplates) {
      teacherService
        .getSalaryTemplates()
        .then((list) => {
          if (!cancelled) setSalaryTemplateOptions(Array.isArray(list) ? list : []);
        })
        .catch(() => {});
    }

    if (canViewLeaveTemplates) {
      teacherService
        .getLeaveTemplates()
        .then((list) => {
          if (cancelled) return;
          const items = Array.isArray(list) ? list : [];
          setLeaveTemplateOptions(items);
          if (!tAny.leaveTemplateId && tAny.leaveTemplate) {
            const matched = items.find(
              (lt) => lt.name.toLowerCase() === String(tAny.leaveTemplate).toLowerCase(),
            );
            if (matched) {
              setFormData((prev) => ({
                ...prev,
                leaveTemplateId: matched.id,
                leaveTemplate: matched.name,
              }));
            }
          }
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [canViewAcademic, canViewSalaryTemplates, canViewLeaveTemplates, tAny.roleId, tAny.leaveTemplateId, tAny.leaveTemplate]);

  const effectiveRoleOptions = useMemo(() => {
    const currentId = String(formData.roleId || '').trim();
    if (!currentId || roleOptions.some((r) => r.id === currentId)) {
      return roleOptions;
    }
    return [
      {
        id: currentId,
        key: String(tAny.roleKey || currentId),
        name: String(tAny.roleName || tAny.roleKey || currentId),
      },
      ...roleOptions,
    ];
  }, [roleOptions, formData.roleId, tAny.roleKey, tAny.roleName]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfileImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSignatureImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (formError) setFormError(null);
  };

  const selectedDraftClass = classOptions.find((c) => c.id === draftAssignment.classId);
  const selectedDraftSections = selectedDraftClass?.sections || [];

  const handleAddAssignment = () => {
    if (!draftAssignment.classId || !draftAssignment.sectionId) return;
    const cls = classOptions.find((c) => c.id === draftAssignment.classId);
    const sec = cls?.sections.find((s) => s.id === draftAssignment.sectionId);
    const sub = subjectOptions.find((s) => s.id === draftAssignment.subjectId);
    const duplicate = assignments.some(
      (a) =>
        a.classId === draftAssignment.classId &&
        a.sectionId === draftAssignment.sectionId &&
        (a.subjectId || '') === (draftAssignment.subjectId || ''),
    );
    if (duplicate) return;

    setAssignments((prev) => [
      ...prev,
      {
        classId: draftAssignment.classId,
        sectionId: draftAssignment.sectionId,
        subjectId: draftAssignment.subjectId || '',
        className: cls?.name || cls?.grade,
        sectionName: sec?.name,
        subjectName: sub?.name,
        isClassTeacher: draftAssignment.isClassTeacher,
      },
    ]);
    setDraftAssignment({ classId: '', sectionId: '', subjectId: '', isClassTeacher: false });
  };

  const handleRemoveAssignment = (index: number) => {
    setAssignments((prev) => prev.filter((_, i) => i !== index));
  };

  const validateStep = (stepIndex: number): Record<string, string> => {
    const errs: Record<string, string> = {};

    if (stepIndex === 0) {
      if (!formData.employeeName.trim()) {
        errs.employeeName = 'Staff Name is required';
      }
      if (!formData.email.trim()) {
        errs.email = 'E-mail ID is required';
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
        errs.email = 'Please enter a valid email address';
      }
      const cleanPhoneDigits = formData.phoneNumber.replace(/\D/g, '');
      if (!formData.phoneNumber.trim()) {
        errs.phoneNumber = 'Phone number is required';
      } else if (cleanPhoneDigits.length < 5) {
        errs.phoneNumber = 'Please enter a valid phone number (at least 5 digits)';
      }
      if (!formData.dateOfBirth) {
        errs.dateOfBirth = 'Date of Birth is required';
      }
      if (!formData.gender) {
        errs.gender = 'Gender is required';
      }
    }

    if (stepIndex === 1) {
      if (!formData.employeeCode.trim() && !isEditMode) {
        errs.employeeCode = 'Employee Code is required';
      }
      if (!formData.designation) {
        errs.designation = 'Designation is required';
      }
      if (!formData.department) {
        errs.department = 'Department is required';
      }
      if (!formData.dateOfJoining) {
        errs.dateOfJoining = 'Date of Joining is required';
      }
      if (!formData.status) {
        errs.status = 'Initial Status is required';
      }
      if (!formData.roleId) {
        errs.roleId = 'System Access Role is required';
      }
    }

    if (stepIndex === 3) {
      const trimmedPin = formData.payrollPin.trim();
      if (trimmedPin && !/^\d{4}$/.test(trimmedPin)) {
        errs.payrollPin = 'Payroll PIN must be exactly 4 numeric digits';
      }
    }

    return errs;
  };

  const handleNextStep = () => {
    const stepErrors = validateStep(currentStep);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      setFormError('Please fill in all required fields before proceeding to the next step.');
      return;
    }
    setErrors({});
    setFormError(null);
    setCurrentStep(prev => prev + 1);
  };

  const handleStepClick = (targetStep: number) => {
    if (targetStep <= currentStep) {
      setErrors({});
      setFormError(null);
      setCurrentStep(targetStep);
      return;
    }

    for (let s = 0; s < targetStep; s++) {
      const stepErrors = validateStep(s);
      if (Object.keys(stepErrors).length > 0) {
        setCurrentStep(s);
        setErrors(stepErrors);
        setFormError(`Please fill in all required fields in Step ${s + 1} (${STEP_ITEMS[s].label}) first.`);
        return;
      }
    }

    setErrors({});
    setFormError(null);
    setCurrentStep(targetStep);
  };

  const handleSubmit = () => {
    for (let s = 0; s < STEP_ITEMS.length; s++) {
      const stepErrors = validateStep(s);
      if (Object.keys(stepErrors).length > 0) {
        setCurrentStep(s);
        setErrors(stepErrors);
        setFormError(`Please fill in all required fields in Step ${s + 1} (${STEP_ITEMS[s].label}) before submitting.`);
        return;
      }
    }

    const selectedRole = effectiveRoleOptions.find((r) => r.id === formData.roleId);
    const trimmedPin = formData.payrollPin.trim();
    const initialStatus = tAny.status || 'Active';
    const preserveRawStatus = isEditMode && formData.status === initialStatus && tAny.rawStatus;

    const updatedTeacher: any = {
      id: isEditMode ? tAny.id : undefined,
      employeeCode: formData.employeeCode.trim() || 'AUTO',
      name: formData.employeeName.trim(),
      email: formData.email.trim(),
      phone: formData.phoneNumber.trim(),
      dob: formData.dateOfBirth,
      gender: formData.gender,
      bloodGroup: formData.bloodGroup,
      address: formData.address.trim(),
      emergencyContact: formData.emergencyNumber.trim(),
      qualification: formData.qualification.trim(),
      experienceYears:
        formData.experienceYears !== ''
          ? Number(formData.experienceYears)
          : isEditMode
            ? null
            : undefined,
      subject: formData.designation,
      designation: formData.designation,
      department: formData.department,
      employeeType: formData.employeeType,
      joiningDate: formData.dateOfJoining,
      status: formData.status,
      ...(preserveRawStatus ? { rawStatus: tAny.rawStatus } : {}),
      roleId: formData.roleId,
      roleKey: selectedRole?.key,
      roleName: selectedRole?.name,
      createLogin: !isEditMode && formData.createLogin,
      assignments: assignments.map((a) => ({
        classId: a.classId,
        sectionId: a.sectionId,
        subjectId: a.subjectId || '',
        isClassTeacher: Boolean(a.isClassTeacher),
      })),
      aadharNumber: formData.aadharNumber.trim(),
      panNumber: formData.panNumber.trim().toUpperCase(),
      bankName: formData.bank.trim(),
      bankAccountNumber: formData.bankAccountNumber.trim(),
      ifscCode: formData.ifscCode.trim().toUpperCase(),
      startTime: formData.startTime,
      endTime: formData.endTime,
      leaveTemplateId: formData.leaveTemplateId || null,
      leaveTemplate: formData.leaveTemplateId ? (formData.leaveTemplate || null) : null,
      salaryTemplate: formData.salaryTemplate || null,
      ...(trimmedPin ? { payrollPin: trimmedPin } : {}),
      ...(isEditMode && formData.clearPayrollPin ? { clearPayrollPin: true } : {}),
      esiNumber: formData.esiNumber.trim(),
      pfNumber: formData.pfNumber.trim(),
      uanNumber: formData.uanNumber.trim(),
      photoUrl: profileImage || null,
      avatar: profileImage || '',
      signatureImage: signatureImage || null,
    };

    onSave(updatedTeacher);
  };

  const genders = ['Male', 'Female', 'Other'];
  const departments = formData.department && !departmentOptions.includes(formData.department)
    ? [formData.department, ...departmentOptions]
    : departmentOptions;
  const employeeTypes = formData.employeeType && !employeeTypeOptions.includes(formData.employeeType)
    ? [formData.employeeType, ...employeeTypeOptions]
    : employeeTypeOptions;
  const designations = formData.designation && !designationOptions.includes(formData.designation)
    ? [formData.designation, ...designationOptions]
    : designationOptions;
  const statuses = ['Active', 'On Leave', 'Inactive', 'Resigned', 'Terminated'];

  return (
    <div className="min-h-screen bg-slate-50/60 p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* 5-Step Horizontal Form Stepper matching reference screenshot */}
        <FormStepper
          steps={STEP_ITEMS}
          currentStep={currentStep}
          onStepClick={handleStepClick}
        />

        {/* Main Step Section Card */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-6">
          {/* Top Form Error Alert Banner */}
          {formError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between animate-in fade-in">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4.5 w-4.5 text-rose-600 shrink-0" />
                <span>{formError}</span>
              </div>
              <button 
                type="button"
                onClick={() => setFormError(null)}
                className="text-rose-500 hover:text-rose-700 text-sm font-bold px-1"
              >
                ✕
              </button>
            </div>
          )}

          {/* STEP 1: STAFF PROFILE */}
          {currentStep === 0 && (
            <div className="space-y-6">
              <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
                <div className="h-9 w-9 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                  <User className="h-5 w-5" />
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-wide uppercase">
                  STAFF PROFILE
                </h3>
              </div>

              {/* Photo & Signature Upload Box matching reference screenshot */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 rounded-2xl bg-slate-50/50 border border-slate-100 items-center">
                {/* Photo Upload */}
                <div className="flex items-center gap-4">
                  <Avatar className="h-20 w-20 ring-4 ring-indigo-100/80 bg-white">
                    {profileImage ? (
                      <AvatarImage src={profileImage} />
                    ) : (
                      <AvatarFallback className="bg-indigo-100 text-indigo-700 font-bold text-lg">
                        STA
                      </AvatarFallback>
                    )}
                  </Avatar>
                  <div className="space-y-1">
                    <span className="text-xs font-bold text-slate-900 block">Staff Photo</span>
                    <p className="text-[11px] text-slate-500">Upload ID card photo (JPG/PNG)</p>
                    <input
                      type="file"
                      id="photo-upload-input"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => document.getElementById('photo-upload-input')?.click()}
                      className="h-8 px-3 rounded-xl text-[11px] font-semibold border-slate-200 hover:bg-white text-slate-700 gap-1.5"
                    >
                      <UploadCloud className="h-3.5 w-3.5 text-indigo-500" />
                      Photo Upload
                    </Button>
                  </div>
                </div>

                {/* Signature Upload */}
                <div className="flex items-center gap-4 border-t md:border-t-0 md:border-l border-slate-200/60 pt-4 md:pt-0 md:pl-6">
                  <div className="h-20 w-36 rounded-xl border-2 border-dashed border-slate-300 bg-white flex flex-col items-center justify-center text-center p-2">
                    {signatureImage ? (
                      <img src={signatureImage} alt="Sig" className="max-h-full max-w-full object-contain" />
                    ) : (
                      <span className="text-[11px] text-slate-400 font-medium">Not uploaded</span>
                    )}
                  </div>
                  <div className="space-y-1">
                    <span className="text-xs font-bold text-slate-900 block">Staff Signature</span>
                    <p className="text-[11px] text-slate-500">Upload digital signature</p>
                    <input
                      type="file"
                      id="sig-upload-input"
                      accept="image/*"
                      onChange={handleSignatureUpload}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => document.getElementById('sig-upload-input')?.click()}
                      className="h-8 px-3 rounded-xl text-[11px] font-semibold border-slate-200 hover:bg-white text-slate-700 gap-1.5"
                    >
                      <UploadCloud className="h-3.5 w-3.5 text-indigo-500" />
                      Upload Sig
                    </Button>
                  </div>
                </div>
              </div>

              {/* Form Input Fields Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="space-y-1.5">
                  <Label htmlFor="employeeName" className="text-xs font-semibold text-slate-700">
                    Staff Name <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="employeeName"
                    placeholder="Enter full name"
                    value={formData.employeeName}
                    onChange={(e) => handleInputChange('employeeName', e.target.value)}
                    className={`h-11 rounded-xl text-xs focus:ring-indigo-100 ${
                      errors.employeeName ? 'border-rose-500 ring-2 ring-rose-100' : 'border-slate-200 focus:border-indigo-500'
                    }`}
                  />
                  {errors.employeeName && (
                    <p className="text-[11px] text-rose-500 font-medium">{errors.employeeName}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs font-semibold text-slate-700">
                    E-mail ID <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="employee@school.com"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    className={`h-11 rounded-xl text-xs focus:ring-indigo-100 ${
                      errors.email ? 'border-rose-500 ring-2 ring-rose-100' : 'border-slate-200 focus:border-indigo-500'
                    }`}
                  />
                  {errors.email && (
                    <p className="text-[11px] text-rose-500 font-medium">{errors.email}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="phoneNumber" className="text-xs font-semibold text-slate-700">
                    Phone Number <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="phoneNumber"
                    placeholder="+91 88788 77677"
                    value={formData.phoneNumber}
                    onChange={(e) => handleInputChange('phoneNumber', e.target.value)}
                    className={`h-11 rounded-xl text-xs focus:ring-indigo-100 ${
                      errors.phoneNumber ? 'border-rose-500 ring-2 ring-rose-100' : 'border-slate-200 focus:border-indigo-500'
                    }`}
                  />
                  {errors.phoneNumber && (
                    <p className="text-[11px] text-rose-500 font-medium">{errors.phoneNumber}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="dateOfBirth" className="text-xs font-semibold text-slate-700">
                    Date of Birth <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="dateOfBirth"
                    type="date"
                    value={formData.dateOfBirth}
                    onChange={(e) => handleInputChange('dateOfBirth', e.target.value)}
                    className={`h-11 rounded-xl text-xs focus:ring-indigo-100 ${
                      errors.dateOfBirth ? 'border-rose-500 ring-2 ring-rose-100' : 'border-slate-200 focus:border-indigo-500'
                    }`}
                  />
                  {errors.dateOfBirth && (
                    <p className="text-[11px] text-rose-500 font-medium">{errors.dateOfBirth}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="gender" className="text-xs font-semibold text-slate-700">
                    Gender <span className="text-rose-500">*</span>
                  </Label>
                  <Select value={formData.gender} onValueChange={(value) => handleInputChange('gender', value)}>
                    <SelectTrigger className={`h-11 rounded-xl text-xs ${
                      errors.gender ? 'border-rose-500 ring-2 ring-rose-100' : 'border-slate-200 focus:border-indigo-500'
                    }`}>
                      <SelectValue placeholder="Select gender" />
                    </SelectTrigger>
                    <SelectContent>
                      {genders.map(g => (
                        <SelectItem key={g} value={g}>{g}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.gender && (
                    <p className="text-[11px] text-rose-500 font-medium">{errors.gender}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="emergencyNumber" className="text-xs font-semibold text-slate-700">
                    Emergency Contact Number
                  </Label>
                  <Input
                    id="emergencyNumber"
                    placeholder="+91 Emergency Contact"
                    value={formData.emergencyNumber}
                    onChange={(e) => handleInputChange('emergencyNumber', e.target.value)}
                    className="h-11 rounded-xl border-slate-200 text-xs focus:border-indigo-500 focus:ring-indigo-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bloodGroup" className="text-xs font-semibold text-slate-700">
                    Blood Group
                  </Label>
                  <Select value={formData.bloodGroup} onValueChange={(v) => handleInputChange('bloodGroup', v)}>
                    <SelectTrigger className="h-11 rounded-xl border-slate-200 text-xs focus:border-indigo-500">
                      <SelectValue placeholder="Select blood group" />
                    </SelectTrigger>
                    <SelectContent>
                      {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                        <SelectItem key={bg} value={bg}>{bg}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="qualification" className="text-xs font-semibold text-slate-700">
                    Highest Qualification
                  </Label>
                  <Input
                    id="qualification"
                    placeholder="e.g., M.Sc, B.Ed"
                    value={formData.qualification}
                    onChange={(e) => handleInputChange('qualification', e.target.value)}
                    className="h-11 rounded-xl border-slate-200 text-xs focus:border-indigo-500 focus:ring-indigo-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="experienceYears" className="text-xs font-semibold text-slate-700">
                    Teaching Experience (Years)
                  </Label>
                  <Input
                    id="experienceYears"
                    type="number"
                    min="0"
                    max="60"
                    placeholder="e.g., 5"
                    value={formData.experienceYears}
                    onChange={(e) => handleInputChange('experienceYears', e.target.value)}
                    className="h-11 rounded-xl border-slate-200 text-xs focus:border-indigo-500 focus:ring-indigo-100"
                  />
                </div>

                <div className="space-y-1.5 md:col-span-3">
                  <Label htmlFor="address" className="text-xs font-semibold text-slate-700">
                    Complete Address
                  </Label>
                  <Textarea
                    id="address"
                    placeholder="Enter complete residential address"
                    rows={2}
                    value={formData.address}
                    onChange={(e) => handleInputChange('address', e.target.value)}
                    className="rounded-xl border-slate-200 text-xs focus:border-indigo-500 focus:ring-indigo-100"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: ROLE & DEPARTMENT */}
          {currentStep === 1 && (
            <div className="space-y-6">
              <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
                <div className="h-9 w-9 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                  <Building2 className="h-5 w-5" />
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-wide uppercase">
                  ROLE & DEPARTMENT DETAILS
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="space-y-1.5">
                  <Label htmlFor="employeeCode" className="text-xs font-semibold text-slate-700">
                    Employee Code <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="employeeCode"
                    placeholder="EMP001"
                    value={formData.employeeCode}
                    onChange={(e) => handleInputChange('employeeCode', e.target.value)}
                    className={`h-11 rounded-xl text-xs focus:ring-indigo-100 ${
                      errors.employeeCode ? 'border-rose-500 ring-2 ring-rose-100' : 'border-slate-200 focus:border-indigo-500'
                    }`}
                    disabled={isEditMode}
                  />
                  {errors.employeeCode && (
                    <p className="text-[11px] text-rose-500 font-medium">{errors.employeeCode}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="designation" className="text-xs font-semibold text-slate-700">
                    Designation / Role <span className="text-rose-500">*</span>
                  </Label>
                  <Select value={formData.designation} onValueChange={(value) => handleInputChange('designation', value)}>
                    <SelectTrigger className={`h-11 rounded-xl text-xs ${
                      errors.designation ? 'border-rose-500 ring-2 ring-rose-100' : 'border-slate-200 focus:border-indigo-500'
                    }`}>
                      <SelectValue placeholder="Select designation" />
                    </SelectTrigger>
                    <SelectContent>
                      {designations.map(d => (
                        <SelectItem key={d} value={d}>{d}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.designation && (
                    <p className="text-[11px] text-rose-500 font-medium">{errors.designation}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="department" className="text-xs font-semibold text-slate-700">
                    Department <span className="text-rose-500">*</span>
                  </Label>
                  <Select value={formData.department} onValueChange={(value) => handleInputChange('department', value)}>
                    <SelectTrigger className={`h-11 rounded-xl text-xs ${
                      errors.department ? 'border-rose-500 ring-2 ring-rose-100' : 'border-slate-200 focus:border-indigo-500'
                    }`}>
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>
                    <SelectContent>
                      {departments.map(d => (
                        <SelectItem key={d} value={d}>{d}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.department && (
                    <p className="text-[11px] text-rose-500 font-medium">{errors.department}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="employeeType" className="text-xs font-semibold text-slate-700">
                    Employment Type
                  </Label>
                  <Select value={formData.employeeType} onValueChange={(value) => handleInputChange('employeeType', value)}>
                    <SelectTrigger className="h-11 rounded-xl border-slate-200 text-xs focus:border-indigo-500">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {employeeTypes.map(t => (
                        <SelectItem key={t} value={t}>{t}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="dateOfJoining" className="text-xs font-semibold text-slate-700">
                    Date of Joining <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="dateOfJoining"
                    type="date"
                    value={formData.dateOfJoining}
                    onChange={(e) => handleInputChange('dateOfJoining', e.target.value)}
                    className={`h-11 rounded-xl text-xs focus:ring-indigo-100 ${
                      errors.dateOfJoining ? 'border-rose-500 ring-2 ring-rose-100' : 'border-slate-200 focus:border-indigo-500'
                    }`}
                  />
                  {errors.dateOfJoining && (
                    <p className="text-[11px] text-rose-500 font-medium">{errors.dateOfJoining}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="status" className="text-xs font-semibold text-slate-700">
                    Initial Status <span className="text-rose-500">*</span>
                  </Label>
                  <Select value={formData.status} onValueChange={(value) => handleInputChange('status', value)}>
                    <SelectTrigger className={`h-11 rounded-xl text-xs ${
                      errors.status ? 'border-rose-500 ring-2 ring-rose-100' : 'border-slate-200 focus:border-indigo-500'
                    }`}>
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      {statuses.map(s => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.status && (
                    <p className="text-[11px] text-rose-500 font-medium">{errors.status}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="roleId" className="text-xs font-semibold text-slate-700">
                    Portal Access Role <span className="text-rose-500">*</span>
                  </Label>
                  <Select value={formData.roleId} onValueChange={(value) => handleInputChange('roleId', value)}>
                    <SelectTrigger className={`h-11 rounded-xl text-xs ${
                      errors.roleId ? 'border-rose-500 ring-2 ring-rose-100' : 'border-slate-200 focus:border-indigo-500'
                    }`}>
                      <SelectValue placeholder="Select portal role" />
                    </SelectTrigger>
                    <SelectContent>
                      {effectiveRoleOptions.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name} ({r.key})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.roleId && (
                    <p className="text-[11px] text-rose-500 font-medium">{errors.roleId}</p>
                  )}
                </div>

                {!isEditMode && (
                  <div className="md:col-span-3 flex items-center gap-3 p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-100">
                    <Checkbox
                      id="createLogin"
                      checked={formData.createLogin}
                      onCheckedChange={(checked) => handleInputChange('createLogin', Boolean(checked))}
                    />
                    <div className="space-y-0.5">
                      <Label htmlFor="createLogin" className="text-xs font-semibold text-slate-800 cursor-pointer">
                        Create Staff Portal Login Account
                      </Label>
                      <p className="text-[11px] text-slate-500">
                        Automatically provisions a portal user linked to this staff profile&apos;s email and selected role.
                      </p>
                    </div>
                  </div>
                )}

                {/* Class / Section / Subject Assignments Builder */}
                <div className="md:col-span-3 p-4 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-indigo-600" />
                      <span className="text-xs font-bold text-slate-800">
                        Academic Class &amp; Subject Assignments (Optional)
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500">{assignments.length} assigned</span>
                  </div>

                  {canViewAcademic && classOptions.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                      <div className="sm:col-span-3 space-y-1">
                        <Label className="text-[11px] text-slate-600">Class</Label>
                        <Select
                          value={draftAssignment.classId}
                          onValueChange={(val) =>
                            setDraftAssignment({
                              classId: val,
                              sectionId: '',
                              subjectId: draftAssignment.subjectId,
                              isClassTeacher: draftAssignment.isClassTeacher,
                            })
                          }
                        >
                          <SelectTrigger className="h-9 text-xs bg-white">
                            <SelectValue placeholder="Class..." />
                          </SelectTrigger>
                          <SelectContent>
                            {classOptions.map((c) => (
                              <SelectItem key={c.id} value={c.id} className="text-xs">
                                {c.name || c.grade}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="sm:col-span-3 space-y-1">
                        <Label className="text-[11px] text-slate-600">Section</Label>
                        <Select
                          value={draftAssignment.sectionId}
                          disabled={!draftAssignment.classId}
                          onValueChange={(val) =>
                            setDraftAssignment((prev) => ({ ...prev, sectionId: val }))
                          }
                        >
                          <SelectTrigger className="h-9 text-xs bg-white">
                            <SelectValue placeholder="Section..." />
                          </SelectTrigger>
                          <SelectContent>
                            {selectedDraftSections.map((s) => (
                              <SelectItem key={s.id} value={s.id} className="text-xs">
                                Section {s.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="sm:col-span-3 space-y-1">
                        <Label className="text-[11px] text-slate-600">Subject (Optional)</Label>
                        <Select
                          value={draftAssignment.subjectId || 'NONE'}
                          onValueChange={(val) =>
                            setDraftAssignment((prev) => ({
                              ...prev,
                              subjectId: val === 'NONE' ? '' : val,
                            }))
                          }
                        >
                          <SelectTrigger className="h-9 text-xs bg-white">
                            <SelectValue placeholder="Subject..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="NONE" className="text-xs">Homeroom / All</SelectItem>
                            {subjectOptions.map((sub) => (
                              <SelectItem key={sub.id} value={sub.id} className="text-xs">
                                {sub.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="sm:col-span-3 flex items-center justify-between gap-2">
                        <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer">
                          <Checkbox
                            checked={draftAssignment.isClassTeacher}
                            onCheckedChange={(c) =>
                              setDraftAssignment((prev) => ({ ...prev, isClassTeacher: Boolean(c) }))
                            }
                          />
                          Class Teacher
                        </label>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={!draftAssignment.classId || !draftAssignment.sectionId}
                          onClick={handleAddAssignment}
                          className="h-9 px-3 text-xs border-indigo-200 text-indigo-700 hover:bg-indigo-50 gap-1"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      Academic class/section mapping requires `academic.view` permission or configured classes.
                    </p>
                  )}

                  {assignments.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {assignments.map((a, idx) => {
                        const clsLabel =
                          a.className ||
                          classOptions.find((c) => c.id === a.classId)?.name ||
                          a.classId;
                        const secLabel =
                          a.sectionName ||
                          classOptions
                            .find((c) => c.id === a.classId)
                            ?.sections.find((s) => s.id === a.sectionId)?.name ||
                          a.sectionId;
                        const subLabel =
                          a.subjectName ||
                          subjectOptions.find((s) => s.id === a.subjectId)?.name ||
                          a.subjectId;
                        return (
                          <div
                            key={`${a.classId}-${a.sectionId}-${a.subjectId}-${idx}`}
                            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs"
                          >
                            <span className="font-semibold text-slate-800">
                              {clsLabel} - {secLabel}
                            </span>
                            {subLabel && <span className="text-slate-500">• {subLabel}</span>}
                            {a.isClassTeacher && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Class Teacher
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveAssignment(idx)}
                              className="text-slate-400 hover:text-rose-600 ml-1"
                              title="Remove assignment"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: IDENTITY & ACCOUNTS */}
          {currentStep === 2 && (
            <div className="space-y-6">
              <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
                <div className="h-9 w-9 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                  <FileText className="h-5 w-5" />
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-wide uppercase">
                  IDENTITY & BANK ACCOUNTS
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <Label htmlFor="aadharNumber" className="text-xs font-semibold text-slate-700">
                    Aadhar Card Number
                  </Label>
                  <Input
                    id="aadharNumber"
                    placeholder="12 Digit Aadhar Number"
                    value={formData.aadharNumber}
                    onChange={(e) => handleInputChange('aadharNumber', e.target.value)}
                    className="h-11 rounded-xl border-slate-200 text-xs focus:border-indigo-500 focus:ring-indigo-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="panNumber" className="text-xs font-semibold text-slate-700">
                    PAN Card Number
                  </Label>
                  <Input
                    id="panNumber"
                    placeholder="10 Digit PAN Number"
                    value={formData.panNumber}
                    onChange={(e) => handleInputChange('panNumber', e.target.value)}
                    className="h-11 rounded-xl border-slate-200 text-xs focus:border-indigo-500 focus:ring-indigo-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bank" className="text-xs font-semibold text-slate-700">
                    Bank Name
                  </Label>
                  <Input
                    id="bank"
                    placeholder="Enter Bank Name"
                    value={formData.bank}
                    onChange={(e) => handleInputChange('bank', e.target.value)}
                    className="h-11 rounded-xl border-slate-200 text-xs focus:border-indigo-500 focus:ring-indigo-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bankAccountNumber" className="text-xs font-semibold text-slate-700">
                    Bank Account Number
                  </Label>
                  <Input
                    id="bankAccountNumber"
                    placeholder="Enter Bank Account Number"
                    value={formData.bankAccountNumber}
                    onChange={(e) => handleInputChange('bankAccountNumber', e.target.value)}
                    className="h-11 rounded-xl border-slate-200 text-xs focus:border-indigo-500 focus:ring-indigo-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ifscCode" className="text-xs font-semibold text-slate-700">
                    IFSC Code
                  </Label>
                  <Input
                    id="ifscCode"
                    placeholder="e.g., HDFC0001234"
                    value={formData.ifscCode}
                    onChange={(e) => handleInputChange('ifscCode', e.target.value)}
                    className="h-11 rounded-xl border-slate-200 text-xs focus:border-indigo-500 focus:ring-indigo-100"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: WORK SCHEDULE & LEAVE */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
                <div className="h-9 w-9 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                  <Clock className="h-5 w-5" />
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-wide uppercase">
                  WORK SCHEDULE & SALARY TEMPLATE
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <Label htmlFor="startTime" className="text-xs font-semibold text-slate-700">
                    Shift Start Time
                  </Label>
                  <Input
                    id="startTime"
                    type="time"
                    value={formData.startTime}
                    onChange={(e) => handleInputChange('startTime', e.target.value)}
                    className="h-11 rounded-xl border-slate-200 text-xs focus:border-indigo-500 focus:ring-indigo-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="endTime" className="text-xs font-semibold text-slate-700">
                    Shift End Time
                  </Label>
                  <Input
                    id="endTime"
                    type="time"
                    value={formData.endTime}
                    onChange={(e) => handleInputChange('endTime', e.target.value)}
                    className="h-11 rounded-xl border-slate-200 text-xs focus:border-indigo-500 focus:ring-indigo-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="leaveTemplate" className="text-xs font-semibold text-slate-700">
                    Leave Template / Policy
                  </Label>
                  <Select
                    value={formData.leaveTemplateId || 'NONE'}
                    onValueChange={(value) => {
                      if (value === 'NONE') {
                        setFormData((prev) => ({ ...prev, leaveTemplateId: '', leaveTemplate: '' }));
                      } else {
                        const matched = leaveTemplateOptions.find((lt) => lt.id === value);
                        setFormData((prev) => ({
                          ...prev,
                          leaveTemplateId: value,
                          leaveTemplate: matched?.name || '',
                        }));
                      }
                    }}
                  >
                    <SelectTrigger className="h-11 rounded-xl border-slate-200 text-xs focus:border-indigo-500">
                      <SelectValue placeholder="Select leave template (or default school policy)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">School Default Leave Policy</SelectItem>
                      {leaveTemplateOptions.map((lt) => (
                        <SelectItem key={lt.id} value={lt.id}>
                          {lt.name} — {lt.totalAnnualDays} days/yr
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="salaryTemplate" className="text-xs font-semibold text-slate-700">
                    Salary Template / Pay Grade
                  </Label>
                  <Select
                    value={formData.salaryTemplate || 'NONE'}
                    onValueChange={(value) => handleInputChange('salaryTemplate', value === 'NONE' ? '' : value)}
                  >
                    <SelectTrigger className="h-11 rounded-xl border-slate-200 text-xs focus:border-indigo-500">
                      <SelectValue placeholder="Select salary template (or configure later)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">Configure Later (Unassigned)</SelectItem>
                      {salaryTemplateOptions.map((tpl) => (
                        <SelectItem key={tpl.id} value={tpl.name}>
                          {tpl.name} — ₹{Number(tpl.netSalary || 0).toLocaleString('en-IN')} net ({tpl.payType})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5 md:col-span-2 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <Label htmlFor="payrollPin" className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                      <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
                      Payroll Vault PIN (Optional 4-Digit HR PIN)
                    </Label>
                    {isEditMode && (
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                        <Checkbox
                          checked={formData.clearPayrollPin}
                          onCheckedChange={(c) => {
                            const checked = Boolean(c);
                            setFormData((prev) => ({
                              ...prev,
                              clearPayrollPin: checked,
                              payrollPin: checked ? '' : prev.payrollPin,
                            }));
                          }}
                        />
                        Clear existing PIN
                      </label>
                    )}
                  </div>
                  <Input
                    id="payrollPin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    disabled={isEditMode && formData.clearPayrollPin}
                    placeholder={isEditMode ? 'Leave blank to keep existing PIN (or enter 4 digits)' : 'Enter 4-digit PIN (e.g. 1234)'}
                    value={formData.payrollPin}
                    onChange={(e) => handleInputChange('payrollPin', e.target.value.replace(/\D/g, '').slice(0, 4))}
                    className={`h-10 rounded-xl text-xs bg-white max-w-xs ${
                      errors.payrollPin ? 'border-rose-500 ring-2 ring-rose-100' : 'border-slate-200'
                    }`}
                  />
                  {errors.payrollPin ? (
                    <p className="text-[11px] text-rose-500 font-medium">{errors.payrollPin}</p>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      Stored as an HMAC-SHA256 hash. Staff use this 4-digit PIN to unlock mobile payslips.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: STATUTORY DETAILS */}
          {currentStep === 4 && (
            <div className="space-y-6">
              <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
                <div className="h-9 w-9 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-wide uppercase">
                  STATUTORY & PF DETAILS
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="space-y-1.5">
                  <Label htmlFor="esiNumber" className="text-xs font-semibold text-slate-700">
                    ESI Number
                  </Label>
                  <Input
                    id="esiNumber"
                    placeholder="ESI Registration No."
                    value={formData.esiNumber}
                    onChange={(e) => handleInputChange('esiNumber', e.target.value)}
                    className="h-11 rounded-xl border-slate-200 text-xs focus:border-indigo-500 focus:ring-indigo-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pfNumber" className="text-xs font-semibold text-slate-700">
                    PF Account Number
                  </Label>
                  <Input
                    id="pfNumber"
                    placeholder="PF Account No."
                    value={formData.pfNumber}
                    onChange={(e) => handleInputChange('pfNumber', e.target.value)}
                    className="h-11 rounded-xl border-slate-200 text-xs focus:border-indigo-500 focus:ring-indigo-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="uanNumber" className="text-xs font-semibold text-slate-700">
                    UAN Number
                  </Label>
                  <Input
                    id="uanNumber"
                    placeholder="Universal Account Number"
                    value={formData.uanNumber}
                    onChange={(e) => handleInputChange('uanNumber', e.target.value)}
                    className="h-11 rounded-xl border-slate-200 text-xs focus:border-indigo-500 focus:ring-indigo-100"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Bottom Navigation Action Bar matching reference screenshot */}
          <div className="flex items-center justify-between pt-6 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-11 px-5 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
            >
              Cancel
            </Button>

            <div className="flex items-center gap-3">
              {currentStep > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCurrentStep(prev => prev - 1)}
                  className="h-11 px-5 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold gap-1.5"
                >
                  <ArrowLeft className="h-4 w-4" /> Previous
                </Button>
              )}

              {currentStep < STEP_ITEMS.length - 1 ? (
                <Button
                  type="button"
                  onClick={handleNextStep}
                  className="h-11 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-200 text-xs font-semibold gap-2"
                >
                  Next Step <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={handleSubmit}
                  className="h-11 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-200 text-xs font-semibold gap-2"
                >
                  {isEditMode ? <Save className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                  {isEditMode ? 'Save Changes' : 'Submit Staff Profile'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TeacherForm;
