import httpClient, { cachedGet } from '../../../api/httpClient';
import { CACHE_TTL } from '../../../api/cachePolicy';
import { syncAfterMutation } from '../../../api/crossModuleSync';
import {
  Announcement,
  Meeting,
  AnnouncementTemplate,
  COMMUNICATION_TEMPLATES,
  EventCategory,
  DEFAULT_EVENT_CATEGORIES,
} from '../Constants';

function mapAudienceToApi(aud?: string): 'ALL' | 'STUDENTS' | 'STAFF' | 'PARENTS' | 'CLASS' {
  const a = String(aud || 'ALL').toUpperCase();
  if (a.includes('STUDENT')) return 'STUDENTS';
  if (a.includes('STAFF') || a.includes('TEACHER')) return 'STAFF';
  if (a.includes('PARENT')) return 'PARENTS';
  if (a.includes('CLASS')) return 'CLASS';
  return 'ALL';
}

function mapChannelsToApi(channels?: string[]): Array<'EMAIL' | 'SMS' | 'WHATSAPP' | 'IN_APP'> {
  if (!Array.isArray(channels) || channels.length === 0) return ['EMAIL'];
  const mapped: Array<'EMAIL' | 'SMS' | 'WHATSAPP' | 'IN_APP'> = [];
  for (const ch of channels) {
    const up = String(ch).toUpperCase();
    if (up.includes('SMS')) mapped.push('SMS');
    else if (up.includes('WHATSAPP')) mapped.push('WHATSAPP');
    else if (up.includes('EMAIL')) mapped.push('EMAIL');
  }
  return mapped.length > 0 ? Array.from(new Set(mapped)) : ['EMAIL'];
}

function mapChannelsFromApi(channels?: string[]): Array<'Email' | 'SMS' | 'WhatsApp'> {
  if (!Array.isArray(channels) || channels.length === 0) return ['Email'];
  const mapped: Array<'Email' | 'SMS' | 'WhatsApp'> = [];
  for (const ch of channels) {
    const up = String(ch).toUpperCase();
    if (up === 'SMS') mapped.push('SMS');
    else if (up === 'WHATSAPP') mapped.push('WhatsApp');
    else if (up === 'EMAIL') mapped.push('Email');
  }
  return mapped.length > 0 ? Array.from(new Set(mapped)) : ['Email'];
}

export interface ChannelSettings {
  emailEnabled: boolean;
  smsEnabled: boolean;
  whatsappEnabled: boolean;
}

