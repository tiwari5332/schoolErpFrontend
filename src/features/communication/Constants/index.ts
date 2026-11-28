export type AudienceRole = 'All' | 'Parents' | 'Teachers' | 'Students';
export type CommunicationChannel = 'Email' | 'SMS' | 'WhatsApp';

export interface EventCategory {
  id: string;
  name: string;
  color: 'cyan' | 'indigo' | 'emerald' | 'amber' | 'rose' | 'purple';
  description?: string;
  isDefault?: boolean;
}

export const DEFAULT_EVENT_CATEGORIES: EventCategory[] = [
  { id: 'CAT1', name: 'PTM', color: 'indigo', description: 'Parent-Teacher Meetings & Consultations', isDefault: true },
  { id: 'CAT2', name: 'Staff Meeting', color: 'purple', description: 'Staff Alignment, Department & Curriculum Meetings', isDefault: true },
  { id: 'CAT3', name: 'General', color: 'cyan', description: 'General School Events & Assemblies', isDefault: true },
  { id: 'CAT4', name: 'Sports & Cultural', color: 'emerald', description: 'Sports Tournaments, Arts & Cultural Festivities', isDefault: false },
];

export interface Announcement {
  id: string;
  title: string;
  message: string;
  targetAudience: AudienceRole;
  targetClass?: string; // Optional: specific grade/class, 'All' if not specified
  channels: CommunicationChannel[];
  sentAt: string;
  sentBy: string;
}

export interface Meeting {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  type: string; // PTM, Staff Meeting, General or custom category name
  participants: AudienceRole;
  link?: string; // e.g., Zoom/Meet link
  location?: string;
  organizer: string;
}

export interface AnnouncementTemplate {
  id: string;
  name: string;
  title: string;
  body: string;
  defaultChannels: CommunicationChannel[];
}

export const COMMUNICATION_TEMPLATES: AnnouncementTemplate[] = [
  {
    id: 'TPL1',
    name: 'Unexpected Holiday (Weather)',
    title: 'URGENT: School Closure Due to Weather',
    body: 'Dear Parents/Guardians, due to severe weather conditions, the school will remain closed tomorrow. Please stay safe. We will update you on further developments.',
    defaultChannels: ['Email']
  },
  {
    id: 'TPL2',
    name: 'Fee Reminder',
    title: 'Reminder: Upcoming Fee Deadline',
    body: 'Dear Parents, this is a gentle reminder that the term fee deadline is approaching. Please ensure payments are made to avoid late fees. Ignore if already paid.',
    defaultChannels: ['Email']
  },
  {
    id: 'TPL3',
    name: 'Exam Schedule Release',
    title: 'Mid-Term Examination Schedule Released',
    body: 'Dear Students and Parents, the timetable for the upcoming mid-term examinations has been published on the portal. Best of luck with preparations!',
    defaultChannels: ['Email']
  }
];

export const MOCK_ANNOUNCEMENTS: Announcement[] = [];

export const MOCK_MEETINGS: Meeting[] = [];
