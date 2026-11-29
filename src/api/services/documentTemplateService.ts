import httpClient, { cachedGet, invalidateHttpCache } from '../httpClient';
import { CACHE_TTL } from '../cachePolicy';

export type DocumentType = 'FEE_RECEIPT' | 'TRANSFER_CERTIFICATE' | 'REPORT_CARD' | 'ID_CARD';
export type TemplateStyle = 'CLASSIC' | 'MODERN' | 'MINIMAL';

export interface DocumentTemplateDTO {
  id: string;
  tenantId: string;
  docType: DocumentType;
  name: string;
  layoutStyle: TemplateStyle;
  accentColor: string;
  headerTitle: string;
  headerSubtitle: string;
  footerNote: string;
  showWatermark: boolean;
  showSignatures: boolean;
  isDefault: boolean;
  isSystem: boolean;
  createdAt: string;
}

export const documentTemplateService = {
  async getTemplates(docType?: DocumentType): Promise<DocumentTemplateDTO[]> {
    const res = await cachedGet<any>('/api/documents/templates', {
      params: docType ? { docType } : undefined,
      ttlMs: CACHE_TTL.SCHOOL_CONFIG,
    });
    return res.data?.data?.items || res.data?.items || [];
  },

  async createTemplate(payload: {
    docType: DocumentType;
    name: string;
    layoutStyle: TemplateStyle;
    accentColor: string;
    headerTitle?: string;
    headerSubtitle?: string;
    footerNote?: string;
    showWatermark?: boolean;
    showSignatures?: boolean;
    isDefault?: boolean;
  }): Promise<DocumentTemplateDTO> {
    const res = await httpClient.post<any>('/api/documents/templates', payload);
    invalidateHttpCache('/api/documents/templates');
    return res.data?.data || res.data;
  },

  async activateTemplate(templateId: string): Promise<DocumentTemplateDTO> {
    const res = await httpClient.post<any>(`/api/documents/templates/${templateId}/activate`);
    invalidateHttpCache('/api/documents/templates');
    return res.data?.data || res.data;
  },

  async deleteTemplate(templateId: string): Promise<void> {
    await httpClient.delete(`/api/documents/templates/${templateId}`);
  },

  async downloadPdf(
    url: string,
    fallbackFilename: string,
    params?: Record<string, string | number | undefined>,
  ): Promise<void> {
    const cleanParams: Record<string, string | number> = {};
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== '') cleanParams[k] = v;
      });
    }

    const res = await httpClient.get(url, {
      params: cleanParams,
      responseType: 'blob',
    });

    const contentDisposition = res.headers?.['content-disposition'] as string | undefined;
    let fileName = fallbackFilename;
    if (contentDisposition) {
      const match = contentDisposition.match(/filename="?([^"]+)"?/i);
      if (match && match[1]) fileName = match[1];
    }

    const blob = new Blob([res.data], { type: 'application/pdf' });
    const objectUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1500);
  },

  // ─── PDF Download helpers ──────────────────────────────

  async downloadFeeReceiptPdf(studentId: string, opts?: { paymentId?: string; templateId?: string; receiptNo?: string }) {
    const name = `Fee_Receipt_${(opts?.receiptNo || studentId).replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
    await this.downloadPdf(`/api/documents/pdf/fee-receipt/${studentId}`, name, {
      paymentId: opts?.paymentId,
      templateId: opts?.templateId,
    });
  },

  async downloadTcPdf(
    studentId: string,
    opts?: { certType?: 'TC' | 'BONAFIDE'; reason?: string; tcNumber?: string; templateId?: string },
  ) {
    const name = `${opts?.certType || 'TC'}_${(opts?.tcNumber || studentId).replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
    await this.downloadPdf(`/api/documents/pdf/tc/${studentId}`, name, {
      certType: opts?.certType,
      reason: opts?.reason,
      tcNumber: opts?.tcNumber,
      templateId: opts?.templateId,
    });
  },

  async downloadReportCardPdf(
    studentId: string,
    opts?: { examId?: string; templateId?: string; math?: number; science?: number; english?: number },
  ) {
    const name = `Report_Card_${studentId.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
    await this.downloadPdf(`/api/documents/pdf/report-card/${studentId}`, name, {
      examId: opts?.examId,
      templateId: opts?.templateId,
      math: opts?.math,
      science: opts?.science,
      english: opts?.english,
    });
  },

  async downloadIdCardPdf(studentId: string, opts?: { templateId?: string }) {
    const name = `ID_Card_${studentId.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
    await this.downloadPdf(`/api/documents/pdf/id-card/${studentId}`, name, {
      templateId: opts?.templateId,
    });
  },

  async downloadStaffIdCardPdf(staffId: string, opts?: { templateId?: string }) {
    const name = `Staff_ID_Card_${staffId.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
    await this.downloadPdf(`/api/documents/pdf/staff-id-card/${staffId}`, name, {
      templateId: opts?.templateId,
    });
  },

  // ─── Email Document helpers ────────────────────────────

  async emailFeeReceiptPdf(
    studentId: string,
    opts?: { paymentId?: string; templateId?: string; toEmail?: string },
  ): Promise<{ sent: boolean; to: string; error?: string }> {
    const res = await httpClient.post<any>(`/api/documents/email/fee-receipt/${studentId}`, {
      paymentId: opts?.paymentId,
      templateId: opts?.templateId,
      toEmail: opts?.toEmail,
    });
    return res.data?.data || res.data;
  },

  async emailTcPdf(
    studentId: string,
    opts?: { certType?: 'TC' | 'BONAFIDE'; reason?: string; tcNumber?: string; templateId?: string; toEmail?: string },
  ): Promise<{ sent: boolean; to: string; error?: string }> {
    const res = await httpClient.post<any>(`/api/documents/email/tc/${studentId}`, {
      certType: opts?.certType,
      reason: opts?.reason,
      tcNumber: opts?.tcNumber,
      templateId: opts?.templateId,
      toEmail: opts?.toEmail,
    });
    return res.data?.data || res.data;
  },

  async emailReportCardPdf(
    studentId: string,
    opts?: { examId?: string; templateId?: string; toEmail?: string; math?: number; science?: number; english?: number },
  ): Promise<{ sent: boolean; to: string; error?: string }> {
    const res = await httpClient.post<any>(`/api/documents/email/report-card/${studentId}`, {
      examId: opts?.examId,
      templateId: opts?.templateId,
      toEmail: opts?.toEmail,
      math: opts?.math,
      science: opts?.science,
      english: opts?.english,
    });
    return res.data?.data || res.data;
  },

  async emailIdCardPdf(
    studentId: string,
    opts?: { templateId?: string; toEmail?: string },
  ): Promise<{ sent: boolean; to: string; error?: string }> {
    const res = await httpClient.post<any>(`/api/documents/email/id-card/${studentId}`, {
      templateId: opts?.templateId,
      toEmail: opts?.toEmail,
    });
    return res.data?.data || res.data;
  },

  async emailStaffIdCardPdf(
    staffId: string,
    opts?: { templateId?: string; toEmail?: string },
  ): Promise<{ sent: boolean; to: string; error?: string }> {
    const res = await httpClient.post<any>(`/api/documents/email/staff-id-card/${staffId}`, {
      templateId: opts?.templateId,
      toEmail: opts?.toEmail,
    });
    return res.data?.data || res.data;
  },
};

export default documentTemplateService;
