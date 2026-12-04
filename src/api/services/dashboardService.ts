import httpClient, { cachedGet } from '../httpClient';
import { CACHE_TTL } from '../cachePolicy';
import {
  DashboardSummaryResponse,
  StaffAttendanceResponse,
  CommunicationBalanceResponse,
  PendingActionsResponse,
  FeeTrendResponse,
  CalendarEvent,
  CreateCalendarEventPayload,
  QuickActionItem,
} from '../../types/dashboard';

/**
 * Extracts payload whether wrapped in { result: ... }, { data: ... }, or direct response.data
 */
function extractData<T>(response: any): T {
  if (!response) throw new Error('No response received from API');
  if (response.data && typeof response.data === 'object') {
    if ('result' in response.data && response.data.result !== undefined) {
      return response.data.result as T;
    }
    if ('data' in response.data && response.data.data !== undefined) {
      return response.data.data as T;
    }
  }
  return response.data as T;
}

function formatShortDateLabel(dateStr: string): string {
  if (!dateStr) return '';
  try {
    const clean = String(dateStr).split('T')[0];
    const parts = clean.split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const d = new Date(year, month, day);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
      }
    }
  } catch {
    // Fallback to raw dateStr when date parsing fails.
  }
  return dateStr;
}

function normalizeFeeTrendResponse(raw: any, days: 7 | 30 = 7): FeeTrendResponse {
  if (!raw) {
    return {
      days,
      range: `${days}d`,
      totalCollected: 0,
      totalDue: 0,
      points: [],
      data: [],
    };
  }

  const rawPoints: any[] =
    raw.points ||
    raw.data ||
    raw.items ||
    raw.records ||
    (Array.isArray(raw) ? raw : []);

  const points = rawPoints.map((pt: any) => {
    const date = String(pt.date || pt.day || '').split('T')[0];
    const collected = Number(pt.collected ?? pt.amount ?? pt.collectedAmount ?? 0);
    const due = Number(pt.due ?? pt.expected ?? pt.dueAmount ?? pt.pending ?? 0);

    return {
      date,
      label: pt.label || formatShortDateLabel(date),
      collected,
      due,
      amount: collected,
      expected: due,
    };
  });

  const totalCollected =
    typeof raw.totalCollected === 'number'
      ? raw.totalCollected
      : points.reduce((acc, p) => acc + (p.collected || 0), 0);

  const totalDue =
    typeof raw.totalDue === 'number'
      ? raw.totalDue
      : points.reduce((acc, p) => acc + (p.due || 0), 0);

  return {
    days,
    range: raw.range || `${days}d`,
    totalCollected,
    totalDue,
    points,
    data: points,
  };
}

