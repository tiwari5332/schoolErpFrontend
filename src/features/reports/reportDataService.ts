import httpClient from '@/api/httpClient';
import { CACHE_TTL } from '@/api/cachePolicy';
import { getCacheScopeKey } from '@/api/queryKeys';
import { REPORT_CATALOG, ReportDefinition } from './reportCatalogData';

const reportCache = new Map<string, { data: ReportGeneratedData; expiresAt: number }>();

export interface ReportGeneratedData {
  columns: ReportDefinition['columns'];
  rows: Record<string, any>[];
  totals?: Record<string, number | string>;
  stats: {
    totalRecords: number;
    primaryMetricLabel: string;
    primaryMetricValue: string;
    secondaryMetricLabel: string;
    secondaryMetricValue: string;
  };
}

export async function fetchReportData(
  reportId: string,
  filters: Record<string, string>
): Promise<ReportGeneratedData> {
  const report = REPORT_CATALOG.find((r) => r.id === reportId) || REPORT_CATALOG[0];
  const cacheKey = `${getCacheScopeKey()}:${report.key}:${JSON.stringify(filters || {})}`;
  const cached = reportCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }
  try {
    const res = await httpClient.post<any>(`/api/reports/${report.key}/data`, {
      filters,
      page: 1,
      pageSize: 200,
    });
    const data = res.data?.data || res.data;
    const rows = Array.isArray(data?.rows) ? data.rows : [];
    const stats = data?.stats || {
      totalRecords: rows.length,
      primaryMetricLabel: 'Total Records',
      primaryMetricValue: String(rows.length),
      secondaryMetricLabel: 'Module',
      secondaryMetricValue: report.module,
    };

    const result: ReportGeneratedData = {
      columns: report.columns,
      rows,
      totals: data?.totals,
      stats,
    };
    reportCache.set(cacheKey, { data: result, expiresAt: Date.now() + CACHE_TTL.VOLATILE_DATA });
    return result;
  } catch (e) {
    console.error('[fetchReportData] Failed to run report', e);
    return {
      columns: report.columns,
      rows: [],
      stats: {
        totalRecords: 0,
        primaryMetricLabel: 'Total Records',
        primaryMetricValue: '0',
        secondaryMetricLabel: 'Status',
        secondaryMetricValue: 'Error loading report',
      },
    };
  }
}

// Keep synchronous fallback export name cleanly if anything else imports it
export function generateReportData(reportId: string, _filters: Record<string, string>): ReportGeneratedData {
  const report = REPORT_CATALOG.find((r) => r.id === reportId) || REPORT_CATALOG[0];
  return {
    columns: report.columns,
    rows: [],
    stats: {
      totalRecords: 0,
      primaryMetricLabel: 'Total Records',
      primaryMetricValue: '0',
      secondaryMetricLabel: 'Status',
      secondaryMetricValue: 'Use live API',
    },
  };
}
