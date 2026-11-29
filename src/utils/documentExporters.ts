import { jsPDF } from 'jspdf';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Packer,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { formatDateID, getTodayISO } from './formatters';

export type PartnershipDocType = 'MOU' | 'UNDANGAN' | 'BERITA_ACARA';

export interface PartnershipDocumentData {
  docType: PartnershipDocType;
  // Kop Sekolah
  instansiInduk: string; // e.g., PEMERINTAH KABUPATEN SIDENRENG RAPPANG / DINAS PENDIDIKAN DAN KEBUDAYAAN
  namaSekolah: string;
  alamatSekolah: string;
  npsn: string;
  kota: string;
  // Identitas Dokumen
  nomorSurat: string;
  tanggalDokumen: string; // YYYY-MM-DD
  lampiran: string;
  perihal: string;
  tahunAjaran: string;
  // Pihak Pertama (Sekolah)
  kepalaSekolah: string;
  nipKepalaSekolah: string;
  // Pihak Kedua (Mitra)
  namaMitra: string;
  kategoriMitra: string;
  penanggungJawabMitra: string;
  jabatanMitra: string;
  alamatMitra: string;
  teleponMitra: string;
  // Pengawas (Mengetahui)
  tampilkanPengawas: boolean;
  namaPengawas: string;
  nipPengawas: string;
  // Konteks Program / Kegiatan
  namaProgram: string;
  kodeProgram: string;
  areaPm: string;
  sasaran: string;
  tujuanProgram: string;
  ruangLingkup: string; // multiline bullet points
  kontribusiMitra: string;
  dukunganSekolah: string;
  sumberPembiayaan: string;
  // Khusus MoU
  tanggalMulaiMou: string;
  tanggalBerakhirMou: string;
  // Khusus Undangan & Berita Acara
  namaKegiatan: string;
  tanggalKegiatan: string;
  waktuKegiatan: string;
  lokasiKegiatan: string;
  jumlahPeserta: string;
  agendaAtauRingkasan: string;
  hasilKegiatan: string;
  tindakLanjut: string;
}

const INDONESIAN_DAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

const INDONESIAN_MONTHS_LONG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatLongDateID(isoDate?: string): string {
  const clean = (isoDate || '').trim() || getTodayISO();
  const parsed = new Date(clean.includes('T') ? clean : `${clean}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return formatDateID(clean);
  return `${parsed.getDate()} ${INDONESIAN_MONTHS_LONG[parsed.getMonth()]} ${parsed.getFullYear()}`;
}

export function getIndonesianDayName(isoDate?: string): string {
  const clean = (isoDate || '').trim() || getTodayISO();
  const parsed = new Date(clean.includes('T') ? clean : `${clean}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return 'Senin';
  return INDONESIAN_DAYS[parsed.getDay()];
}

export function parseBulletLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s•\-*\d.)]+/, '').trim())
    .filter(Boolean);
}

function sanitizeSlug(input: string): string {
  return input
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
}