function normalizeDashboardSummary(raw: any): DashboardSummaryResponse {
  if (!raw || typeof raw !== 'object') {
    return {
      date: new Date().toISOString().split('T')[0],
      students: { total: 0, active: 0 },
      staff: { total: 0, active: 0 },
      fees: { collectedToday: 0, currency: 'INR' },
      studentAttendance: { percentage: 0, present: 0, total: 0, status: 'not_marked' },
    };
  }

  // Attendance can arrive under "attendance" or "studentAttendance"
  const rawAtt = raw.attendance || raw.studentAttendance || {};
  const percentage = Number(rawAtt.percentage ?? rawAtt.percent ?? 0);
  const studentAttendance: any = {
    ...rawAtt,
    percentage,
    percent: percentage,
    present: Number(rawAtt.present ?? 0),
    total: Number(rawAtt.total ?? 0),
    absent: Number(rawAtt.absent ?? 0),
    late: Number(rawAtt.late ?? 0),
    markedClasses: rawAtt.markedClasses !== undefined ? Number(rawAtt.markedClasses) : undefined,
    totalClasses: rawAtt.totalClasses !== undefined ? Number(rawAtt.totalClasses) : undefined,
    status: rawAtt.status || (percentage > 0 ? 'marked' : 'not_marked'),
    date: rawAtt.date || raw.date,
  };

  // Students
  const rawStudents = raw.students || {};
  const studentsDelta = rawStudents.deltaPercent;
  const studentsTrend =
    rawStudents.trend ||
    (studentsDelta !== undefined && studentsDelta !== null
      ? `${Number(studentsDelta) > 0 ? '+' : ''}${studentsDelta}%`
      : undefined);

  const students: any = {
    ...rawStudents,
    total: Number(rawStudents.total ?? 0),
    active: Number(rawStudents.active ?? rawStudents.total ?? 0),
    newThisMonth: rawStudents.newThisMonth !== undefined ? Number(rawStudents.newThisMonth) : undefined,
    deltaPercent: studentsDelta,
    trend: studentsTrend,
    label:
      rawStudents.label ||
      (rawStudents.active !== undefined
        ? `${rawStudents.active} active students`
        : 'Total students enrolled'),
  };

  // Staff
  const rawStaff = raw.staff || {};
  const staffDelta = rawStaff.deltaPercent;
  const staffTrend =
    rawStaff.trend ||
    (staffDelta !== undefined && staffDelta !== null
      ? `${Number(staffDelta) > 0 ? '+' : ''}${staffDelta}%`
      : undefined);

  const staff: any = {
    ...rawStaff,
    total: Number(rawStaff.total ?? 0),
    active: Number(rawStaff.active ?? rawStaff.total ?? 0),
    onLeaveToday: rawStaff.onLeaveToday !== undefined ? Number(rawStaff.onLeaveToday) : undefined,
    deltaPercent: staffDelta,
    trend: staffTrend,
    label:
      rawStaff.label ||
      (rawStaff.onLeaveToday !== undefined
        ? `${rawStaff.active ?? rawStaff.total} active • ${rawStaff.onLeaveToday} on leave`
        : 'Active staff members'),
  };

  // Fees
  const rawFees = raw.fees || {};
  const fees: any = {
    ...rawFees,
    collectedToday: Number(rawFees.collectedToday ?? 0),
    collectedThisMonth: rawFees.collectedThisMonth !== undefined ? Number(rawFees.collectedThisMonth) : undefined,
    pendingDues: rawFees.pendingDues !== undefined ? Number(rawFees.pendingDues) : undefined,
    currency: rawFees.currency || 'INR',
    label:
      rawFees.label ||
      (rawFees.pendingDues !== undefined
        ? `Pending: ₹ ${new Intl.NumberFormat('en-IN').format(rawFees.pendingDues)}`
        : "Today's collection"),
  };

  const date = String(raw.date || rawAtt.date || new Date().toISOString().split('T')[0]);

  return {
    ...raw,
    date,
    students,
    staff,
    fees,
    studentAttendance,
    attendance: studentAttendance,
  };
}