export const CommunicationApi = {
  getEventCategories: async (): Promise<EventCategory[]> => {
    return [...DEFAULT_EVENT_CATEGORIES];
  },

  saveEventCategory: async (category: Partial<EventCategory>): Promise<EventCategory> => {
    return {
      id: category.id || `CAT${Date.now()}`,
      name: category.name || 'Custom Event',
      color: category.color || 'cyan',
      description: category.description || '',
      isDefault: false,
    };
  },

  deleteEventCategory: async (_categoryId: string): Promise<boolean> => true,

  getAnnouncements: async (): Promise<Announcement[]> => {
    const res = await cachedGet<any>('/api/communication/notices', {
      params: { pageSize: 100 },
      ttlMs: CACHE_TTL.VOLATILE_DATA,
    });
    const items = res.data?.data?.items || res.data?.items || [];
    if (!Array.isArray(items)) return [];
    return items.map((item: any) => ({
      id: String(item.id),
      title: item.title || 'Notice',
      message: item.body || item.message || '',
      targetAudience: (item.targetAudience || 'All') as any,
      targetClass: Array.isArray(item.targetClassIds) && item.targetClassIds.length > 0 ? item.targetClassIds.join(', ') : 'All',
      channels: mapChannelsFromApi(item.channels),
      sentAt: item.sentAt || item.createdAt || new Date().toISOString(),
      sentBy: item.sentBy || 'Admin',
    }));
  },

  sendAnnouncement: async (announcement: Partial<Announcement>): Promise<Announcement> => {
    const res = await httpClient.post<any>('/api/communication/notices', {
      title: announcement.title || 'School Notice',
      body: announcement.message || 'Please see notice details.',
      targetAudience: mapAudienceToApi(announcement.targetAudience),
      channels: mapChannelsToApi(announcement.channels),
    });
    const item = res.data?.data || res.data;
    syncAfterMutation('COMMUNICATION');
    return {
      id: String(item.id || Date.now()),
      title: item.title || announcement.title || '',
      message: item.body || announcement.message || '',
      targetAudience: (item.targetAudience || announcement.targetAudience || 'All') as any,
      targetClass: announcement.targetClass || 'All',
      channels: mapChannelsFromApi(item.channels || announcement.channels),
      sentAt: item.sentAt || new Date().toISOString(),
      sentBy: item.sentBy || 'Admin',
    };
  },

  getMeetings: async (): Promise<Meeting[]> => {
    const res = await httpClient.get<any>('/api/calendar/events');
    const items = res.data?.data?.items || res.data?.items || res.data?.data || [];
    if (!Array.isArray(items)) return [];
    return items.map((ev: any) => ({
      id: String(ev.id),
      title: ev.title || 'School Event',
      date: ev.startDate || '',
      startTime: '10:00 AM',
      endTime: '11:00 AM',
      type: (ev.type || 'General') as any,
      participants: ev.targetAudience || 'All',
      location: ev.location || 'School Campus',
      organizer: 'Administration',
    }));
  },

  scheduleMeeting: async (meeting: Partial<Meeting>): Promise<Meeting> => {
    const date = meeting.date || new Date().toISOString().split('T')[0];
    const res = await httpClient.post<any>('/api/calendar/events', {
      title: meeting.title || 'Scheduled Meeting',
      description: [meeting.participants ? `Participants: ${meeting.participants}` : '', meeting.location ? `Location: ${meeting.location}` : '']
        .filter(Boolean)
        .join(' | '),
      startDate: date,
      endDate: date,
      type: meeting.type === 'PTA' || meeting.type === 'Staff' ? 'MEETING' : 'EVENT',
      audience: 'ALL',
      startTime: meeting.startTime || null,
      endTime: meeting.endTime || null,
    });
    const ev = res.data?.data || res.data;
    return {
      id: String(ev.id || Date.now()),
      title: ev.title || meeting.title || '',
      date: ev.startDate || date,
      startTime: meeting.startTime || '10:00',
      endTime: meeting.endTime || '11:00',
      type: meeting.type || 'General',
      participants: meeting.participants || 'All',
      location: ev.location || meeting.location,
      organizer: 'Admin',
    };
  },

  getTemplates: async (): Promise<AnnouncementTemplate[]> => {
    const res = await httpClient.get<any>('/api/communication/templates');
    const items = res.data?.data?.items || res.data?.items || [];
    if (!Array.isArray(items) || items.length === 0) return [...COMMUNICATION_TEMPLATES];
    return items.map((t: any) => ({
      id: String(t.id),
      name: t.name || 'Template',
      title: t.name || '',
      body: t.content || t.body || '',
      defaultChannels: mapChannelsFromApi(t.channel ? [t.channel] : ['EMAIL']),
    }));
  },

  getChannelSettings: async (): Promise<ChannelSettings> => {
    try {
      const { useSchoolStore } = await import('@/store');
      const pref = await useSchoolStore.getState().fetchSchoolPreferencesOnce();
      return {
        emailEnabled: pref?.emailEnabled !== undefined ? Boolean(pref.emailEnabled) : true,
        smsEnabled: pref?.smsEnabled !== undefined ? Boolean(pref.smsEnabled) : false,
        whatsappEnabled: pref?.whatsappEnabled !== undefined ? Boolean(pref.whatsappEnabled) : false,
      };
    } catch {
      return { emailEnabled: true, smsEnabled: false, whatsappEnabled: false };
    }
  },

  createTemplate: async (template: Partial<AnnouncementTemplate>): Promise<AnnouncementTemplate> => {
    const id = template.id || `tpl_${Date.now()}`;
    const apiChannels = mapChannelsToApi(template.defaultChannels);
    const res = await httpClient.put<any>(`/api/communication/templates/${id}`, {
      name: template.name || 'Custom Template',
      channel: apiChannels[0] || 'EMAIL',
      content: template.body || template.title || 'Template body',
      variables: [],
    });
    const t = res.data?.data || res.data;
    return {
      id: String(t.id || id),
      name: t.name || template.name || '',
      title: template.title || t.name || '',
      body: t.content || template.body || '',
      defaultChannels: mapChannelsFromApi(t.channel ? [t.channel] : template.defaultChannels),
    };
  },
};