function buildFilename(data: PartnershipDocumentData, ext: 'pdf' | 'docx'): string {
  const prefix =
    data.docType === 'MOU'
      ? 'MoU_PKS'
      : data.docType === 'UNDANGAN'
        ? 'Surat_Undangan_Mitra'
        : 'Berita_Acara_Kemitraan';
  const partnerPart = sanitizeSlug(data.namaMitra || data.namaSekolah || 'Kemitraan');
  const datePart = (data.tanggalDokumen || getTodayISO()).slice(0, 10);
  return `${prefix}_${partnerPart}_${datePart}.${ext}`;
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

/* ============================================================================
 * 1. PDF EXPORTER (jsPDF — Formal Indonesian Official Document)
 * ========================================================================== */

export function exportPartnershipDocToPdf(data: PartnershipDocumentData): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 20;
  const contentWidth = pageWidth - marginX * 2;
  const centerX = pageWidth / 2;
  const rightX = pageWidth - marginX;
  const ink: [number, number, number] = [20, 28, 24];
  const muted: [number, number, number] = [75, 90, 82];

  let y = 16;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 20) {
      doc.addPage();
      y = 18;
    }
  };

  const writeWrapped = (
    text: string,
    opts?: {
      x?: number;
      width?: number;
      size?: number;
      style?: 'normal' | 'bold' | 'italic';
      align?: 'left' | 'center' | 'right';
      lineHeight?: number;
      gapAfter?: number;
      color?: [number, number, number];
    }
  ) => {
    const x = opts?.x ?? marginX;
    const width = opts?.width ?? contentWidth;
    const size = opts?.size ?? 10.5;
    const style = opts?.style ?? 'normal';
    const align = opts?.align ?? 'left';
    const lh = opts?.lineHeight ?? 5.1;
    const gapAfter = opts?.gapAfter ?? 2.2;

    doc.setFont('times', style);
    doc.setFontSize(size);
    doc.setTextColor(...(opts?.color ?? ink));
    const lines = doc.splitTextToSize(text || '-', width) as string[];
    ensureSpace(lines.length * lh + gapAfter);
    doc.text(lines, x, y, { align });
    y += lines.length * lh + gapAfter;
  };

  const writeKeyValueRow = (label: string, value: string, labelW = 40) => {
    const valW = contentWidth - labelW - 5;
    doc.setFont('times', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(...ink);
    const valLines = doc.splitTextToSize(value || '-', valW) as string[];
    const lh = 5;
    ensureSpace(valLines.length * lh + 1.5);
    doc.text(label, marginX + 4, y);
    doc.text(':', marginX + labelW, y);
    doc.text(valLines, marginX + labelW + 4, y);
    y += valLines.length * lh + 1;
  };

  // --- KOP SURAT SEKOLAH ---
  const instansiLines = data.instansiInduk
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  for (const line of instansiLines) {
    writeWrapped(line.toUpperCase(), {
      x: centerX,
      align: 'center',
      size: 11,
      style: 'bold',
      lineHeight: 4.8,
      gapAfter: 0.4,
    });
  }
  writeWrapped((data.namaSekolah || 'NAMA SEKOLAH').toUpperCase(), {
    x: centerX,
    align: 'center',
    size: 14,
    style: 'bold',
    lineHeight: 5.5,
    gapAfter: 0.8,
  });
  const kopAddress = [
    data.alamatSekolah.trim(),
    data.npsn.trim() ? `NPSN: ${data.npsn.trim()}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  if (kopAddress) {
    writeWrapped(kopAddress, {
      x: centerX,
      align: 'center',
      size: 9.5,
      style: 'italic',
      color: muted,
      lineHeight: 4.2,
      gapAfter: 2,
    });
  } else {
    y += 1.5;
  }

  // Double official divider line
  doc.setDrawColor(...ink);
  doc.setLineWidth(0.9);
  doc.line(marginX, y, rightX, y);
  doc.setLineWidth(0.3);
  doc.line(marginX, y + 1.1, rightX, y + 1.1);
  y += 7;

  const dateLong = formatLongDateID(data.tanggalDokumen);
  const dayName = getIndonesianDayName(data.tanggalDokumen);
  const cityPrefix = data.kota.trim() ? `${data.kota.trim()}, ` : '';
  const scopeItems = parseBulletLines(data.ruangLingkup);

  if (data.docType === 'MOU') {
    writeWrapped('PERJANJIAN KERJA SAMA (MoU / PKS)', {
      x: centerX,
      align: 'center',
      size: 12.5,
      style: 'bold',
      gapAfter: 0.8,
    });
    writeWrapped(
      `TENTANG ${(data.namaProgram || 'KEMITRAAN PEMBELAJARAN SEKOLAH').toUpperCase()}`,
      {
        x: centerX,
        align: 'center',
        size: 10.5,
        style: 'bold',
        gapAfter: 1,
      }
    );
    writeWrapped(`Nomor: ${data.nomorSurat || '....../MoU/2026'}`, {
      x: centerX,
      align: 'center',
      size: 10,
      gapAfter: 5,
    });

    writeWrapped(
      `Pada hari ini, ${dayName}, tanggal ${dateLong}, bertempat di ${
        data.kota.trim() || data.namaSekolah || 'lingkungan sekolah'
      }, kami yang bertanda tangan di bawah ini:`,
      { gapAfter: 3 }
    );

    writeWrapped('1. PIHAK PERTAMA', { style: 'bold', gapAfter: 1 });
    writeKeyValueRow('Nama', data.kepalaSekolah || '....................................');
    writeKeyValueRow('NIP', data.nipKepalaSekolah || '-');
    writeKeyValueRow('Jabatan', `Kepala ${data.namaSekolah || 'Sekolah'}`);
    writeKeyValueRow('Alamat', data.alamatSekolah || '-');
    writeWrapped(
      `Dalam hal ini bertindak untuk dan atas nama ${
        data.namaSekolah || 'Sekolah'
      }, selanjutnya disebut PIHAK PERTAMA.`,
      { x: marginX + 4, width: contentWidth - 4, gapAfter: 3 }
    );

    writeWrapped('2. PIHAK KEDUA', { style: 'bold', gapAfter: 1 });
    writeKeyValueRow(
      'Nama',
      data.penanggungJawabMitra || '....................................'
    );
    writeKeyValueRow('Jabatan', data.jabatanMitra || 'Pimpinan / Penanggung Jawab');
    writeKeyValueRow(
      'Lembaga / Mitra',
      `${data.namaMitra || 'Nama Mitra'}${
        data.kategoriMitra ? ` (${data.kategoriMitra})` : ''
      }`
    );
    writeKeyValueRow('Alamat', data.alamatMitra || '-');
    if (data.teleponMitra.trim()) {
      writeKeyValueRow('Telepon / Kontak', data.teleponMitra.trim());
    }
    writeWrapped(
      `Dalam hal ini bertindak untuk dan atas nama ${
        data.namaMitra || 'Lembaga Mitra'
      }, selanjutnya disebut PIHAK KEDUA.`,
      { x: marginX + 4, width: contentWidth - 4, gapAfter: 4 }
    );

    writeWrapped(
      `PIHAK PERTAMA dan PIHAK KEDUA secara bersama-sama disebut PARA PIHAK, sepakat menjalin kemitraan pendidikan dalam rangka penguatan ekosistem Pembelajaran Mendalam (Area ${
        data.areaPm || 'Kemitraan Pembelajaran'
      }) Tahun Ajaran ${data.tahunAjaran || '2026/2027'} dengan ketentuan sebagai berikut:`,
      { gapAfter: 4 }
    );

    // Pasal 1
    writeWrapped('PASAL 1\nMAKSUD DAN TUJUAN', {
      x: centerX,
      align: 'center',
      size: 10.5,
      style: 'bold',
      gapAfter: 2,
    });
    writeWrapped(
      data.tujuanProgram ||
        'Meningkatkan mutu proses pembelajaran, pengalaman belajar peserta didik, serta sinergi antara sekolah dan mitra secara terencana, transparan, dan berkelanjutan.',
      { gapAfter: 4 }
    );

    // Pasal 2
    writeWrapped('PASAL 2\nRUANG LINGKUP DAN BENTUK KONTRIBUSI', {
      x: centerX,
      align: 'center',
      size: 10.5,
      style: 'bold',
      gapAfter: 2,
    });
    writeWrapped(
      `Kerja sama ini dilaksanakan pada program "${data.namaProgram || 'Kemitraan Sekolah'}"${
        data.kodeProgram ? ` (${data.kodeProgram})` : ''
      }${data.sasaran ? ` dengan sasaran ${data.sasaran}` : ''}, meliputi ruang lingkup sebagai berikut:`,
      { gapAfter: 1.5 }
    );
    const items =
      scopeItems.length > 0
        ? scopeItems
        : [
            data.kontribusiMitra || 'Dukungan sumber daya, narasumber, dan pendampingan kegiatan.',
            'Pelaksanaan kegiatan kolaboratif yang terdokumentasi dan dievaluasi bersama.',
          ];
    items.forEach((item, idx) => {
      writeWrapped(`${idx + 1}. ${item}`, {
        x: marginX + 5,
        width: contentWidth - 5,
        gapAfter: 1,
      });
    });
    y += 2;

    // Pasal 3
    writeWrapped('PASAL 3\nPERAN DAN TANGGUNG JAWAB PARA PIHAK', {
      x: centerX,
      align: 'center',
      size: 10.5,
      style: 'bold',
      gapAfter: 2,
    });
    writeWrapped(
      `1. PIHAK PERTAMA berkewajiban memfasilitasi: ${
        data.dukunganSekolah ||
        'koordinasi jadwal, penyediaan tempat/sarana pendukung, pendampingan peserta didik, serta dokumentasi dan pelaporan kegiatan.'
      }`,
      { x: marginX + 4, width: contentWidth - 4, gapAfter: 1.5 }
    );
    writeWrapped(
      `2. PIHAK KEDUA berkewajiban memberikan kontribusi berupa: ${
        data.kontribusiMitra ||
        'dukungan keahlian, narasumber, fasilitas, atau kontribusi non-finansial/finansial sesuai kesepakatan program.'
      }`,
      { x: marginX + 4, width: contentWidth - 4, gapAfter: 4 }
    );

    // Pasal 4
    writeWrapped('PASAL 4\nJANGKA WAKTU DAN PEMBIAYAAN', {
      x: centerX,
      align: 'center',
      size: 10.5,
      style: 'bold',
      gapAfter: 2,
    });
    writeWrapped(
      `1. Perjanjian Kerja Sama ini berlaku sejak tanggal ${formatLongDateID(
        data.tanggalMulaiMou
      )} sampai dengan tanggal ${formatLongDateID(
        data.tanggalBerakhirMou
      )}, dan dapat diperpanjang berdasarkan kesepakatan bersama PARA PIHAK.`,
      { x: marginX + 4, width: contentWidth - 4, gapAfter: 1.5 }
    );
    writeWrapped(
      `2. Pembiayaan yang timbul dari pelaksanaan kerja sama ini bersumber dari: ${
        data.sumberPembiayaan || 'RKAS / Dana BOS Sekolah dan/atau swadaya mitra sesuai ketentuan peraturan perundang-undangan.'
      }`,
      { x: marginX + 4, width: contentWidth - 4, gapAfter: 4 }
    );

    // Pasal 5
    writeWrapped('PASAL 5\nMONITORING, EVALUASI, DAN PENUTUP', {
      x: centerX,
      align: 'center',
      size: 10.5,
      style: 'bold',
      gapAfter: 2,
    });
    writeWrapped(
      'Pelaksanaan kerja sama ini dimonitor dan dievaluasi secara berkala oleh PARA PIHAK bersama Pengawas Sekolah Pembina melalui sistem MITRA KITA. Demikian Perjanjian Kerja Sama ini dibuat dalam rangkap 2 (dua) bermeterai cukup dan memiliki kekuatan hukum yang sama untuk dilaksanakan dengan penuh tanggung jawab.',
      { gapAfter: 6 }
    );
  } else if (data.docType === 'UNDANGAN') {
    writeWrapped(`${cityPrefix}${dateLong}`, {
      x: rightX,
      align: 'right',
      size: 10.5,
      gapAfter: 2,
    });

    writeKeyValueRow('Nomor', data.nomorSurat || '....../UND/2026', 24);
    writeKeyValueRow('Lampiran', data.lampiran || '-', 24);
    writeKeyValueRow(
      'Perihal',
      data.perihal || `Undangan Kemitraan ${data.namaKegiatan || data.namaProgram}`,
      24
    );
    y += 3;

    writeWrapped('Kepada Yth.', { gapAfter: 0.8 });
    writeWrapped(
      `${data.jabatanMitra ? `${data.jabatanMitra} ` : ''}${
        data.namaMitra || 'Pimpinan Lembaga Mitra'
      }`,
      { style: 'bold', gapAfter: 0.8 }
    );
    if (data.penanggungJawabMitra.trim()) {
      writeWrapped(`u.p. ${data.penanggungJawabMitra.trim()}`, { gapAfter: 0.8 });
    }
    writeWrapped(`di ${data.alamatMitra.trim() || 'Tempat'}`, { gapAfter: 5 });

    writeWrapped('Dengan hormat,', { gapAfter: 2.5 });
    writeWrapped(
      `Dalam rangka pelaksanaan program kemitraan "${
        data.namaProgram || 'Kemitraan Pembelajaran'
      }" (Area ${data.areaPm || 'Kemitraan Pembelajaran'}) Tahun Ajaran ${
        data.tahunAjaran || '2026/2027'
      } di ${
        data.namaSekolah || 'sekolah kami'
      }, kami bermaksud mengundang Bapak/Ibu selaku mitra strategis sekolah untuk berkenan hadir dan berpartisipasi pada kegiatan yang akan dilaksanakan pada:`,
      { gapAfter: 3 }
    );

    writeKeyValueRow(
      'Hari / Tanggal',
      `${getIndonesianDayName(data.tanggalKegiatan)}, ${formatLongDateID(
        data.tanggalKegiatan
      )}`,
      36
    );
    writeKeyValueRow('Waktu', data.waktuKegiatan || '08.00 WITA – Selesai', 36);
    writeKeyValueRow(
      'Tempat',
      data.lokasiKegiatan || `Aula ${data.namaSekolah || 'Sekolah'}`,
      36
    );
    writeKeyValueRow(
      'Kegiatan / Acara',
      data.namaKegiatan || data.namaProgram || 'Koordinasi & Pelaksanaan Kemitraan',
      36
    );
    if (data.sasaran.trim()) {
      writeKeyValueRow('Peserta / Sasaran', data.sasaran.trim(), 36);
    }
    y += 2;

    if (data.agendaAtauRingkasan.trim()) {
      writeWrapped(data.agendaAtauRingkasan.trim(), { gapAfter: 3 });
    }
    if (data.kontribusiMitra.trim()) {
      writeWrapped(`Adapun dukungan/peran yang diharapkan: ${data.kontribusiMitra.trim()}`, {
        gapAfter: 3,
      });
    }

    writeWrapped(
      'Demikian surat undangan ini kami sampaikan. Atas perhatian, dukungan, dan kerja sama Bapak/Ibu dalam memajukan kualitas pembelajaran peserta didik, kami ucapkan terima kasih.',
      { gapAfter: 6 }
    );
  } else {
    // BERITA ACARA
    writeWrapped('BERITA ACARA PELAKSANAAN KEGIATAN KEMITRAAN', {
      x: centerX,
      align: 'center',
      size: 12.5,
      style: 'bold',
      gapAfter: 1,
    });
    writeWrapped(`Nomor: ${data.nomorSurat || '....../BA/2026'}`, {
      x: centerX,
      align: 'center',
      size: 10,
      gapAfter: 5,
    });

    writeWrapped(
      `Pada hari ini, ${getIndonesianDayName(
        data.tanggalKegiatan
      )}, tanggal ${formatLongDateID(data.tanggalKegiatan)}, bertempat di ${
        data.lokasiKegiatan || data.namaSekolah || 'lingkungan sekolah'
      }, telah dilaksanakan kegiatan kemitraan sekolah antara ${
        data.namaSekolah || 'Sekolah'
      } dan ${data.namaMitra || 'Mitra Sekolah'} dengan rincian sebagai berikut:`,
      { gapAfter: 3.5 }
    );

    writeKeyValueRow('Nama Kegiatan', data.namaKegiatan || data.namaProgram || '-');
    writeKeyValueRow(
      'Program Terkait',
      `${data.kodeProgram ? `${data.kodeProgram} — ` : ''}${
        data.namaProgram || '-'
      }`
    );
    writeKeyValueRow('Area Kepemimpinan PM', data.areaPm || 'Kemitraan Pembelajaran');
    writeKeyValueRow(
      'Mitra Terlibat',
      `${data.namaMitra || '-'}${
        data.penanggungJawabMitra ? ` (PJ: ${data.penanggungJawabMitra})` : ''
      }`
    );
    writeKeyValueRow(
      'Waktu & Lokasi',
      `${data.waktuKegiatan || 'Sesuai jadwal'} · ${
        data.lokasiKegiatan || data.namaSekolah || '-'
      }`
    );
    writeKeyValueRow(
      'Jumlah Peserta',
      data.jumlahPeserta ? `${data.jumlahPeserta} orang` : '-'
    );
    y += 3;

    writeWrapped('A. Ringkasan Jalannya Kegiatan', { style: 'bold', gapAfter: 1.2 });
    writeWrapped(
      data.agendaAtauRingkasan ||
        'Kegiatan berjalan dengan tertib, kolaboratif, dan mendapat partisipasi aktif dari seluruh unsur sekolah dan mitra.',
      { x: marginX + 4, width: contentWidth - 4, gapAfter: 3 }
    );

    writeWrapped('B. Hasil & Capaian Kegiatan', { style: 'bold', gapAfter: 1.2 });
    writeWrapped(
      data.hasilKegiatan ||
        'Tercapainya tujuan kolaborasi kemitraan serta tersusunnya dokumentasi pelaksanaan kegiatan.',
      { x: marginX + 4, width: contentWidth - 4, gapAfter: 3 }
    );

    writeWrapped('C. Catatan & Rencana Tindak Lanjut', {
      style: 'bold',
      gapAfter: 1.2,
    });
    writeWrapped(
      data.tindakLanjut ||
        'Dilakukan evaluasi berkelanjutan dan penjadwalan kegiatan kolaborasi lanjutan bersama mitra.',
      { x: marginX + 4, width: contentWidth - 4, gapAfter: 4 }
    );

    writeWrapped(
      'Demikian Berita Acara ini dibuat dengan sebenar-benarnya sebagai bukti resmi pelaksanaan kemitraan sekolah untuk dipergunakan sebagaimana mestinya.',
      { gapAfter: 6 }
    );
  }

  // --- BLOK TANDA TANGAN ---
  const needSignatureSpace = data.tampilkanPengawas ? 68 : 40;
  ensureSpace(needSignatureSpace);

  const leftColX = marginX + 34;
  const rightColX = rightX - 34;

  doc.setFont('times', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(...ink);

  if (data.docType === 'UNDANGAN') {
    if (data.tampilkanPengawas) {
      doc.text('Mengetahui,', leftColX, y, { align: 'center' });
      doc.text(`${cityPrefix}${dateLong}`, rightColX, y, { align: 'center' });
      y += 5;
      doc.setFont('times', 'bold');
      doc.text('Pengawas Sekolah,', leftColX, y, { align: 'center' });
      doc.text(`Kepala ${data.namaSekolah || 'Sekolah'},`, rightColX, y, {
        align: 'center',
      });
      y += 20;
      const pengawasNm =
        data.namaPengawas.trim() || '....................................';
      const kepalaNm =
        data.kepalaSekolah.trim() || '....................................';
      doc.text(pengawasNm, leftColX, y, { align: 'center' });
      doc.text(kepalaNm, rightColX, y, { align: 'center' });
      y += 4.5;
      doc.setFont('times', 'normal');
      doc.setFontSize(9.5);
      doc.text(`NIP. ${data.nipPengawas.trim() || '........................'}`, leftColX, y, {
        align: 'center',
      });
      doc.text(
        `NIP. ${data.nipKepalaSekolah.trim() || '........................'}`,
        rightColX,
        y,
        { align: 'center' }
      );
    } else {
      doc.text(`${cityPrefix}${dateLong}`, rightColX, y, { align: 'center' });
      y += 5;
      doc.setFont('times', 'bold');
      doc.text(`Kepala ${data.namaSekolah || 'Sekolah'},`, rightColX, y, {
        align: 'center',
      });
      y += 20;
      doc.text(
        data.kepalaSekolah.trim() || '....................................',
        rightColX,
        y,
        { align: 'center' }
      );
      y += 4.5;
      doc.setFont('times', 'normal');
      doc.setFontSize(9.5);
      doc.text(
        `NIP. ${data.nipKepalaSekolah.trim() || '........................'}`,
        rightColX,
        y,
        { align: 'center' }
      );
    }
  } else {
    // 3-party signature block for MoU and Berita Acara
    doc.text(`${cityPrefix}${dateLong}`, rightColX, y, { align: 'center' });
    y += 5;
    doc.setFont('times', 'bold');
    doc.text(
      data.docType === 'MOU' ? 'PIHAK PERTAMA,' : 'Pihak Sekolah,',
      leftColX,
      y,
      { align: 'center' }
    );
    doc.text(
      data.docType === 'MOU' ? 'PIHAK KEDUA,' : 'Pihak Mitra,',
      rightColX,
      y,
      { align: 'center' }
    );
    y += 4.8;
    doc.setFont('times', 'normal');
    doc.text(`Kepala ${data.namaSekolah || 'Sekolah'}`, leftColX, y, {
      align: 'center',
    });
    doc.text(
      `${data.jabatanMitra || 'Pimpinan'} ${data.namaMitra || 'Mitra'}`,
      rightColX,
      y,
      { align: 'center' }
    );

    y += 20;
    doc.setFont('times', 'bold');
    doc.text(
      data.kepalaSekolah.trim() || '....................................',
      leftColX,
      y,
      { align: 'center' }
    );
    doc.text(
      data.penanggungJawabMitra.trim() || '....................................',
      rightColX,
      y,
      { align: 'center' }
    );
    y += 4.5;
    doc.setFont('times', 'normal');
    doc.setFontSize(9.5);
    doc.text(
      `NIP. ${data.nipKepalaSekolah.trim() || '........................'}`,
      leftColX,
      y,
      { align: 'center' }
    );
    doc.text(data.namaMitra || '', rightColX, y, { align: 'center' });

    if (data.tampilkanPengawas) {
      y += 11;
      doc.setFontSize(10.5);
      doc.text('Mengetahui,', centerX, y, { align: 'center' });
      y += 4.8;
      doc.setFont('times', 'bold');
      doc.text('Pengawas Sekolah Pembina', centerX, y, { align: 'center' });
      y += 20;
      doc.text(
        data.namaPengawas.trim() || '....................................',
        centerX,
        y,
        { align: 'center' }
      );
      y += 4.5;
      doc.setFont('times', 'normal');
      doc.setFontSize(9.5);
      doc.text(
        `NIP. ${data.nipPengawas.trim() || '........................'}`,
        centerX,
        y,
        { align: 'center' }
      );
    }
  }

  // Footer page numbering
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('times', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(...muted);
    doc.text(
      `Dokumen Kemitraan MITRA KITA · ${data.namaSekolah || ''}`,
      marginX,
      pageHeight - 10
    );
    doc.text(`Halaman ${i} dari ${totalPages}`, rightX, pageHeight - 10, {
      align: 'right',
    });
  }

  doc.save(buildFilename(data, 'pdf'));
}

/* ============================================================================
 * 2. WORD (.docx) EXPORTER (docx — Editable Official Indonesian Document)
 * ========================================================================== */

const FORMAL_FONT = 'Times New Roman';

const NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

function pText(
  text: string,
  opts?: {
    bold?: boolean;
    italics?: boolean;
    underline?: boolean;
    size?: number;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    before?: number;
    after?: number;
    indentLeft?: number;
    color?: string;
  }
): Paragraph {
  return new Paragraph({
    alignment: opts?.align ?? AlignmentType.JUSTIFIED,
    spacing: {
      before: opts?.before ?? 0,
      after: opts?.after ?? 110,
      line: 276,
    },
    indent: opts?.indentLeft ? { left: opts.indentLeft } : undefined,
    children: [
      new TextRun({
        text: text || '-',
        bold: opts?.bold,
        italics: opts?.italics,
        underline: opts?.underline ? {} : undefined,
        size: opts?.size ?? 23, // 11.5pt
        color: opts?.color ?? '111827',
        font: FORMAL_FONT,
      }),
    ],
  });
}

function keyValueTable(rows: Array<[string, string]>, labelPct = 28): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: rows.map(
      ([label, val]) =>
        new TableRow({
          children: [
            new TableCell({
              borders: NO_BORDERS,
              width: { size: labelPct, type: WidthType.PERCENTAGE },
              margins: { top: 30, bottom: 30, left: 120, right: 60 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: label,
                      size: 22,
                      font: FORMAL_FONT,
                      color: '111827',
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              borders: NO_BORDERS,
              width: { size: 4, type: WidthType.PERCENTAGE },
              margins: { top: 30, bottom: 30, left: 20, right: 20 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: ':',
                      size: 22,
                      font: FORMAL_FONT,
                      color: '111827',
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              borders: NO_BORDERS,
              width: { size: 96 - labelPct, type: WidthType.PERCENTAGE },
              margins: { top: 30, bottom: 30, left: 40, right: 60 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: val || '-',
                      size: 22,
                      font: FORMAL_FONT,
                      color: '111827',
                    }),
                  ],
                }),
              ],
            }),
          ],
        })
    ),
  });
}

export async function exportPartnershipDocToWord(
  data: PartnershipDocumentData
): Promise<void> {
  const children: (Paragraph | Table)[] = [];
  const dateLong = formatLongDateID(data.tanggalDokumen);
  const dayName = getIndonesianDayName(data.tanggalDokumen);
  const cityPrefix = data.kota.trim() ? `${data.kota.trim()}, ` : '';
  const scopeItems = parseBulletLines(data.ruangLingkup);

  // --- KOP SURAT ---
  const instansiLines = data.instansiInduk
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  instansiLines.forEach((line) => {
    children.push(
      pText(line.toUpperCase(), {
        bold: true,
        size: 24,
        align: AlignmentType.CENTER,
        after: 20,
      })
    );
  });

  children.push(
    pText((data.namaSekolah || 'NAMA SEKOLAH').toUpperCase(), {
      bold: true,
      size: 30,
      align: AlignmentType.CENTER,
      after: 40,
    })
  );

  const kopAddress = [
    data.alamatSekolah.trim(),
    data.npsn.trim() ? `NPSN: ${data.npsn.trim()}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 220 },
      border: {
        bottom: { style: BorderStyle.DOUBLE, size: 12, color: '111827' },
      },
      children: [
        new TextRun({
          text: kopAddress || ' ',
          italics: true,
          size: 19,
          color: '4B5563',
          font: FORMAL_FONT,
        }),
      ],
    })
  );

  if (data.docType === 'MOU') {
    children.push(
      pText('PERJANJIAN KERJA SAMA (MoU / PKS)', {
        bold: true,
        size: 26,
        align: AlignmentType.CENTER,
        after: 40,
      }),
      pText(
        `TENTANG ${(data.namaProgram || 'KEMITRAAN PEMBELAJARAN SEKOLAH').toUpperCase()}`,
        {
          bold: true,
          size: 22,
          align: AlignmentType.CENTER,
          after: 40,
        }
      ),
      pText(`Nomor: ${data.nomorSurat || '....../MoU/2026'}`, {
        size: 22,
        align: AlignmentType.CENTER,
        after: 220,
      }),
      pText(
        `Pada hari ini, ${dayName}, tanggal ${dateLong}, bertempat di ${
          data.kota.trim() || data.namaSekolah || 'lingkungan sekolah'
        }, kami yang bertanda tangan di bawah ini:`
      ),
      pText('1. PIHAK PERTAMA', { bold: true, after: 40 }),
      keyValueTable([
        ['Nama', data.kepalaSekolah || '....................................'],
        ['NIP', data.nipKepalaSekolah || '-'],
        ['Jabatan', `Kepala ${data.namaSekolah || 'Sekolah'}`],
        ['Alamat', data.alamatSekolah || '-'],
      ]),
      pText(
        `Dalam hal ini bertindak untuk dan atas nama ${
          data.namaSekolah || 'Sekolah'
        }, selanjutnya disebut PIHAK PERTAMA.`,
        { indentLeft: 320, before: 60, after: 140 }
      ),
      pText('2. PIHAK KEDUA', { bold: true, after: 40 }),
      keyValueTable([
        [
          'Nama',
          data.penanggungJawabMitra || '....................................',
        ],
        ['Jabatan', data.jabatanMitra || 'Pimpinan / Penanggung Jawab'],
        [
          'Lembaga / Mitra',
          `${data.namaMitra || 'Nama Mitra'}${
            data.kategoriMitra ? ` (${data.kategoriMitra})` : ''
          }`,
        ],
        ['Alamat', data.alamatMitra || '-'],
        ...(data.teleponMitra.trim()
          ? ([['Telepon / Kontak', data.teleponMitra.trim()]] as Array<
              [string, string]
            >)
          : []),
      ]),
      pText(
        `Dalam hal ini bertindak untuk dan atas nama ${
          data.namaMitra || 'Lembaga Mitra'
        }, selanjutnya disebut PIHAK KEDUA.`,
        { indentLeft: 320, before: 60, after: 160 }
      ),
      pText(
        `PIHAK PERTAMA dan PIHAK KEDUA secara bersama-sama disebut PARA PIHAK, sepakat menjalin kemitraan pendidikan dalam rangka penguatan ekosistem Pembelajaran Mendalam (Area ${
          data.areaPm || 'Kemitraan Pembelajaran'
        }) Tahun Ajaran ${
          data.tahunAjaran || '2026/2027'
        } dengan ketentuan sebagai berikut:`
      ),
      pText('PASAL 1', {
        bold: true,
        align: AlignmentType.CENTER,
        before: 120,
        after: 20,
      }),
      pText('MAKSUD DAN TUJUAN', {
        bold: true,
        align: AlignmentType.CENTER,
        after: 80,
      }),
      pText(
        data.tujuanProgram ||
          'Meningkatkan mutu proses pembelajaran, pengalaman belajar peserta didik, serta sinergi antara sekolah dan mitra secara terencana, transparan, dan berkelanjutan.'
      ),
      pText('PASAL 2', {
        bold: true,
        align: AlignmentType.CENTER,
        before: 120,
        after: 20,
      }),
      pText('RUANG LINGKUP DAN BENTUK KONTRIBUSI', {
        bold: true,
        align: AlignmentType.CENTER,
        after: 80,
      }),
      pText(
        `Kerja sama ini dilaksanakan pada program "${
          data.namaProgram || 'Kemitraan Sekolah'
        }"${data.kodeProgram ? ` (${data.kodeProgram})` : ''}${
          data.sasaran ? ` dengan sasaran ${data.sasaran}` : ''
        }, meliputi ruang lingkup sebagai berikut:`,
        { after: 60 }
      ),
      ...(scopeItems.length > 0
        ? scopeItems
        : [
            data.kontribusiMitra ||
              'Dukungan sumber daya, narasumber, dan pendampingan kegiatan.',
            'Pelaksanaan kegiatan kolaboratif yang terdokumentasi dan dievaluasi bersama.',
          ]
      ).map((item, idx) =>
        pText(`${idx + 1}. ${item}`, { indentLeft: 360, after: 50 })
      ),
      pText('PASAL 3', {
        bold: true,
        align: AlignmentType.CENTER,
        before: 120,
        after: 20,
      }),
      pText('PERAN DAN TANGGUNG JAWAB PARA PIHAK', {
        bold: true,
        align: AlignmentType.CENTER,
        after: 80,
      }),
      pText(
        `1. PIHAK PERTAMA berkewajiban memfasilitasi: ${
          data.dukunganSekolah ||
          'koordinasi jadwal, penyediaan tempat/sarana pendukung, pendampingan peserta didik, serta dokumentasi dan pelaporan kegiatan.'
        }`,
        { indentLeft: 320, after: 60 }
      ),
      pText(
        `2. PIHAK KEDUA berkewajiban memberikan kontribusi berupa: ${
          data.kontribusiMitra ||
          'dukungan keahlian, narasumber, fasilitas, atau kontribusi non-finansial/finansial sesuai kesepakatan program.'
        }`,
        { indentLeft: 320 }
      ),
      pText('PASAL 4', {
        bold: true,
        align: AlignmentType.CENTER,
        before: 120,
        after: 20,
      }),
      pText('JANGKA WAKTU DAN PEMBIAYAAN', {
        bold: true,
        align: AlignmentType.CENTER,
        after: 80,
      }),
      pText(
        `1. Perjanjian Kerja Sama ini berlaku sejak tanggal ${formatLongDateID(
          data.tanggalMulaiMou
        )} sampai dengan tanggal ${formatLongDateID(
          data.tanggalBerakhirMou
        )}, dan dapat diperpanjang berdasarkan kesepakatan bersama PARA PIHAK.`,
        { indentLeft: 320, after: 60 }
      ),
      pText(
        `2. Pembiayaan yang timbul dari pelaksanaan kerja sama ini bersumber dari: ${
          data.sumberPembiayaan ||
          'RKAS / Dana BOS Sekolah dan/atau swadaya mitra sesuai ketentuan peraturan perundang-undangan.'
        }`,
        { indentLeft: 320 }
      ),
      pText('PASAL 5', {
        bold: true,
        align: AlignmentType.CENTER,
        before: 120,
        after: 20,
      }),
      pText('MONITORING, EVALUASI, DAN PENUTUP', {
        bold: true,
        align: AlignmentType.CENTER,
        after: 80,
      }),
      pText(
        'Pelaksanaan kerja sama ini dimonitor dan dievaluasi secara berkala oleh PARA PIHAK bersama Pengawas Sekolah Pembina melalui sistem MITRA KITA. Demikian Perjanjian Kerja Sama ini dibuat dalam rangkap 2 (dua) bermeterai cukup dan memiliki kekuatan hukum yang sama untuk dilaksanakan dengan penuh tanggung jawab.'
      )
    );
  } else if (data.docType === 'UNDANGAN') {
    children.push(
      pText(`${cityPrefix}${dateLong}`, {
        align: AlignmentType.RIGHT,
        after: 120,
      }),
      keyValueTable(
        [
          ['Nomor', data.nomorSurat || '....../UND/2026'],
          ['Lampiran', data.lampiran || '-'],
          [
            'Perihal',
            data.perihal ||
              `Undangan Kemitraan ${data.namaKegiatan || data.namaProgram}`,
          ],
        ],
        18
      ),
      pText('Kepada Yth.', { before: 180, after: 30 }),
      pText(
        `${data.jabatanMitra ? `${data.jabatanMitra} ` : ''}${
          data.namaMitra || 'Pimpinan Lembaga Mitra'
        }`,
        { bold: true, after: 30 }
      ),
      ...(data.penanggungJawabMitra.trim()
        ? [pText(`u.p. ${data.penanggungJawabMitra.trim()}`, { after: 30 })]
        : []),
      pText(`di ${data.alamatMitra.trim() || 'Tempat'}`, { after: 200 }),
      pText('Dengan hormat,', { after: 100 }),
      pText(
        `Dalam rangka pelaksanaan program kemitraan "${
          data.namaProgram || 'Kemitraan Pembelajaran'
        }" (Area ${data.areaPm || 'Kemitraan Pembelajaran'}) Tahun Ajaran ${
          data.tahunAjaran || '2026/2027'
        } di ${
          data.namaSekolah || 'sekolah kami'
        }, kami bermaksud mengundang Bapak/Ibu selaku mitra strategis sekolah untuk berkenan hadir dan berpartisipasi pada kegiatan yang akan dilaksanakan pada:`
      ),
      keyValueTable([
        [
          'Hari / Tanggal',
          `${getIndonesianDayName(data.tanggalKegiatan)}, ${formatLongDateID(
            data.tanggalKegiatan
          )}`,
        ],
        ['Waktu', data.waktuKegiatan || '08.00 WITA – Selesai'],
        [
          'Tempat',
          data.lokasiKegiatan || `Aula ${data.namaSekolah || 'Sekolah'}`,
        ],
        [
          'Kegiatan / Acara',
          data.namaKegiatan ||
            data.namaProgram ||
            'Koordinasi & Pelaksanaan Kemitraan',
        ],
        ...(data.sasaran.trim()
          ? ([['Peserta / Sasaran', data.sasaran.trim()]] as Array<
              [string, string]
            >)
          : []),
      ]),
      ...(data.agendaAtauRingkasan.trim()
        ? [pText(data.agendaAtauRingkasan.trim(), { before: 120 })]
        : []),
      ...(data.kontribusiMitra.trim()
        ? [
            pText(
              `Adapun dukungan/peran yang diharapkan: ${data.kontribusiMitra.trim()}`,
              { before: 80 }
            ),
          ]
        : []),
      pText(
        'Demikian surat undangan ini kami sampaikan. Atas perhatian, dukungan, dan kerja sama Bapak/Ibu dalam memajukan kualitas pembelajaran peserta didik, kami ucapkan terima kasih.',
        { before: 120 }
      )
    );
  } else {
    // BERITA ACARA
    children.push(
      pText('BERITA ACARA PELAKSANAAN KEGIATAN KEMITRAAN', {
        bold: true,
        size: 26,
        align: AlignmentType.CENTER,
        after: 40,
      }),
      pText(`Nomor: ${data.nomorSurat || '....../BA/2026'}`, {
        size: 22,
        align: AlignmentType.CENTER,
        after: 220,
      }),
      pText(
        `Pada hari ini, ${getIndonesianDayName(
          data.tanggalKegiatan
        )}, tanggal ${formatLongDateID(data.tanggalKegiatan)}, bertempat di ${
          data.lokasiKegiatan || data.namaSekolah || 'lingkungan sekolah'
        }, telah dilaksanakan kegiatan kemitraan sekolah antara ${
          data.namaSekolah || 'Sekolah'
        } dan ${data.namaMitra || 'Mitra Sekolah'} dengan rincian sebagai berikut:`
      ),
      keyValueTable([
        ['Nama Kegiatan', data.namaKegiatan || data.namaProgram || '-'],
        [
          'Program Terkait',
          `${data.kodeProgram ? `${data.kodeProgram} — ` : ''}${
            data.namaProgram || '-'
          }`,
        ],
        ['Area Kepemimpinan PM', data.areaPm || 'Kemitraan Pembelajaran'],
        [
          'Mitra Terlibat',
          `${data.namaMitra || '-'}${
            data.penanggungJawabMitra
              ? ` (PJ: ${data.penanggungJawabMitra})`
              : ''
          }`,
        ],
        [
          'Waktu & Lokasi',
          `${data.waktuKegiatan || 'Sesuai jadwal'} · ${
            data.lokasiKegiatan || data.namaSekolah || '-'
          }`,
        ],
        [
          'Jumlah Peserta',
          data.jumlahPeserta ? `${data.jumlahPeserta} orang` : '-',
        ],
      ]),
      pText('A. Ringkasan Jalannya Kegiatan', {
        bold: true,
        before: 160,
        after: 50,
      }),
      pText(
        data.agendaAtauRingkasan ||
          'Kegiatan berjalan dengan tertib, kolaboratif, dan mendapat partisipasi aktif dari seluruh unsur sekolah dan mitra.',
        { indentLeft: 320 }
      ),
      pText('B. Hasil & Capaian Kegiatan', {
        bold: true,
        before: 100,
        after: 50,
      }),
      pText(
        data.hasilKegiatan ||
          'Tercapainya tujuan kolaborasi kemitraan serta tersusunnya dokumentasi pelaksanaan kegiatan.',
        { indentLeft: 320 }
      ),
      pText('C. Catatan & Rencana Tindak Lanjut', {
        bold: true,
        before: 100,
        after: 50,
      }),
      pText(
        data.tindakLanjut ||
          'Dilakukan evaluasi berkelanjutan dan penjadwalan kegiatan kolaborasi lanjutan bersama mitra.',
        { indentLeft: 320 }
      ),
      pText(
        'Demikian Berita Acara ini dibuat dengan sebenar-benarnya sebagai bukti resmi pelaksanaan kemitraan sekolah untuk dipergunakan sebagaimana mestinya.',
        { before: 120 }
      )
    );
  }

  // --- BLOK TANDA TANGAN ---
  const makeSignCell = (
    topLine: string,
    roleLine: string,
    subRoleLine: string,
    name: string,
    bottomLine: string
  ) =>
    new TableCell({
      borders: NO_BORDERS,
      width: { size: 50, type: WidthType.PERCENTAGE },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text: topLine,
              size: 22,
              font: FORMAL_FONT,
              color: '111827',
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text: roleLine,
              bold: true,
              size: 22,
              font: FORMAL_FONT,
              color: '111827',
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 900 },
          children: [
            new TextRun({
              text: subRoleLine,
              size: 21,
              font: FORMAL_FONT,
              color: '111827',
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text: name || '....................................',
              bold: true,
              underline: {},
              size: 22,
              font: FORMAL_FONT,
              color: '111827',
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text: bottomLine,
              size: 20,
              font: FORMAL_FONT,
              color: '374151',
            }),
          ],
        }),
      ],
    });

  children.push(new Paragraph({ spacing: { before: 240 }, children: [] }));

  if (data.docType === 'UNDANGAN') {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              data.tampilkanPengawas
                ? makeSignCell(
                    'Mengetahui,',
                    'Pengawas Sekolah',
                    ' ',
                    data.namaPengawas.trim(),
                    `NIP. ${data.nipPengawas.trim() || '........................'}`
                  )
                : new TableCell({
                    borders: NO_BORDERS,
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    children: [new Paragraph({ children: [] })],
                  }),
              makeSignCell(
                `${cityPrefix}${dateLong}`,
                `Kepala ${data.namaSekolah || 'Sekolah'}`,
                ' ',
                data.kepalaSekolah.trim(),
                `NIP. ${data.nipKepalaSekolah.trim() || '........................'}`
              ),
            ],
          }),
        ],
      })
    );
  } else {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              makeSignCell(
                ' ',
                data.docType === 'MOU' ? 'PIHAK PERTAMA,' : 'Pihak Sekolah,',
                `Kepala ${data.namaSekolah || 'Sekolah'}`,
                data.kepalaSekolah.trim(),
                `NIP. ${data.nipKepalaSekolah.trim() || '........................'}`
              ),
              makeSignCell(
                `${cityPrefix}${dateLong}`,
                data.docType === 'MOU' ? 'PIHAK KEDUA,' : 'Pihak Mitra,',
                `${data.jabatanMitra || 'Pimpinan'} ${data.namaMitra || 'Mitra'}`,
                data.penanggungJawabMitra.trim(),
                data.namaMitra || ''
              ),
            ],
          }),
        ],
      })
    );

    if (data.tampilkanPengawas) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 320, after: 20 },
          children: [
            new TextRun({
              text: 'Mengetahui,',
              size: 22,
              font: FORMAL_FONT,
              color: '111827',
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 900 },
          children: [
            new TextRun({
              text: 'Pengawas Sekolah Pembina',
              bold: true,
              size: 22,
              font: FORMAL_FONT,
              color: '111827',
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text:
                data.namaPengawas.trim() ||
                '....................................',
              bold: true,
              underline: {},
              size: 22,
              font: FORMAL_FONT,
              color: '111827',
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text: `NIP. ${data.nipPengawas.trim() || '........................'}`,
              size: 20,
              font: FORMAL_FONT,
              color: '374151',
            }),
          ],
        })
      );
    }
  }

  const wordDoc = new Document({
    creator: 'HERIANSYAH. S.Si., S.Pd., M.Pd',
    title: `${data.docType} - ${data.namaMitra || data.namaSekolah}`,
    description: 'Dokumen Resmi Kemitraan Sekolah MITRA KITA',
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1134, // ~2cm
              right: 1134,
              bottom: 1134,
              left: 1134,
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: 'Dokumen Resmi Kemitraan · MITRA KITA   |   Halaman ',
                    italics: true,
                    size: 16,
                    color: '6B7280',
                    font: FORMAL_FONT,
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    italics: true,
                    size: 16,
                    color: '6B7280',
                    font: FORMAL_FONT,
                  }),
                  new TextRun({
                    text: ' dari ',
                    italics: true,
                    size: 16,
                    color: '6B7280',
                    font: FORMAL_FONT,
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    italics: true,
                    size: 16,
                    color: '6B7280',
                    font: FORMAL_FONT,
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(wordDoc);
  triggerDownload(blob, buildFilename(data, 'docx'));
}
