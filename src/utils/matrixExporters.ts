import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Packer,
  PageNumber,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { MatrixQuadrantId, ThinkingMatrixEntry } from '../types/mitraKita';
import { formatDateID, getTodayISO } from './formatters';

export interface MappedProgramMatrixItem {
  programId: string;
  kodeProgram: string;
  namaProgram: string;
  namaSekolah: string;
  areaPm: string;
  partnerNames: string[];
  activityCount: number;
  completedActivities: number;
  totalParticipants: number;
  evidenceCount: number;
  avgEvaluationScore: number | null;
  skorKeterlibatan: number;
  skorDampakMurid: number;
  kuadran: MatrixQuadrantId;
  alasanPemetaan: string;
  saranPembinaan: string;
}

export interface MatrixExportPayload {
  schoolScope: string;
  tahunAjaran: string;
  namaPengawas: string;
  nipPengawas: string;
  mappedPrograms: MappedProgramMatrixItem[];
  worksheets: ThinkingMatrixEntry[];
}

export const QUADRANT_LABELS: Record<
  MatrixQuadrantId,
  {
    title: string;
    shortTitle: string;
    actionTag: string;
    summary: string;
  }
> = {
  TRANSFORMATIF: {
    title: 'Kuadran I — Kemitraan Transformatif',
    shortTitle: 'Transformatif',
    actionTag: 'Pertahankan & Replikasi',
    summary:
      'Keterlibatan mitra tinggi dan berdampak langsung pada kompetensi/karakter murid.',
  },
  POTENSIAL: {
    title: 'Kuadran II — Kemitraan Seremonial / Potensial',
    shortTitle: 'Potensial / Seremonial',
    actionTag: 'Perdalam ke Proses Belajar',
    summary:
      'Mitra sudah aktif atau hadir, namun perannya belum menyentuh pengalaman belajar murid secara terukur.',
  },
  INSIDENTAL: {
    title: 'Kuadran III — Kemitraan Insidental',
    shortTitle: 'Insidental',
    actionTag: 'Perkuat Keberlanjutan & RKAS',
    summary:
      'Dampak mulai terasa pada murid, tetapi keterlibatan mitra belum rutin atau belum terikat dalam RKT/RKAS.',
  },
  ADMINISTRATIF: {
    title: 'Kuadran IV — Kemitraan Administratif / Pasif',
    shortTitle: 'Administratif / Pasif',
    actionTag: 'Evaluasi & Aktivasi Ulang',
    summary:
      'Tercatat secara administratif, namun minim pelaksanaan kegiatan, bukti, dan dampak terukur.',
  },
};

