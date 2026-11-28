import ExcelJS from 'exceljs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';

export interface ExportColumn {
  header: string;
  key: string;
  width?: number; // approx char width
  align?: 'left' | 'center' | 'right';
  type?: 'text' | 'number' | 'currency' | 'date';
}

export interface ExportReportOptions {
  format: 'xlsx' | 'pdf' | 'csv';
  title: string;
  reportKey: string;
  filtersApplied?: Record<string, string>;
  columns: ExportColumn[];
  rows: Record<string, any>[];
  totals?: Record<string, number | string>;
  school?: {
    name: string;
    slug?: string;
    affiliationNo?: string;
    address?: string;
    logoUrl?: string;
  };
  generatedBy?: string;
}

export async function exportReport(options: ExportReportOptions): Promise<void> {
  const {
    format: exportFormat,
    title,
    reportKey,
    filtersApplied = {},
    columns,
    rows,
    totals,
    school = {
      name: 'School Administration',
      slug: 'school-report',
    },
    generatedBy = 'Administrator',
  } = options;

  const schoolSlug = school.slug || school.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const timestamp = format(new Date(), 'yyyyMMdd-HHmm');
  const baseFilename = `${schoolSlug}_${reportKey}_${timestamp}`;

  switch (exportFormat) {
    case 'xlsx':
      await exportToXlsx(options, baseFilename);
      break;
    case 'pdf':
      await exportToPdf(options, baseFilename);
      break;
    case 'csv':
      exportToCsv(options, baseFilename);
      break;
  }
}

