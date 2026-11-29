import { exportReport } from '@/core/export/exportService';

export interface EntityFieldDef {
  key: string;
  label: string;
  required: boolean;
  type: 'string' | 'number' | 'date' | 'phone' | 'email' | 'enum';
  options?: string[];
  example: string;
  description: string;
}

export interface EntityUploadConfig {
  entity: 'students' | 'staff' | 'guardians' | 'fees' | 'marks';
  title: string;
  description: string;
  icon: string;
  fields: EntityFieldDef[];
  sampleRows: Record<string, any>[];
}

export const BULK_CONFIGS: Record<string, EntityUploadConfig> = {
  students: {
    entity: 'students',
    title: 'Students Enrollment & Demographics',
    description: 'Bulk register new admissions, assign classes, sections, roll numbers, and parent details.',
    icon: 'GraduationCap',
    fields: [
      { key: 'name', label: 'Full Name', required: true, type: 'string', example: 'Aarav Patel', description: 'Student legal full name' },
      { key: 'gender', label: 'Gender', required: true, type: 'enum', options: ['Male', 'Female', 'Other'], example: 'Male', description: 'Gender identity' },
      { key: 'dob', label: 'Date of Birth (YYYY-MM-DD)', required: true, type: 'date', example: '2010-05-14', description: 'Birth date in YYYY-MM-DD' },
      { key: 'className', label: 'Class / Grade', required: true, type: 'string', example: 'Grade 10', description: 'Assigned academic class' },
      { key: 'section', label: 'Section', required: true, type: 'string', example: 'A', description: 'Section name (A, B, C)' },
      { key: 'rollNo', label: 'Roll Number', required: false, type: 'number', example: '101', description: 'Numeric roll number' },
      { key: 'guardianName', label: 'Guardian / Parent Name', required: true, type: 'string', example: 'Robert Patel', description: 'Primary contact parent' },
      { key: 'guardianPhone', label: 'Parent Mobile', required: true, type: 'phone', example: '+91 98765-43210', description: '10-digit mobile number' },
      { key: 'guardianEmail', label: 'Parent Email', required: false, type: 'email', example: 'parent@gmail.com', description: 'Email address' },
      { key: 'address', label: 'Residential Address', required: false, type: 'string', example: '123 Indiranagar, Bengaluru', description: 'Full home address' },
    ],
    sampleRows: [
      { name: 'Rohan Sharma', gender: 'Male', dob: '2010-03-12', className: 'Grade 10', section: 'A', rollNo: 101, guardianName: 'Sanjay Sharma', guardianPhone: '+91 98765-11111', guardianEmail: 'sanjay@example.com', address: '45 Lotus St, Bengaluru' },
      { name: 'Kavya Verma', gender: 'Female', dob: '2010-07-25', className: 'Grade 10', section: 'A', rollNo: 102, guardianName: 'Priya Verma', guardianPhone: '+91 98765-22222', guardianEmail: 'priya@example.com', address: '88 MG Road, Bengaluru' },
    ],
  },
  staff: {
    entity: 'staff',
    title: 'Staff & Faculty Directory',
    description: 'Import teachers, administrative officers, and subject specialists with qualifications.',
    icon: 'Users',
    fields: [
      { key: 'name', label: 'Staff Name', required: true, type: 'string', example: 'Ananya Verma', description: 'Full legal name' },
      { key: 'email', label: 'Official Email', required: true, type: 'email', example: 'ananya.verma@school.edu', description: 'Login and official email' },
      { key: 'phone', label: 'Contact Phone', required: true, type: 'phone', example: '+91 99887-76655', description: 'Mobile phone' },
      { key: 'department', label: 'Department', required: true, type: 'enum', options: ['Science', 'Mathematics', 'Humanities', 'Sports'], example: 'Mathematics', description: 'Faculty department' },
      { key: 'designation', label: 'Designation', required: true, type: 'string', example: 'Senior Faculty', description: 'Job title' },
      { key: 'qualification', label: 'Qualification', required: false, type: 'string', example: 'M.Sc, B.Ed', description: 'Educational credentials' },
    ],
    sampleRows: [
      { name: 'Amitabh Sen', email: 'amitabh.sen@school.edu', phone: '+91 98111-22334', department: 'Science', designation: 'Physics HOD', qualification: 'Ph.D Physics' },
      { name: 'Meena Rao', email: 'meena.rao@school.edu', phone: '+91 98222-33445', department: 'Humanities', designation: 'English Teacher', qualification: 'M.A English, B.Ed' },
    ],
  },
  fees: {
    entity: 'fees',
    title: 'Fee Structure & Ledger Assignments',
    description: 'Bulk assign annual/term fees, concession discounts, or import payment transaction receipts.',
    icon: 'Wallet',
    fields: [
      { key: 'admissionNo', label: 'Student ID', required: true, type: 'string', example: 'SPS-0001', description: 'Student identifier (School short form + number)' },
      { key: 'term', label: 'Fee Term / Quarter', required: true, type: 'string', example: 'Term 1 (2026-27)', description: 'Billing cycle term' },
      { key: 'tuitionFee', label: 'Tuition Fee (₹)', required: true, type: 'number', example: '35000', description: 'Base tuition in rupees' },
      { key: 'transportFee', label: 'Transport Fee (₹)', required: false, type: 'number', example: '8000', description: 'Bus/transport fee' },
      { key: 'concession', label: 'Concession / Scholarship (₹)', required: false, type: 'number', example: '5000', description: 'Approved discount' },
      { key: 'dueDate', label: 'Due Date (YYYY-MM-DD)', required: true, type: 'date', example: '2026-06-30', description: 'Payment cutoff date' },
    ],
    sampleRows: [
      { admissionNo: 'ADM-2024-001', term: 'Term 1 (2026-27)', tuitionFee: 35000, transportFee: 8000, concession: 0, dueDate: '2026-06-30' },
      { admissionNo: 'ADM-2024-002', term: 'Term 1 (2026-27)', tuitionFee: 35000, transportFee: 0, concession: 5000, dueDate: '2026-06-30' },
    ],
  },
  marks: {
    entity: 'marks',
    title: 'Exam Marks & Academic Scores',
    description: 'Bulk score upload for specific examinations, papers, practicals, and grade evaluations.',
    icon: 'Award',
    fields: [
      { key: 'rollNo', label: 'Roll Number', required: true, type: 'number', example: '101', description: 'Student roll number' },
      { key: 'studentName', label: 'Student Name', required: true, type: 'string', example: 'Rohan Sharma', description: 'Student name' },
      { key: 'subject', label: 'Subject Name / Code', required: true, type: 'string', example: 'Mathematics', description: 'Exam subject' },
      { key: 'theoryMarks', label: 'Theory Marks', required: true, type: 'number', example: '72', description: 'Marks obtained (out of 80)' },
      { key: 'practicalMarks', label: 'Practical Marks', required: false, type: 'number', example: '19', description: 'Marks obtained (out of 20)' },
    ],
    sampleRows: [
      { rollNo: 101, studentName: 'Rohan Sharma', subject: 'Mathematics', theoryMarks: 74, practicalMarks: 19 },
      { rollNo: 102, studentName: 'Kavya Verma', subject: 'Mathematics', theoryMarks: 78, practicalMarks: 20 },
    ],
  },
};

export async function downloadBulkTemplate(entityKey: string): Promise<void> {
  const config = BULK_CONFIGS[entityKey];
  if (!config) return;

  const columns = config.fields.map((f) => ({
    header: `${f.label}${f.required ? ' *' : ''}`,
    key: f.key,
    width: 22,
  }));

  await exportReport({
    format: 'xlsx',
    title: `EduTrio Bulk Import Template - ${config.title}`,
    reportKey: `template_${config.entity}`,
    columns,
    rows: config.sampleRows,
    school: {
      name: 'School Administration',
      slug: 'bulk-import',
    },
    generatedBy: 'EduTrio Bulk Upload Engine',
  });
}