function sanitizeSlug(str: string): string {
  return str
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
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

export function exportThinkingMatrixToPdf(payload: MatrixExportPayload): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const today = getTodayISO();

  // Header Banner
  doc.setFillColor(20, 83, 45);
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text('MATRIKS BERPIKIR KEMITRAAN NYATA — MITRA KITA', marginX, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Cakupan: ${payload.schoolScope} · Tahun Ajaran ${payload.tahunAjaran || '2026/2027'} · Dicetak: ${formatDateID(today)}`,
    marginX,
    18
  );

  let y = 32;

  // Section 1: Ringkasan 4 Kuadran Program
  doc.setTextColor(20, 34, 27);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Peta 4 Kuadran Program Kemitraan Nyata (Otomatis dari Data Aktual)', marginX, y);
  y += 4;

  const progRows = payload.mappedPrograms.map((item, idx) => [
    String(idx + 1),
    item.namaSekolah || '-',
    `${item.kodeProgram ? `${item.kodeProgram} — ` : ''}${item.namaProgram}`,
    item.areaPm,
    `${item.skorKeterlibatan}/4`,
    `${item.skorDampakMurid}/4`,
    `${QUADRANT_LABELS[item.kuadran].shortTitle}\n(${QUADRANT_LABELS[item.kuadran].actionTag})`,
    item.saranPembinaan,
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [
      [
        'No',
        'Sekolah',
        'Program Kemitraan',
        'Area PM',
        'Libat',
        'Dampak',
        'Kuadran',
        'Arah Pembinaan Pengawas',
      ],
    ],
    body:
      progRows.length > 0
        ? progRows
        : [['-', '-', 'Belum ada program kemitraan pada cakupan ini', '-', '-', '-', '-', '-']],
    styles: {
      fontSize: 8,
      cellPadding: 2.2,
      textColor: [20, 34, 27],
      valign: 'top',
    },
    headStyles: {
      fillColor: [20, 83, 45],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [246, 250, 247],
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 34 },
      2: { cellWidth: 46 },
      3: { cellWidth: 28 },
      4: { cellWidth: 14, halign: 'center' },
      5: { cellWidth: 15, halign: 'center' },
      6: { cellWidth: 36 },
    },
  });

  const lastY = (doc as unknown as { lastAutoTable?: { finalY?: number } })
    .lastAutoTable?.finalY;
  y = (lastY ?? y + 30) + 10;

  if (y > pageHeight - 55) {
    doc.addPage();
    y = 18;
  }

  // Section 2: Lembar Kerja 5 Langkah Berpikir Kemitraan Nyata
  doc.setTextColor(20, 34, 27);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('2. Lembar Kerja Alur Berpikir Kemitraan Nyata (5 Langkah Kritis)', marginX, y);
  y += 4;

  const wsRows = payload.worksheets.map((w, idx) => [
    String(idx + 1),
    `${w.judulMatriks}\n${w.namaSekolah}\n(${QUADRANT_LABELS[w.kuadran].shortTitle} · ${w.skorKeterlibatan}/4 & ${w.skorDampakMurid}/4)`,
    w.kebutuhanNyata || '-',
    w.asetMitra || '-',
    w.aksiPembelajaran || '-',
    w.buktiDampak || '-',
    `${w.keberlanjutanRkas || '-'}${
      w.tindakLanjutPengawas ? `\n\nCatatan Pengawas: ${w.tindakLanjutPengawas}` : ''
    }`,
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [
      [
        'No',
        'Judul & Posisi Kuadran',
        '1. Kebutuhan Nyata Sekolah',
        '2. Aset & Mitra Relevan',
        '3. Aksi Nyata Pembelajaran',
        '4. Bukti Dampak Murid',
        '5. Keberlanjutan RKAS & Pembinaan',
      ],
    ],
    body:
      wsRows.length > 0
        ? wsRows
        : [
            [
              '-',
              'Belum ada lembar kerja Matriks Berpikir yang disimpan',
              '-',
              '-',
              '-',
              '-',
              '-',
            ],
          ],
    styles: {
      fontSize: 7.8,
      cellPadding: 2.3,
      textColor: [20, 34, 27],
      valign: 'top',
    },
    headStyles: {
      fillColor: [20, 83, 45],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [246, 250, 247],
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 40 },
    },
  });

  // Signature block
  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? y + 30;
  let sigY = finalY + 12;
  if (sigY > pageHeight - 36) {
    doc.addPage();
    sigY = 22;
  }

  const signX = pageWidth - 65;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(20, 34, 27);
  doc.text(`Dicetak tanggal ${formatDateID(today)}`, signX, sigY, {
    align: 'center',
  });
  doc.setFont('helvetica', 'bold');
  doc.text('Pengawas Sekolah Pembina,', signX, sigY + 5, { align: 'center' });
  doc.text(
    payload.namaPengawas || '....................................',
    signX,
    sigY + 23,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `NIP. ${payload.nipPengawas || '........................'}`,
    signX,
    sigY + 27.5,
    { align: 'center' }
  );

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(90, 105, 97);
    doc.text(
      `MITRA KITA · Matriks Berpikir Kemitraan Nyata · ${payload.schoolScope}`,
      marginX,
      pageHeight - 8
    );
    doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - marginX, pageHeight - 8, {
      align: 'right',
    });
  }

  doc.save(
    `Matriks_Kemitraan_Nyata_${sanitizeSlug(payload.schoolScope || 'Sekolah')}_${today}.pdf`
  );
}

const BORDER_THIN = {
  top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
};

function makeCell(text: string, opts?: { bold?: boolean; header?: boolean; widthPct?: number }): TableCell {
  return new TableCell({
    borders: BORDER_THIN,
    width: opts?.widthPct
      ? { size: opts.widthPct, type: WidthType.PERCENTAGE }
      : undefined,
    shading: opts?.header
      ? { type: ShadingType.CLEAR, color: 'auto', fill: '14532D' }
      : undefined,
    margins: { top: 80, bottom: 80, left: 100, right: 100 },
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text: text || '-',
            bold: opts?.bold || opts?.header,
            size: opts?.header ? 19 : 18,
            color: opts?.header ? 'FFFFFF' : '111827',
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

export async function exportThinkingMatrixToWord(
  payload: MatrixExportPayload
): Promise<void> {
  const today = getTodayISO();

  const programTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeCell('No', { header: true, widthPct: 5 }),
          makeCell('Sekolah', { header: true, widthPct: 16 }),
          makeCell('Program Kemitraan', { header: true, widthPct: 22 }),
          makeCell('Area PM', { header: true, widthPct: 13 }),
          makeCell('Skor', { header: true, widthPct: 10 }),
          makeCell('Kuadran', { header: true, widthPct: 14 }),
          makeCell('Arah Pembinaan Pengawas', { header: true, widthPct: 20 }),
        ],
      }),
      ...(payload.mappedPrograms.length > 0
        ? payload.mappedPrograms.map(
            (item, idx) =>
              new TableRow({
                children: [
                  makeCell(String(idx + 1)),
                  makeCell(item.namaSekolah || '-'),
                  makeCell(
                    `${item.kodeProgram ? `${item.kodeProgram} — ` : ''}${item.namaProgram}`,
                    { bold: true }
                  ),
                  makeCell(item.areaPm),
                  makeCell(
                    `Libat ${item.skorKeterlibatan}/4 · Dampak ${item.skorDampakMurid}/4`
                  ),
                  makeCell(
                    `${QUADRANT_LABELS[item.kuadran].shortTitle} (${QUADRANT_LABELS[item.kuadran].actionTag})`,
                    { bold: true }
                  ),
                  makeCell(item.saranPembinaan),
                ],
              })
          )
        : [
            new TableRow({
              children: [
                makeCell('-'),
                makeCell('-'),
                makeCell('Belum ada program kemitraan pada cakupan ini'),
                makeCell('-'),
                makeCell('-'),
                makeCell('-'),
                makeCell('-'),
              ],
            }),
          ]),
    ],
  });

  const worksheetTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeCell('No', { header: true, widthPct: 4 }),
          makeCell('Judul & Kuadran', { header: true, widthPct: 16 }),
          makeCell('1. Kebutuhan Nyata', { header: true, widthPct: 16 }),
          makeCell('2. Aset & Mitra', { header: true, widthPct: 16 }),
          makeCell('3. Aksi Pembelajaran', { header: true, widthPct: 16 }),
          makeCell('4. Bukti Dampak Murid', { header: true, widthPct: 16 }),
          makeCell('5. Keberlanjutan & Pembinaan', { header: true, widthPct: 16 }),
        ],
      }),
      ...(payload.worksheets.length > 0
        ? payload.worksheets.map(
            (w, idx) =>
              new TableRow({
                children: [
                  makeCell(String(idx + 1)),
                  makeCell(
                    `${w.judulMatriks} — ${w.namaSekolah} (${QUADRANT_LABELS[w.kuadran].shortTitle} · ${w.skorKeterlibatan}/4 & ${w.skorDampakMurid}/4)`,
                    { bold: true }
                  ),
                  makeCell(w.kebutuhanNyata),
                  makeCell(w.asetMitra),
                  makeCell(w.aksiPembelajaran),
                  makeCell(w.buktiDampak || '-'),
                  makeCell(
                    `${w.keberlanjutanRkas || '-'}${
                      w.tindakLanjutPengawas
                        ? ` | Tindak Lanjut Pengawas: ${w.tindakLanjutPengawas}`
                        : ''
                    }`
                  ),
                ],
              })
          )
        : [
            new TableRow({
              children: [
                makeCell('-'),
                makeCell('Belum ada lembar kerja Matriks Berpikir yang disimpan'),
                makeCell('-'),
                makeCell('-'),
                makeCell('-'),
                makeCell('-'),
                makeCell('-'),
              ],
            }),
          ]),
    ],
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { orientation: PageOrientation.LANDSCAPE },
            margin: { top: 720, right: 720, bottom: 720, left: 720 },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: 'MITRA KITA · Matriks Berpikir Kemitraan Nyata · Halaman ',
                    size: 16,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 16,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: 'MATRIKS BERPIKIR KEMITRAAN NYATA — MITRA KITA',
                bold: true,
                size: 28,
                color: '14532D',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 240 },
            children: [
              new TextRun({
                text: `Cakupan: ${payload.schoolScope} · Tahun Ajaran ${payload.tahunAjaran || '2026/2027'} · Dicetak ${formatDateID(today)}`,
                size: 20,
                color: '475569',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 120, after: 100 },
            children: [
              new TextRun({
                text: '1. Peta 4 Kuadran Program Kemitraan Nyata (Otomatis dari Data Aktual)',
                bold: true,
                size: 23,
                color: '14532D',
                font: 'Calibri',
              }),
            ],
          }),
          programTable,
          new Paragraph({
            spacing: { before: 280, after: 100 },
            children: [
              new TextRun({
                text: '2. Lembar Kerja Alur Berpikir Kemitraan Nyata (5 Langkah Kritis)',
                bold: true,
                size: 23,
                color: '14532D',
                font: 'Calibri',
              }),
            ],
          }),
          worksheetTable,
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 340, after: 40 },
            children: [
              new TextRun({
                text: 'Pengawas Sekolah Pembina,',
                bold: true,
                size: 21,
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 560, after: 20 },
            children: [
              new TextRun({
                text: payload.namaPengawas || '....................................',
                bold: true,
                underline: {},
                size: 21,
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({
                text: `NIP. ${payload.nipPengawas || '........................'}`,
                size: 19,
                color: '475569',
                font: 'Calibri',
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(
    blob,
    `Matriks_Kemitraan_Nyata_${sanitizeSlug(payload.schoolScope || 'Sekolah')}_${today}.docx`
  );
}

export interface EcosystemGapExportPayload {
  schoolScope: string;
  tahunAjaran: string;
  namaPengawas: string;
  nipPengawas: string;
  filledCategoryCount: number;
  totalCategoryCount: number;
  pillars: Array<{
    label: string;
    activePartners: number;
    totalPartners: number;
    status: string;
    missingCategories: string[];
  }>;
  operationalGaps: Array<{
    severity: string;
    title: string;
    detail: string;
    actionHint: string;
  }>;
  ringkasanStrategis?: string;
  blueprints: Array<{
    judulInovasi: string;
    celahYangDijawab: string;
    areaPm: string;
    kategoriMitraSasaran: string;
    konsepInovasiKekinian: string;
    aksiPembelajaran: string;
    indikatorDampakNyata: string;
    strategiRkas: string;
    langkahCepat30Hari: string;
  }>;
}

export function exportEcosystemGapInnovationToPdf(
  payload: EcosystemGapExportPayload
): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const today = getTodayISO();

  doc.setFillColor(20, 83, 45);
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(
    'DETEKSI CELAH EKOSISTEM & BLUEPRINT INOVASI KEMITRAAN KEKINIAN',
    marginX,
    11
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Cakupan: ${payload.schoolScope} · Keragaman Mitra: ${payload.filledCategoryCount}/${payload.totalCategoryCount} kategori aktif · TA ${payload.tahunAjaran || '2026/2027'} · Dicetak: ${formatDateID(today)}`,
    marginX,
    18
  );

  let y = 31;

  if (payload.ringkasanStrategis) {
    doc.setTextColor(20, 34, 27);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.2);
    const lines = doc.splitTextToSize(
      payload.ringkasanStrategis,
      pageWidth - marginX * 2
    ) as string[];
    doc.text(lines, marginX, y);
    y += lines.length * 4.5 + 4;
  }

  doc.setTextColor(20, 34, 27);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('1. Peta 5 Pilar Pentahelix & Celah Kategori Mitra', marginX, y);
  y += 3.5;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [
      [
        'Pilar Ekosistem',
        'Mitra Aktif',
        'Total Terdaftar',
        'Status Pilar',
        'Kategori Mitra yang Masih Kosong (Celah)',
      ],
    ],
    body: payload.pillars.map((p) => [
      p.label,
      String(p.activePartners),
      String(p.totalPartners),
      p.status,
      p.missingCategories.length > 0
        ? p.missingCategories.join(', ')
        : 'Seluruh kategori pada pilar ini sudah terisi aktif',
    ]),
    styles: { fontSize: 8.2, cellPadding: 2.2, textColor: [20, 34, 27] },
    headStyles: { fillColor: [20, 83, 45], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [246, 250, 247] },
    columnStyles: {
      1: { cellWidth: 24, halign: 'center' },
      2: { cellWidth: 28, halign: 'center' },
      3: { cellWidth: 34 },
    },
  });

  y =
    ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? y + 30) + 8;

  if (payload.operationalGaps.length > 0) {
    if (y > pageHeight - 55) {
      doc.addPage();
      y = 18;
    }
    doc.setTextColor(20, 34, 27);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('2. Temuan Celah Eksekusi & Dampak Nyata', marginX, y);
    y += 3.5;

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      head: [['Prioritas', 'Temuan Celah', 'Rincian Fakta', 'Arah Tindak Lanjut']],
      body: payload.operationalGaps.map((g) => [
        g.severity,
        g.title,
        g.detail,
        g.actionHint,
      ]),
      styles: { fontSize: 8, cellPadding: 2.2, textColor: [20, 34, 27] },
      headStyles: { fillColor: [20, 83, 45], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [246, 250, 247] },
      columnStyles: {
        0: { cellWidth: 22, halign: 'center' },
        1: { cellWidth: 55 },
      },
    });

    y =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
        ?.finalY ?? y + 30) + 8;
  }

  if (y > pageHeight - 60) {
    doc.addPage();
    y = 18;
  }

  doc.setTextColor(20, 34, 27);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(
    '3. Blueprint Pengembangan & Inovasi Kemitraan Kekinian',
    marginX,
    y
  );
  y += 3.5;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [
      [
        'No',
        'Judul Inovasi & Mitra Sasaran',
        'Celah yang Dijawab',
        'Konsep Inovasi Kekinian',
        'Aksi Pembelajaran & Dampak Murid',
        'Keberlanjutan RKAS & Aksi 30 Hari',
      ],
    ],
    body: payload.blueprints.map((bp, idx) => [
      String(idx + 1),
      `${bp.judulInovasi}\nArea: ${bp.areaPm}\nMitra: ${bp.kategoriMitraSasaran}`,
      bp.celahYangDijawab,
      bp.konsepInovasiKekinian,
      `${bp.aksiPembelajaran}\n\nDampak: ${bp.indikatorDampakNyata}`,
      `${bp.strategiRkas}\n\n30 Hari: ${bp.langkahCepat30Hari}`,
    ]),
    styles: {
      fontSize: 7.8,
      cellPadding: 2.3,
      textColor: [20, 34, 27],
      valign: 'top',
    },
    headStyles: { fillColor: [20, 83, 45], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [246, 250, 247] },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 44 },
      2: { cellWidth: 38 },
    },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? y + 30;
  let sigY = finalY + 12;
  if (sigY > pageHeight - 36) {
    doc.addPage();
    sigY = 22;
  }

  const signX = pageWidth - 65;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(20, 34, 27);
  doc.text(`Dicetak tanggal ${formatDateID(today)}`, signX, sigY, {
    align: 'center',
  });
  doc.setFont('helvetica', 'bold');
  doc.text('Pengawas Sekolah Pembina,', signX, sigY + 5, { align: 'center' });
  doc.text(
    payload.namaPengawas || '....................................',
    signX,
    sigY + 23,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `NIP. ${payload.nipPengawas || '........................'}`,
    signX,
    sigY + 27.5,
    { align: 'center' }
  );

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(90, 105, 97);
    doc.text(
      `MITRA KITA · Deteksi Celah Ekosistem & Inovasi · ${payload.schoolScope}`,
      marginX,
      pageHeight - 8
    );
    doc.text(
      `Halaman ${i} dari ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 8,
      { align: 'right' }
    );
  }

  doc.save(
    `Celah_Inovasi_Kemitraan_${sanitizeSlug(payload.schoolScope || 'Sekolah')}_${today}.pdf`
  );
}

export async function exportEcosystemGapInnovationToWord(
  payload: EcosystemGapExportPayload
): Promise<void> {
  const today = getTodayISO();

  const pillarTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeCell('Pilar Ekosistem', { header: true, widthPct: 26 }),
          makeCell('Mitra Aktif', { header: true, widthPct: 10 }),
          makeCell('Total', { header: true, widthPct: 10 }),
          makeCell('Status', { header: true, widthPct: 16 }),
          makeCell('Celah Kategori Mitra', { header: true, widthPct: 38 }),
        ],
      }),
      ...payload.pillars.map(
        (p) =>
          new TableRow({
            children: [
              makeCell(p.label, { bold: true }),
              makeCell(String(p.activePartners)),
              makeCell(String(p.totalPartners)),
              makeCell(p.status, { bold: true }),
              makeCell(
                p.missingCategories.length > 0
                  ? p.missingCategories.join(', ')
                  : 'Terisi aktif'
              ),
            ],
          })
      ),
    ],
  });

  const blueprintTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeCell('No', { header: true, widthPct: 4 }),
          makeCell('Judul Inovasi & Sasaran', { header: true, widthPct: 18 }),
          makeCell('Celah yang Dijawab', { header: true, widthPct: 15 }),
          makeCell('Konsep Kekinian', { header: true, widthPct: 21 }),
          makeCell('Aksi Belajar & Dampak', { header: true, widthPct: 22 }),
          makeCell('RKAS & Aksi 30 Hari', { header: true, widthPct: 20 }),
        ],
      }),
      ...payload.blueprints.map(
        (bp, idx) =>
          new TableRow({
            children: [
              makeCell(String(idx + 1)),
              makeCell(
                `${bp.judulInovasi} (Area: ${bp.areaPm} · Mitra: ${bp.kategoriMitraSasaran})`,
                { bold: true }
              ),
              makeCell(bp.celahYangDijawab),
              makeCell(bp.konsepInovasiKekinian),
              makeCell(
                `${bp.aksiPembelajaran} | Dampak: ${bp.indikatorDampakNyata}`
              ),
              makeCell(
                `${bp.strategiRkas} | Langkah 30 Hari: ${bp.langkahCepat30Hari}`
              ),
            ],
          })
      ),
    ],
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { orientation: PageOrientation.LANDSCAPE },
            margin: { top: 720, right: 720, bottom: 720, left: 720 },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: 'MITRA KITA · Deteksi Celah & Inovasi Kemitraan · Halaman ',
                    size: 16,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 16,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: 'DETEKSI CELAH EKOSISTEM & BLUEPRINT INOVASI KEMITRAAN KEKINIAN',
                bold: true,
                size: 26,
                color: '14532D',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: `Cakupan: ${payload.schoolScope} · Keragaman Mitra: ${payload.filledCategoryCount}/${payload.totalCategoryCount} kategori aktif · TA ${payload.tahunAjaran || '2026/2027'}`,
                size: 20,
                color: '475569',
                font: 'Calibri',
              }),
            ],
          }),
          ...(payload.ringkasanStrategis
            ? [
                new Paragraph({
                  spacing: { after: 180 },
                  children: [
                    new TextRun({
                      text: payload.ringkasanStrategis,
                      italics: true,
                      size: 20,
                      color: '1E293B',
                      font: 'Calibri',
                    }),
                  ],
                }),
              ]
            : []),
          new Paragraph({
            spacing: { before: 100, after: 100 },
            children: [
              new TextRun({
                text: '1. Peta 5 Pilar Pentahelix & Celah Kategori Mitra',
                bold: true,
                size: 22,
                color: '14532D',
                font: 'Calibri',
              }),
            ],
          }),
          pillarTable,
          new Paragraph({
            spacing: { before: 260, after: 100 },
            children: [
              new TextRun({
                text: '2. Blueprint Pengembangan & Inovasi Kemitraan Kekinian',
                bold: true,
                size: 22,
                color: '14532D',
                font: 'Calibri',
              }),
            ],
          }),
          blueprintTable,
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 320, after: 40 },
            children: [
              new TextRun({
                text: 'Pengawas Sekolah Pembina,',
                bold: true,
                size: 21,
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 560, after: 20 },
            children: [
              new TextRun({
                text:
                  payload.namaPengawas || '....................................',
                bold: true,
                underline: {},
                size: 21,
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({
                text: `NIP. ${payload.nipPengawas || '........................'}`,
                size: 19,
                color: '475569',
                font: 'Calibri',
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(
    blob,
    `Celah_Inovasi_Kemitraan_${sanitizeSlug(payload.schoolScope || 'Sekolah')}_${today}.docx`
  );
}