export const dashboardService = {
  /**
   * GET /api/v1/dashboard/summary
   */
  async getSummary(): Promise<DashboardSummaryResponse> {
    try {
      const res = await cachedGet('/dashboard/summary', { ttlMs: CACHE_TTL.LIST_DATA });
      const raw = extractData<any>(res);
      return normalizeDashboardSummary(raw);
    } catch (err: any) {
      if (err?.status === 404 || err?.response?.status === 404) {
        try {
          const fallbackRes = await httpClient.get('/api/v1/dashboard/summary');
          const raw = extractData<any>(fallbackRes);
          return normalizeDashboardSummary(raw);
        } catch {
          const fallbackRes2 = await httpClient.get('/api/dashboard/summary');
          const raw = extractData<any>(fallbackRes2);
          return normalizeDashboardSummary(raw);
        }
      }
      throw err;
    }
  },

  /**
   * GET /api/dashboard/staff-attendance?date=&limit=5
   */
  async getStaffAttendance(date?: string, limit: number = 5): Promise<StaffAttendanceResponse> {
    const params = new URLSearchParams();
    if (date) params.append('date', date);
    if (limit) params.append('limit', String(limit));

    const res = await httpClient.get(`/api/v1/dashboard/kpis/attendance?${params.toString()}`);
    return extractData<StaffAttendanceResponse>(res);
  },

  /**
   * GET /api/dashboard/communication-balance
   */
  async getCommunicationBalance(): Promise<CommunicationBalanceResponse> {
    const res = await httpClient.get('/api/dashboard/communication-balance');
    return extractData<CommunicationBalanceResponse>(res);
  },

  /**
   * GET /api/dashboard/pending-actions
   */
  async getPendingActions(): Promise<PendingActionsResponse> {
    const res = await httpClient.get('/api/dashboard/pending-actions');
    return extractData<PendingActionsResponse>(res);
  },

  /**
   * GET /api/v1/dashboard/fee-trend?range=7d|30d
   */
  async getFeeTrend(days: 7 | 30 = 7): Promise<FeeTrendResponse> {
    try {
      const range = `${days}d`;
      const res = await httpClient.get('/dashboard/fee-trend', {
        params: { range, days },
      });
      const raw = extractData<any>(res);
      return normalizeFeeTrendResponse(raw, days);
    } catch (err: any) {
      if (err?.status === 404 || err?.response?.status === 404) {
        try {
          const fallbackRes = await httpClient.get(`/api/v1/dashboard/fee-trend?range=${days}d&days=${days}`);
          const raw = extractData<any>(fallbackRes);
          return normalizeFeeTrendResponse(raw, days);
        } catch {
          const fallbackRes2 = await httpClient.get(`/api/dashboard/fee-trend?range=${days}d&days=${days}`);
          const raw = extractData<any>(fallbackRes2);
          return normalizeFeeTrendResponse(raw, days);
        }
      }
      throw err;
    }
  },

  /**
   * GET /api/calendar/events?from=&to=
   */
  async getCalendarEvents(from: string, to: string): Promise<CalendarEvent[]> {
    const res = await httpClient.get(
      `/api/calendar/events?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
    );
    const data = extractData<any>(res);
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.events)) return data.events;
    return [];
  },

  /**
   * GET /api/events/upcoming?days=30&limit=5
   */
  async getUpcomingEvents(days: number = 30, limit: number = 5): Promise<CalendarEvent[]> {
    const res = await httpClient.get(`/api/events/upcoming?days=${days}&limit=${limit}`);
    const data = extractData<any>(res);
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.events)) return data.events;
    return [];
  },

  /**
   * POST /api/calendar/events
   */
  async createCalendarEvent(payload: CreateCalendarEventPayload): Promise<CalendarEvent> {
    const res = await httpClient.post('/api/calendar/events', payload);
    return extractData<CalendarEvent>(res);
  },

  /**
   * GET /api/me/quick-actions
   */
  async getQuickActions(): Promise<QuickActionItem[]> {
    const res = await httpClient.get('/api/me/quick-actions');
    const data = extractData<any>(res);
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.actions)) return data.actions;
    return [];
  },

  /**
   * PATCH /api/dashboard/pending-actions/:id/approve
   */
  async approveAction(id: string): Promise<any> {
    const res = await httpClient.patch(`/api/dashboard/pending-actions/${id}/approve`);
    return extractData<any>(res);
  },

  /**
   * PATCH /api/dashboard/pending-actions/:id/reject
   */
  async rejectAction(id: string): Promise<any> {
    const res = await httpClient.patch(`/api/dashboard/pending-actions/${id}/reject`);
    return extractData<any>(res);
  },

  /**
   * GET /api/dashboard/morning-operations
   */
  async getMorningOperations(): Promise<any> {
    const res = await httpClient.get('/api/dashboard/morning-operations');
    return extractData<any>(res);
  },

  /**
   * POST /api/timetable/substitutions
   */
  async assignSubstitute(payload: { date: string; entryId: string; substituteTeacherId: string; reason?: string }): Promise<any> {
    const res = await httpClient.post('/api/timetable/substitutions', payload);
    return extractData<any>(res);
  },
};

export default dashboardService;