async function exportToXlsx(options: ExportReportOptions, filename: string): Promise<void> {
  const { title, filtersApplied = {}, columns, rows, totals, school, generatedBy } = options;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = generatedBy || 'EduTrio ERP';
  workbook.created = new Date();

  const sheetName = title.slice(0, 31).replace(/[\\/*?:[\]]/g, '');
  const worksheet = workbook.addWorksheet(sheetName, {
    views: [{ state: 'frozen', xSplit: 0, ySplit: 5 }],
  });

  // 1. School Header Row
  worksheet.mergeCells(1, 1, 1, columns.length);
  const titleRow = worksheet.getCell(1, 1);
  titleRow.value = (school?.name || 'School Administration').toUpperCase();
  titleRow.font = { bold: true, size: 14, color: { argb: 'FF1E293B' } };
  titleRow.alignment = { horizontal: 'center', vertical: 'middle' };
  worksheet.getRow(1).height = 28;

  // 2. Report Title & Meta
  worksheet.mergeCells(2, 1, 2, columns.length);
  const subRow = worksheet.getCell(2, 1);
  const filterDesc = Object.entries(filtersApplied)
    .filter(([_, v]) => Boolean(v))
    .map(([k, v]) => `${k}: ${v}`)
    .join(' | ');
  subRow.value = `${title} ${filterDesc ? `(${filterDesc})` : ''} — Generated: ${format(new Date(), 'dd-MMM-yyyy HH:mm')}`;
  subRow.font = { italic: true, size: 10, color: { argb: 'FF64748B' } };
  subRow.alignment = { horizontal: 'center', vertical: 'middle' };
  worksheet.getRow(2).height = 20;

  // Blank row
  worksheet.getRow(3).height = 8;

  // 4. Column Headers
  const headerRow = worksheet.getRow(4);
  columns.forEach((col, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = col.header;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF4F46E5' }, // Indigo-600
    };
    cell.alignment = {
      horizontal: col.align || (col.type === 'number' || col.type === 'currency' ? 'right' : 'left'),
      vertical: 'middle',
    };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      bottom: { style: 'medium', color: { argb: 'FF312E81' } },
    };
  });
  headerRow.height = 26;

  // 5. Data Rows
  let currentRowIdx = 5;
  rows.forEach((row, rIdx) => {
    const r = worksheet.getRow(currentRowIdx);
    columns.forEach((col, cIdx) => {
      const cell = r.getCell(cIdx + 1);
      const val = row[col.key];

      if (col.type === 'currency' && typeof val === 'number') {
        cell.value = val;
        cell.numFmt = '₹#,##0.00';
      } else if (col.type === 'number' && typeof val === 'number') {
        cell.value = val;
        cell.numFmt = '#,##0';
      } else {
        cell.value = val !== undefined && val !== null ? String(val) : '—';
      }

      cell.alignment = {
        horizontal: col.align || (col.type === 'number' || col.type === 'currency' ? 'right' : 'left'),
        vertical: 'middle',
      };

      if (rIdx % 2 === 1) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF8FAFC' },
        };
      }

      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFF1F5F9' } },
      };
    });
    r.height = 20;
    currentRowIdx++;
  });

  // 6. Totals Row
  if (totals && Object.keys(totals).length > 0) {
    const totRow = worksheet.getRow(currentRowIdx);
    columns.forEach((col, cIdx) => {
      const cell = totRow.getCell(cIdx + 1);
      const val = totals[col.key];
      if (cIdx === 0 && !val) {
        cell.value = 'Total';
      } else if (val !== undefined && val !== null) {
        if (col.type === 'currency' && typeof val === 'number') {
          cell.value = val;
          cell.numFmt = '₹#,##0.00';
        } else if (col.type === 'number' && typeof val === 'number') {
          cell.value = val;
          cell.numFmt = '#,##0';
        } else {
          cell.value = String(val);
        }
      }
      cell.font = { bold: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF94A3B8' } },
        bottom: { style: 'double', color: { argb: 'FF1E293B' } },
      };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF1F5F9' },
      };
      cell.alignment = {
        horizontal: col.align || (col.type === 'number' || col.type === 'currency' ? 'right' : 'left'),
        vertical: 'middle',
      };
    });
    totRow.height = 24;
  }

  // Auto-fit column widths
  worksheet.columns.forEach((col, idx) => {
    const definedWidth = columns[idx]?.width;
    col.width = definedWidth ? Math.max(definedWidth, 12) : 16;
  });

  // Enable AutoFilter
  worksheet.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: 4, column: columns.length },
  };

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${filename}.xlsx`);
}

async function exportToPdf(options: ExportReportOptions, filename: string): Promise<void> {
  const { title, filtersApplied = {}, columns, rows, totals, school, generatedBy } = options;
  const orientation = columns.length > 6 ? 'landscape' : 'portrait';
  const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' });

  // School Header
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text(school?.name || 'School Administration', 14, 15);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  if (school?.address) {
    doc.text(school.address, 14, 20);
  }

  // Title & Timestamp
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(79, 70, 229);
  doc.text(title, 14, 28);

  const filterStr = Object.entries(filtersApplied)
    .filter(([_, v]) => Boolean(v))
    .map(([k, v]) => `${k}: ${v}`)
    .join(' | ');

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Filters: ${filterStr || 'None'} | Generated: ${format(new Date(), 'dd-MMM-yyyy HH:mm')} by ${generatedBy || 'Admin'}`,
    14,
    33
  );

  const tableHead = [columns.map((c) => c.header)];
  const tableBody = rows.map((r) =>
    columns.map((c) => {
      const val = r[c.key];
      if (c.type === 'currency' && typeof val === 'number') {
        return `₹${val.toLocaleString('en-IN')}`;
      }
      return val !== undefined && val !== null ? String(val) : '—';
    })
  );

  if (totals && Object.keys(totals).length > 0) {
    const totRow = columns.map((c, i) => {
      const v = totals[c.key];
      if (i === 0 && !v) return 'Total';
      if (v === undefined || v === null) return '';
      if (c.type === 'currency' && typeof v === 'number') return `₹${v.toLocaleString('en-IN')}`;
      return String(v);
    });
    tableBody.push(totRow);
  }

  autoTable(doc, {
    startY: 37,
    head: tableHead,
    body: tableBody,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2.5,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [79, 70, 229],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: columns.reduce((acc, col, idx) => {
      if (col.align || col.type === 'number' || col.type === 'currency') {
        acc[idx] = { halign: col.align || 'right' };
      }
      return acc;
    }, {} as Record<number, any>),
    didDrawPage: (data) => {
      // Footer page numbering
      const pageCount = (doc.internal as any).getNumberOfPages ? (doc.internal as any).getNumberOfPages() : (doc as any).internal.pages.length - 1;
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      const pageStr = `Page ${data.pageNumber} of ${pageCount}`;
      const pageWidth = doc.internal.pageSize.width;
      const pageHeight = doc.internal.pageSize.height;
      doc.text(pageStr, pageWidth - 30, pageHeight - 10);
      doc.text('Confidential - Generated from EduTrio ERP', 14, pageHeight - 10);
    },
  });

  doc.save(`${filename}.pdf`);
}

function exportToCsv(options: ExportReportOptions, filename: string): void {
  const { columns, rows, totals } = options;

  const headerLine = columns.map((c) => `"${c.header.replace(/"/g, '""')}"`).join(',');
  const rowLines = rows.map((r) =>
    columns
      .map((c) => {
        const val = r[c.key];
        const str = val !== undefined && val !== null ? String(val) : '';
        return `"${str.replace(/"/g, '""')}"`;
      })
      .join(',')
  );

  if (totals && Object.keys(totals).length > 0) {
    const totLine = columns
      .map((c, i) => {
        const v = totals[c.key];
        if (i === 0 && !v) return '"Total"';
        const str = v !== undefined && v !== null ? String(v) : '';
        return `"${str.replace(/"/g, '""')}"`;
      })
      .join(',');
    rowLines.push(totLine);
  }

  // Prepend UTF-8 BOM so Excel opens it with proper encoding
  const csvContent = '\uFEFF' + [headerLine, ...rowLines].join('\r\n');
  triggerDownload(new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }), `${filename}.csv`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

