import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileCheck2,
  FileSignature,
  FileText,
  Mail,
  Maximize2,
  Minimize2,
  Printer,
  RefreshCw,
  Users,
} from 'lucide-react';
import { useMitraKita } from '../context/MitraKitaContext';
import {
  EvidenceType,
  Partner,
  PartnershipActivity,
  PartnershipProgram,
} from '../types/mitraKita';
import {
  exportPartnershipDocToPdf,
  exportPartnershipDocToWord,
  formatLongDateID,
  getIndonesianDayName,
  parseBulletLines,
  PartnershipDocType,
  PartnershipDocumentData,
} from '../utils/documentExporters';
import { getTodayISO } from '../utils/formatters';

const REPORT_META_STORAGE_KEY = 'mitra_kita_report_meta_v1';
const DOC_PREFS_STORAGE_KEY = 'mitra_kita_doc_prefs_v1';

interface StoredReportMeta {
  printCity?: string;
  tahunAjaran?: string;
  perSchool?: Record<
    string,
    {
      alamatSekolah?: string;
      npsn?: string;
    }
  >;
}

interface StoredDocPrefs {
  instansiInduk?: string;
  kota?: string;
}

function readStoredReportMeta(): StoredReportMeta {
  try {
    const raw = window.localStorage.getItem(REPORT_META_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as StoredReportMeta;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function readStoredDocPrefs(): StoredDocPrefs {
  try {
    const raw = window.localStorage.getItem(DOC_PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as StoredDocPrefs;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveDocPrefs(prefs: StoredDocPrefs): void {
  try {
    window.localStorage.setItem(DOC_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

function getDefaultDocNumber(type: PartnershipDocType, isoDate: string): string {
  const year = (isoDate || getTodayISO()).slice(0, 4) || String(new Date().getFullYear());
  if (type === 'MOU') return `001/MoU-KM/MK/${year}`;
  if (type === 'UNDANGAN') return `001/UND-KM/MK/${year}`;
  return `001/BA-KM/MK/${year}`;
}

function addOneYearISO(isoDate: string): string {
  const clean = (isoDate || '').trim() || getTodayISO();
  const parsed = new Date(`${clean.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return getTodayISO();
  parsed.setFullYear(parsed.getFullYear() + 1);
  return parsed.toISOString().slice(0, 10);
}

function defaultJabatanForCategory(category?: string): string {
  switch (category) {
    case 'Komite Sekolah':
      return 'Ketua Komite Sekolah';
    case 'Orang Tua':
      return 'Perwakilan Orang Tua / Wali Murid';
    case 'Puskesmas':
      return 'Kepala Puskesmas';
    case 'Pemerintah Desa/Kelurahan':
      return 'Kepala Desa / Lurah';
    case 'Perguruan Tinggi':
      return 'Pimpinan / Dekan / Ketua LPPM';
    case 'UMKM':
    case 'Dunia Usaha':
      return 'Pimpinan / Pemilik Usaha';
    case 'Komunitas Pendidikan':
    case 'Organisasi Masyarakat':
      return 'Ketua / Koordinator';
    default:
      return 'Pimpinan / Penanggung Jawab';
  }
}

function buildScopeFromRecords(
  partner?: Partner,
  program?: PartnershipProgram
): string {
  const lines: string[] = [];
  if (program?.bentukKontribusi?.trim()) {
    lines.push(program.bentukKontribusi.trim());
  }
  if (program?.strategiPelaksanaan?.trim()) {
    lines.push(program.strategiPelaksanaan.trim());
  }
  if (partner?.jenisKontribusi?.trim() && !lines.includes(partner.jenisKontribusi.trim())) {
    lines.push(partner.jenisKontribusi.trim());
  }
  if (partner?.potensiKerjaSama?.trim()) {
    lines.push(partner.potensiKerjaSama.trim());
  }
  if (lines.length === 0) {
    lines.push(
      'Pendampingan, penyediaan narasumber, dan penguatan praktik pembelajaran bersama peserta didik.',
      'Dukungan sarana, sumber belajar, atau fasilitas pendukung sesuai kesepakatan program.',
      'Dokumentasi, monitoring, dan evaluasi berkala bersama sekolah dan Pengawas Sekolah Pembina.'
    );
  }
  return lines.join('\n');
}

const DOC_TEMPLATES: Array<{
  id: PartnershipDocType;
  title: string;
  shortLabel: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'MOU',
    title: 'Perjanjian Kerja Sama (MoU / PKS)',
    shortLabel: 'MoU / PKS',
    description:
      'Draft kerja sama resmi 5 pasal lengkap dengan kop sekolah, rincian kontribusi, jangka waktu, dan tanda tangan 3 pihak.',
    icon: FileSignature,
  },
  {
    id: 'UNDANGAN',
    title: 'Surat Undangan Mitra',
    shortLabel: 'Surat Undangan',
    description:
      'Surat resmi sekolah untuk mengundang mitra hadir dalam rapat koordinasi, penyuluhan, atau pelaksanaan kegiatan.',
    icon: Mail,
  },
  {
    id: 'BERITA_ACARA',
    title: 'Berita Acara Kegiatan',
    shortLabel: 'Berita Acara',
    description:
      'Dokumen resmi pengesahan pelaksanaan kegiatan kemitraan beserta capaian, jumlah peserta, dan rencana tindak lanjut.',
    icon: FileCheck2,
  },
];

type EditorSectionId = 'kop' | 'isi' | 'ttd';

export const DocumentsPage: React.FC = () => {
  const { dataset, session, schoolNameSuggestions, addEvidence, notify } =
    useMitraKita();

  const today = useMemo(() => getTodayISO(), []);
  const storedReportMeta = useMemo(() => readStoredReportMeta(), []);
  const storedDocPrefs = useMemo(() => readStoredDocPrefs(), []);

  // Selected source data
  const [docType, setDocType] = useState<PartnershipDocType>('MOU');
  const [selectedSchool, setSelectedSchool] = useState<string>(() => {
    if (schoolNameSuggestions.length > 0) return schoolNameSuggestions[0];
    return dataset.schoolProfile.namaSekolah || '';
  });
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>('');
  const [selectedProgramId, setSelectedProgramId] = useState<string>('');
  const [selectedActivityId, setSelectedActivityId] = useState<string>('');

  // UI state
  const [fullscreenPreview, setFullscreenPreview] = useState(false);
  const [exportingWord, setExportingWord] = useState(false);
  const [savedEvidenceFlag, setSavedEvidenceFlag] = useState(false);
  const [openSections, setOpenSections] = useState<Record<EditorSectionId, boolean>>({
    kop: true,
    isi: true,
    ttd: false,
  });

  // Filtered collections by selected school
  const schoolPartners = useMemo(() => {
    if (!selectedSchool) return dataset.partners;
    const norm = selectedSchool.trim().toLowerCase();
    return dataset.partners.filter(
      (p) => (p.namaSekolah || '').trim().toLowerCase() === norm
    );
  }, [dataset.partners, selectedSchool]);

  const schoolPrograms = useMemo(() => {
    if (!selectedSchool) return dataset.programs;
    const norm = selectedSchool.trim().toLowerCase();
    return dataset.programs.filter(
      (p) => (p.namaSekolah || '').trim().toLowerCase() === norm
    );
  }, [dataset.programs, selectedSchool]);

  const filteredActivities = useMemo(() => {
    let list = dataset.activities;
    if (selectedSchool) {
      const norm = selectedSchool.trim().toLowerCase();
      list = list.filter(
        (a) => (a.namaSekolah || '').trim().toLowerCase() === norm
      );
    }
    if (selectedProgramId) {
      const byProgram = list.filter((a) => a.programId === selectedProgramId);
      if (byProgram.length > 0) return byProgram;
    }
    return list;
  }, [dataset.activities, selectedSchool, selectedProgramId]);

  const selectedPartner = useMemo(
    () => dataset.partners.find((p) => p.id === selectedPartnerId),
    [dataset.partners, selectedPartnerId]
  );

  const selectedProgram = useMemo(
    () => dataset.programs.find((p) => p.id === selectedProgramId),
    [dataset.programs, selectedProgramId]
  );

  const selectedActivity = useMemo(
    () => dataset.activities.find((a) => a.id === selectedActivityId),
    [dataset.activities, selectedActivityId]
  );

  const resolveSchoolMeta = (schoolName: string) => {
    const key = schoolName.trim().toLowerCase();
    const fromReport =
      storedReportMeta.perSchool?.[key] ||
      storedReportMeta.perSchool?.['__DEFAULT__'];
    const profileMatches =
      (dataset.schoolProfile.namaSekolah || '').trim().toLowerCase() === key ||
      !schoolName.trim();
    return {
      alamatSekolah:
        fromReport?.alamatSekolah?.trim() ||
        (profileMatches ? dataset.schoolProfile.alamatSekolah : '') ||
        '',
      npsn:
        fromReport?.npsn?.trim() ||
        (profileMatches ? dataset.schoolProfile.npsn : '') ||
        '',
      kota:
        storedDocPrefs.kota?.trim() ||
        storedReportMeta.printCity?.trim() ||
        '',
      tahunAjaran:
        storedReportMeta.tahunAjaran?.trim() ||
        dataset.schoolProfile.tahunAjaran ||
        '2026/2027',
    };
  };

  const buildDocumentDataFromSelection = (
    type: PartnershipDocType,
    schoolName: string,
    partner?: Partner,
    program?: PartnershipProgram,
    activity?: PartnershipActivity,
    prev?: PartnershipDocumentData
  ): PartnershipDocumentData => {
    const effectiveSchool =
      schoolName.trim() ||
      program?.namaSekolah ||
      partner?.namaSekolah ||
      activity?.namaSekolah ||
      dataset.schoolProfile.namaSekolah ||
      '';
    const meta = resolveSchoolMeta(effectiveSchool);
    const docDate = prev?.tanggalDokumen || today;
    const actDate = activity?.tanggalPelaksanaan || docDate;

    const activityTitle =
      activity?.namaKegiatan ||
      (program ? `Pelaksanaan ${program.namaProgram}` : 'Koordinasi Kemitraan Sekolah');

    const perihalDefault =
      type === 'UNDANGAN'
        ? `Undangan Kemitraan ${activity?.namaKegiatan || program?.namaProgram || 'Sekolah'}`
        : prev?.perihal || '';

    const kontribusiGabungan = [
      partner?.jenisKontribusi?.trim(),
      program?.bentukKontribusi?.trim(),
    ]
      .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
      .join('; ');

    return {
      docType: type,
      instansiInduk:
        prev?.instansiInduk ||
        storedDocPrefs.instansiInduk ||
        'PEMERINTAH KABUPATEN / KOTA\nDINAS PENDIDIKAN DAN KEBUDAYAAN',
      namaSekolah: effectiveSchool,
      alamatSekolah: meta.alamatSekolah || prev?.alamatSekolah || '',
      npsn: meta.npsn || prev?.npsn || '',
      kota: prev?.kota || meta.kota || '',
      nomorSurat: getDefaultDocNumber(type, docDate),
      tanggalDokumen: docDate,
      lampiran: prev?.lampiran || '1 (satu) berkas',
      perihal: perihalDefault,
      tahunAjaran: meta.tahunAjaran,
      kepalaSekolah:
        prev?.kepalaSekolah || dataset.schoolProfile.kepalaSekolah || '',
      nipKepalaSekolah:
        prev?.nipKepalaSekolah || dataset.schoolProfile.nipKepalaSekolah || '',
      namaMitra: partner?.nama || '',
      kategoriMitra: partner?.kategori || '',
      penanggungJawabMitra: partner?.penanggungJawab || '',
      jabatanMitra: defaultJabatanForCategory(partner?.kategori),
      alamatMitra: partner?.alamat || '',
      teleponMitra: partner?.telepon || '',
      tampilkanPengawas: prev ? prev.tampilkanPengawas : true,
      namaPengawas:
        prev?.namaPengawas ||
        session?.namaPengawas ||
        dataset.schoolProfile.namaPengawas ||
        '',
      nipPengawas:
        prev?.nipPengawas ||
        session?.nip ||
        dataset.schoolProfile.nipPengawas ||
        '',
      namaProgram: program?.namaProgram || '',
      kodeProgram: program?.kodeProgram || '',
      areaPm: program?.areaPm || 'Kemitraan Pembelajaran',
      sasaran: program?.sasaran || 'Peserta didik, pendidik, dan warga sekolah',
      tujuanProgram:
        program?.tujuan ||
        'Meningkatkan mutu layanan pendidikan dan pengalaman belajar peserta didik melalui sinergi terencana antara sekolah dan mitra.',
      ruangLingkup: buildScopeFromRecords(partner, program),
      kontribusiMitra:
        kontribusiGabungan ||
        'Dukungan narasumber, pendampingan praktik belajar, serta fasilitasi kegiatan sesuai kesepakatan bersama.',
      dukunganSekolah:
        prev?.dukunganSekolah ||
        'Koordinasi jadwal pelaksanaan, penyediaan ruang/sarana pendukung di sekolah, pendampingan peserta didik, serta dokumentasi dan pelaporan kegiatan.',
      sumberPembiayaan:
        program?.sumberPembiayaan ||
        'Dana BOS / RKAS Sekolah dan/atau swadaya mitra sesuai ketentuan yang berlaku.',
      tanggalMulaiMou: docDate,
      tanggalBerakhirMou: addOneYearISO(docDate),
      namaKegiatan: activityTitle,
      tanggalKegiatan: actDate,
      waktuKegiatan: prev?.waktuKegiatan || '08.00 WITA – Selesai',
      lokasiKegiatan:
        activity?.lokasi ||
        (effectiveSchool ? `Aula ${effectiveSchool}` : 'Lingkungan Sekolah'),
      jumlahPeserta: activity?.jumlahPeserta ? String(activity.jumlahPeserta) : '',
      agendaAtauRingkasan:
        activity?.deskripsiPelaksanaan ||
        (type === 'UNDANGAN'
          ? 'Agenda kegiatan meliputi koordinasi pelaksanaan kemitraan, sesi bersama peserta didik/pendidik, serta penyelarasan rencana tindak lanjut.'
          : 'Kegiatan dilaksanakan secara kolaboratif antara pihak sekolah dan mitra dengan partisipasi aktif peserta didik serta guru pendamping.'),
      hasilKegiatan:
        activity?.hasilKegiatan ||
        program?.targetHasil ||
        'Tercapainya sasaran kegiatan kemitraan sesuai rencana program serta tersusunnya dokumentasi kegiatan.',
      tindakLanjut:
        activity?.kendala
          ? `Tindak lanjut atas kendala (${activity.kendala}): dilakukan penyesuaian teknis dan evaluasi bersama mitra pada tahap berikutnya.`
          : 'Melaksanakan refleksi bersama, menyusun jadwal kegiatan lanjutan, serta melaporkan capaian melalui sistem MITRA KITA.',
    };
  };

  // Pick initial partner/program/activity automatically once data loads
  useEffect(() => {
    if (!selectedSchool && schoolNameSuggestions.length > 0) {
      setSelectedSchool(schoolNameSuggestions[0]);
    }
  }, [selectedSchool, schoolNameSuggestions]);

  useEffect(() => {
    if (!selectedPartnerId && schoolPartners.length > 0) {
      const firstPartner = schoolPartners[0];
      setSelectedPartnerId(firstPartner.id);
      const linkedProg =
        schoolPrograms.find((pr) => pr.partnerIds.includes(firstPartner.id)) ||
        schoolPrograms[0];
      if (linkedProg) {
        setSelectedProgramId(linkedProg.id);
        const linkedAct = dataset.activities.find(
          (ac) => ac.programId === linkedProg.id
        );
        if (linkedAct) setSelectedActivityId(linkedAct.id);
      }
    }
  }, [selectedPartnerId, schoolPartners, schoolPrograms, dataset.activities]);

  const [docData, setDocData] = useState<PartnershipDocumentData>(() =>
    buildDocumentDataFromSelection(
      'MOU',
      selectedSchool,
      undefined,
      undefined,
      undefined
    )
  );

  // Sync docData whenever core selection changes
  useEffect(() => {
    setDocData((prev) =>
      buildDocumentDataFromSelection(
        docType,
        selectedSchool,
        selectedPartner,
        selectedProgram,
        selectedActivity,
        prev
      )
    );
    setSavedEvidenceFlag(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docType, selectedSchool, selectedPartnerId, selectedProgramId, selectedActivityId]);

  const updateField = <K extends keyof PartnershipDocumentData>(
    key: K,
    value: PartnershipDocumentData[K]
  ) => {
    setDocData((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'instansiInduk' || key === 'kota') {
        saveDocPrefs({
          instansiInduk: next.instansiInduk,
          kota: next.kota,
        });
      }
      return next;
    });
    setSavedEvidenceFlag(false);
  };

  const handleSchoolChange = (nextSchool: string) => {
    setSelectedSchool(nextSchool);
    const norm = nextSchool.trim().toLowerCase();
    const nextPartners = nextSchool
      ? dataset.partners.filter(
          (p) => (p.namaSekolah || '').trim().toLowerCase() === norm
        )
      : dataset.partners;
    const nextPrograms = nextSchool
      ? dataset.programs.filter(
          (p) => (p.namaSekolah || '').trim().toLowerCase() === norm
        )
      : dataset.programs;
    const firstPartner = nextPartners[0];
    setSelectedPartnerId(firstPartner?.id || '');
    const matchedProgram =
      (firstPartner &&
        nextPrograms.find((pr) => pr.partnerIds.includes(firstPartner.id))) ||
      nextPrograms[0];
    setSelectedProgramId(matchedProgram?.id || '');
    const matchedAct = matchedProgram
      ? dataset.activities.find((ac) => ac.programId === matchedProgram.id)
      : undefined;
    setSelectedActivityId(matchedAct?.id || '');
  };

  const handlePartnerChange = (partnerId: string) => {
    setSelectedPartnerId(partnerId);
    if (!partnerId) return;
    // Auto-match program linked to this partner if current program doesn't include it
    const currentIncludes =
      selectedProgram && selectedProgram.partnerIds.includes(partnerId);
    if (!currentIncludes) {
      const linkedProg = schoolPrograms.find((pr) =>
        pr.partnerIds.includes(partnerId)
      );
      if (linkedProg) {
        setSelectedProgramId(linkedProg.id);
        const linkedAct = dataset.activities.find(
          (ac) => ac.programId === linkedProg.id
        );
        setSelectedActivityId(linkedAct?.id || '');
      }
    }
  };

  const handleProgramChange = (programId: string) => {
    setSelectedProgramId(programId);
    const prog = dataset.programs.find((p) => p.id === programId);
    if (!prog) {
      setSelectedActivityId('');
      return;
    }
    if (prog.partnerIds.length > 0 && !prog.partnerIds.includes(selectedPartnerId)) {
      setSelectedPartnerId(prog.partnerIds[0]);
    }
    const linkedAct = dataset.activities.find((ac) => ac.programId === prog.id);
    setSelectedActivityId(linkedAct?.id || '');
  };

  const handleResetFromRecords = () => {
    setDocData(
      buildDocumentDataFromSelection(
        docType,
        selectedSchool,
        selectedPartner,
        selectedProgram,
        selectedActivity
      )
    );
    notify(
      'info',
      'Data dokumen disegarkan',
      'Seluruh isi dokumen telah dimuat ulang dari data Mitra, Program, dan Kegiatan terpilih.'
    );
  };

  const handleExportPdf = () => {
    try {
      exportPartnershipDocToPdf(docData);
      notify(
        'success',
        'PDF berhasil diunduh',
        `Dokumen ${
          docType === 'MOU'
            ? 'MoU / PKS'
            : docType === 'UNDANGAN'
              ? 'Surat Undangan'
              : 'Berita Acara'
        } siap dicetak atau ditandatangani.`
      );
    } catch {
      notify(
        'error',
        'Gagal mengekspor PDF',
        'Periksa isian dokumen lalu coba kembali.'
      );
    }
  };

  const handleExportWord = async () => {
    setExportingWord(true);
    try {
      await exportPartnershipDocToWord(docData);
      notify(
        'success',
        'Word (.docx) berhasil diunduh',
        'Dokumen resmi dapat langsung disunting di Microsoft Word atau Google Docs.'
      );
    } catch {
      notify(
        'error',
        'Gagal mengekspor Word',
        'Terjadi kendala saat menyusun file .docx.'
      );
    } finally {
      setExportingWord(false);
    }
  };

  const handleRecordToEvidence = () => {
    if (!selectedProgramId || !selectedProgram) {
      notify(
        'info',
        'Pilih Program Kemitraan terlebih dahulu',
        'Agar tercatat otomatis di Bukti & Dokumentasi, pilih Program Kemitraan pada panel Sumber Data.'
      );
      return;
    }
    const jenis: EvidenceType =
      docType === 'MOU'
        ? 'Dokumen Kerja Sama'
        : docType === 'UNDANGAN'
          ? 'Dokumen Pendukung Lainnya'
          : 'Laporan Kegiatan';

    const labelPrefix =
      docType === 'MOU'
        ? 'Draft MoU / PKS'
        : docType === 'UNDANGAN'
          ? 'Surat Undangan Mitra'
          : 'Berita Acara Kegiatan';

    const ok = addEvidence({
      namaSekolah: docData.namaSekolah || selectedProgram.namaSekolah,
      namaDokumen: `${labelPrefix} — ${
        docData.namaMitra || selectedProgram.namaProgram
      }`,
      jenis,
      programId: selectedProgram.id,
      activityId: selectedActivity?.id || undefined,
      tanggalUnggah: docData.tanggalDokumen || today,
      keterangan: `Nomor: ${docData.nomorSurat || '-'} · Program: ${
        selectedProgram.namaProgram
      }${docData.namaMitra ? ` · Mitra: ${docData.namaMitra}` : ''}. Dibuat melalui Generator Dokumen MITRA KITA.`,
    });

    if (ok) {
      setSavedEvidenceFlag(true);
    }
  };

  const toggleSection = (id: EditorSectionId) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const scopeLines = useMemo(
    () => parseBulletLines(docData.ruangLingkup),
    [docData.ruangLingkup]
  );

  const instansiLines = useMemo(
    () =>
      docData.instansiInduk
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean),
    [docData.instansiInduk]
  );

  const cityPrefix = docData.kota.trim() ? `${docData.kota.trim()}, ` : '';
  const longDocDate = formatLongDateID(docData.tanggalDokumen);
  const docDayName = getIndonesianDayName(docData.tanggalDokumen);
  const longActDate = formatLongDateID(docData.tanggalKegiatan);
  const actDayName = getIndonesianDayName(docData.tanggalKegiatan);

  const inputClass =
    'w-full rounded-lg border border-[#D4DDD7] bg-white px-3 py-2 text-sm text-[#14221B] placeholder:text-[#8A9A91] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15';
  const labelClass = 'mb-1 block text-xs font-semibold text-[#334A3E]';

  return (
    <div className="space-y-5">
      {/* Top Header & Actions */}
      <div className="no-print flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-[#52635A]">
            Penyusunan otomatis dokumen resmi kemitraan sekolah dari data Mitra,
            Program, dan Kegiatan.
          </p>
          <h2 className="mt-0.5 text-xl font-bold tracking-tight text-[#14221B]">
            Generator Dokumen &amp; MoU Kemitraan
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRecordToEvidence}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              savedEvidenceFlag
                ? 'border-[#86EFAC] bg-[#ECFDF5] text-[#14532D]'
                : 'border-[#C8DDD0] bg-[#F4FAF6] text-[#14532D] hover:bg-[#E7F5EC]'
            }`}
          >
            {savedEvidenceFlag ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <Archive className="h-4 w-4 shrink-0" />
            )}
            <span>
              {savedEvidenceFlag ? 'Tercatat di Bukti' : 'Catat ke Bukti'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#0F3F22] whitespace-nowrap"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>Unduh PDF</span>
          </button>

          <button
            type="button"
            onClick={() => void handleExportWord()}
            disabled={exportingWord}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2 text-xs font-semibold text-[#1E40AF] transition-colors hover:bg-[#DBEAFE] disabled:opacity-60 whitespace-nowrap"
          >
            <FileText className="h-4 w-4 shrink-0" />
            <span>{exportingWord ? 'Menyusun...' : 'Unduh Word (.docx)'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4DDD7] bg-white px-3.5 py-2 text-xs font-semibold text-[#14221B] transition-colors hover:bg-[#F3F6F4] whitespace-nowrap"
          >
            <Printer className="h-4 w-4 shrink-0 text-[#52635A]" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Template Switcher Cards */}
      <div className="no-print grid grid-cols-1 gap-3 md:grid-cols-3">
        {DOC_TEMPLATES.map((tpl) => {
          const Icon = tpl.icon;
          const active = docType === tpl.id;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => setDocType(tpl.id)}
              className={`group flex items-start gap-3.5 rounded-xl border p-4 text-left transition-all ${
                active
                  ? 'border-[#14532D] bg-[#F2FBF5] ring-2 ring-[#14532D]/15'
                  : 'border-[#DCE5DF] bg-white hover:border-[#B6C9BD] hover:bg-[#FAFDFB]'
              }`}
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                  active
                    ? 'bg-[#14532D] text-white'
                    : 'bg-[#EEF5F0] text-[#14532D] group-hover:bg-[#E1EFE6]'
                }`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#14221B]">
                  {tpl.title}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#52635A]">
                  {tpl.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Split Workspace: Editor (Left) + Formal A4 Live Preview (Right) */}
      <div
        className={`grid grid-cols-1 gap-5 ${
          fullscreenPreview ? '' : 'xl:grid-cols-12'
        }`}
      >
        {/* LEFT COLUMN — AUTO-FILL SELECTOR & EDITOR */}
        {!fullscreenPreview && (
          <div className="no-print space-y-4 xl:col-span-5">
            {/* 1. Smart Source Selector Card */}
            <div className="rounded-xl border border-[#DCE5DF] bg-white p-4 shadow-[0_1px_2px_rgba(16,38,26,0.03)]">
              <div className="flex items-center justify-between gap-2 border-b border-[#EDF2EE] pb-3">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-[#14532D]" />
                  <h3 className="text-sm font-bold text-[#14221B]">
                    Sumber Data Otomatis
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleResetFromRecords}
                  title="Muat ulang isi dokumen dari data Mitra, Program, dan Kegiatan yang dipilih"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4DDD7] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#334A3E] hover:bg-[#F3F6F4]"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#14532D]" />
                  <span>Muat Ulang</span>
                </button>
              </div>

              <div className="mt-3.5 space-y-3">
                <div>
                  <label className={labelClass}>Sekolah</label>
                  <select
                    value={selectedSchool}
                    onChange={(e) => handleSchoolChange(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Semua Sekolah Binaan</option>
                    {schoolNameSuggestions.map((school) => (
                      <option key={school} value={school}>
                        {school}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>
                    Mitra ({schoolPartners.length} tersedia)
                  </label>
                  <select
                    value={selectedPartnerId}
                    onChange={(e) => handlePartnerChange(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">— Pilih Mitra / Isi Manual —</option>
                    {schoolPartners.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nama} ({p.kategori})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>
                    Program Kemitraan ({schoolPrograms.length} tersedia)
                  </label>
                  <select
                    value={selectedProgramId}
                    onChange={(e) => handleProgramChange(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">— Pilih Program / Isi Manual —</option>
                    {schoolPrograms.map((pr) => (
                      <option key={pr.id} value={pr.id}>
                        {pr.kodeProgram ? `${pr.kodeProgram} — ` : ''}
                        {pr.namaProgram}
                      </option>
                    ))}
                  </select>
                </div>

                {(docType === 'UNDANGAN' || docType === 'BERITA_ACARA') && (
                  <div>
                    <label className={labelClass}>
                      Kegiatan Terkait ({filteredActivities.length} tersedia)
                    </label>
                    <select
                      value={selectedActivityId}
                      onChange={(e) => setSelectedActivityId(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">— Pilih Kegiatan / Isi Manual —</option>
                      {filteredActivities.map((act) => (
                        <option key={act.id} value={act.id}>
                          {act.namaKegiatan} ({act.tanggalPelaksanaan})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* 2. Kop & Identitas Surat */}
            <div className="overflow-hidden rounded-xl border border-[#DCE5DF] bg-white shadow-[0_1px_2px_rgba(16,38,26,0.03)]">
              <button
                type="button"
                onClick={() => toggleSection('kop')}
                className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-[#FAFDFB]"
              >
                <span className="flex items-center gap-2 text-sm font-bold text-[#14221B]">
                  <FileText className="h-4 w-4 text-[#14532D]" />
                  <span>Kop Sekolah &amp; Identitas Surat</span>
                </span>
                {openSections.kop ? (
                  <ChevronUp className="h-4 w-4 text-[#52635A]" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#52635A]" />
                )}
              </button>

              {openSections.kop && (
                <div className="space-y-3 border-t border-[#EDF2EE] p-4">
                  <div>
                    <label className={labelClass}>
                      Kop Instansi Induk (2 baris)
                    </label>
                    <textarea
                      rows={2}
                      value={docData.instansiInduk}
                      onChange={(e) => updateField('instansiInduk', e.target.value)}
                      placeholder="PEMERINTAH KABUPATEN SIDENRENG RAPPANG&#10;DINAS PENDIDIKAN DAN KEBUDAYAAN"
                      className={inputClass}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className={labelClass}>Nama Sekolah</label>
                      <input
                        type="text"
                        list="mitra-kita-school-list"
                        value={docData.namaSekolah}
                        onChange={(e) => updateField('namaSekolah', e.target.value)}
                        placeholder="UPT SD Negeri ..."
                        className={inputClass}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelClass}>Alamat Sekolah</label>
                      <input
                        type="text"
                        value={docData.alamatSekolah}
                        onChange={(e) => updateField('alamatSekolah', e.target.value)}
                        placeholder="Jl. Pendidikan No. 1, Kec. ..."
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>NPSN</label>
                      <input
                        type="text"
                        value={docData.npsn}
                        onChange={(e) => updateField('npsn', e.target.value)}
                        placeholder="4030xxxx"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Kota / Kecamatan</label>
                      <input
                        type="text"
                        value={docData.kota}
                        onChange={(e) => updateField('kota', e.target.value)}
                        placeholder="Pangkajene / Sidrap"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Nomor Dokumen / Surat</label>
                      <input
                        type="text"
                        value={docData.nomorSurat}
                        onChange={(e) => updateField('nomorSurat', e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Tanggal Dokumen</label>
                      <input
                        type="date"
                        value={docData.tanggalDokumen}
                        onChange={(e) =>
                          updateField('tanggalDokumen', e.target.value)
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Tahun Ajaran</label>
                      <input
                        type="text"
                        value={docData.tahunAjaran}
                        onChange={(e) => updateField('tahunAjaran', e.target.value)}
                        placeholder="2026/2027"
                        className={inputClass}
                      />
                    </div>
                    {docType === 'UNDANGAN' && (
                      <>
                        <div>
                          <label className={labelClass}>Lampiran</label>
                          <input
                            type="text"
                            value={docData.lampiran}
                            onChange={(e) => updateField('lampiran', e.target.value)}
                            placeholder="1 (satu) berkas / -"
                            className={inputClass}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className={labelClass}>Perihal Surat</label>
                          <input
                            type="text"
                            value={docData.perihal}
                            onChange={(e) => updateField('perihal', e.target.value)}
                            placeholder="Undangan Kemitraan Kegiatan..."
                            className={inputClass}
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 3. Isi Dokumen & Kontribusi */}
            <div className="overflow-hidden rounded-xl border border-[#DCE5DF] bg-white shadow-[0_1px_2px_rgba(16,38,26,0.03)]">
              <button
                type="button"
                onClick={() => toggleSection('isi')}
                className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-[#FAFDFB]"
              >
                <span className="flex items-center gap-2 text-sm font-bold text-[#14221B]">
                  <Calendar className="h-4 w-4 text-[#14532D]" />
                  <span>
                    {docType === 'MOU'
                      ? 'Isi MoU, Ruang Lingkup & Kontribusi'
                      : docType === 'UNDANGAN'
                        ? 'Jadwal, Agenda & Peran Mitra'
                        : 'Rincian Pelaksanaan, Hasil & Tindak Lanjut'}
                  </span>
                </span>
                {openSections.isi ? (
                  <ChevronUp className="h-4 w-4 text-[#52635A]" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#52635A]" />
                )}
              </button>

              {openSections.isi && (
                <div className="space-y-3 border-t border-[#EDF2EE] p-4">
                  <div>
                    <label className={labelClass}>Nama Program Kemitraan</label>
                    <input
                      type="text"
                      value={docData.namaProgram}
                      onChange={(e) => updateField('namaProgram', e.target.value)}
                      placeholder="Nama program kemitraan sekolah"
                      className={inputClass}
                    />
                  </div>

                  {docType === 'MOU' ? (
                    <>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className={labelClass}>Berlaku Mulai</label>
                          <input
                            type="date"
                            value={docData.tanggalMulaiMou}
                            onChange={(e) =>
                              updateField('tanggalMulaiMou', e.target.value)
                            }
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Berlaku Sampai</label>
                          <input
                            type="date"
                            value={docData.tanggalBerakhirMou}
                            onChange={(e) =>
                              updateField('tanggalBerakhirMou', e.target.value)
                            }
                            className={inputClass}
                          />
                        </div>
                      </div>

                      <div>
                        <label className={labelClass}>
                          Pasal 1 — Maksud &amp; Tujuan
                        </label>
                        <textarea
                          rows={3}
                          value={docData.tujuanProgram}
                          onChange={(e) =>
                            updateField('tujuanProgram', e.target.value)
                          }
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className={labelClass}>
                          Pasal 2 — Ruang Lingkup (1 poin per baris)
                        </label>
                        <textarea
                          rows={4}
                          value={docData.ruangLingkup}
                          onChange={(e) =>
                            updateField('ruangLingkup', e.target.value)
                          }
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className={labelClass}>
                          Pasal 3 — Kewajiban / Dukungan Sekolah
                        </label>
                        <textarea
                          rows={2}
                          value={docData.dukunganSekolah}
                          onChange={(e) =>
                            updateField('dukunganSekolah', e.target.value)
                          }
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className={labelClass}>
                          Pasal 3 — Kontribusi / Peran Mitra
                        </label>
                        <textarea
                          rows={2}
                          value={docData.kontribusiMitra}
                          onChange={(e) =>
                            updateField('kontribusiMitra', e.target.value)
                          }
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className={labelClass}>
                          Pasal 4 — Sumber Pembiayaan
                        </label>
                        <input
                          type="text"
                          value={docData.sumberPembiayaan}
                          onChange={(e) =>
                            updateField('sumberPembiayaan', e.target.value)
                          }
                          className={inputClass}
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <label className={labelClass}>Nama Kegiatan / Acara</label>
                        <input
                          type="text"
                          value={docData.namaKegiatan}
                          onChange={(e) =>
                            updateField('namaKegiatan', e.target.value)
                          }
                          className={inputClass}
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className={labelClass}>Tanggal Kegiatan</label>
                          <input
                            type="date"
                            value={docData.tanggalKegiatan}
                            onChange={(e) =>
                              updateField('tanggalKegiatan', e.target.value)
                            }
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Waktu Pelaksanaan</label>
                          <input
                            type="text"
                            value={docData.waktuKegiatan}
                            onChange={(e) =>
                              updateField('waktuKegiatan', e.target.value)
                            }
                            placeholder="08.00 WITA – Selesai"
                            className={inputClass}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className={labelClass}>Tempat / Lokasi</label>
                          <input
                            type="text"
                            value={docData.lokasiKegiatan}
                            onChange={(e) =>
                              updateField('lokasiKegiatan', e.target.value)
                            }
                            className={inputClass}
                          />
                        </div>
                      </div>

                      {docType === 'UNDANGAN' ? (
                        <>
                          <div>
                            <label className={labelClass}>Peserta / Sasaran</label>
                            <input
                              type="text"
                              value={docData.sasaran}
                              onChange={(e) => updateField('sasaran', e.target.value)}
                              className={inputClass}
                            />
                          </div>
                          <div>
                            <label className={labelClass}>
                              Agenda / Keterangan Tambahan
                            </label>
                            <textarea
                              rows={3}
                              value={docData.agendaAtauRingkasan}
                              onChange={(e) =>
                                updateField('agendaAtauRingkasan', e.target.value)
                              }
                              className={inputClass}
                            />
                          </div>
                          <div>
                            <label className={labelClass}>
                              Dukungan / Peran Mitra yang Diharapkan
                            </label>
                            <textarea
                              rows={2}
                              value={docData.kontribusiMitra}
                              onChange={(e) =>
                                updateField('kontribusiMitra', e.target.value)
                              }
                              className={inputClass}
                            />
                          </div>
                        </>
                      ) : (
                        <>
                          <div>
                            <label className={labelClass}>
                              Jumlah Peserta Hadir (orang)
                            </label>
                            <input
                              type="text"
                              value={docData.jumlahPeserta}
                              onChange={(e) =>
                                updateField('jumlahPeserta', e.target.value)
                              }
                              placeholder="Contoh: 85"
                              className={inputClass}
                            />
                          </div>
                          <div>
                            <label className={labelClass}>
                              A. Ringkasan Jalannya Kegiatan
                            </label>
                            <textarea
                              rows={3}
                              value={docData.agendaAtauRingkasan}
                              onChange={(e) =>
                                updateField('agendaAtauRingkasan', e.target.value)
                              }
                              className={inputClass}
                            />
                          </div>
                          <div>
                            <label className={labelClass}>
                              B. Hasil &amp; Capaian Kegiatan
                            </label>
                            <textarea
                              rows={3}
                              value={docData.hasilKegiatan}
                              onChange={(e) =>
                                updateField('hasilKegiatan', e.target.value)
                              }
                              className={inputClass}
                            />
                          </div>
                          <div>
                            <label className={labelClass}>
                              C. Catatan &amp; Rencana Tindak Lanjut
                            </label>
                            <textarea
                              rows={2}
                              value={docData.tindakLanjut}
                              onChange={(e) =>
                                updateField('tindakLanjut', e.target.value)
                              }
                              className={inputClass}
                            />
                          </div>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* 4. Penanda Tangan (Kepala Sekolah, Mitra & Pengawas) */}
            <div className="overflow-hidden rounded-xl border border-[#DCE5DF] bg-white shadow-[0_1px_2px_rgba(16,38,26,0.03)]">
              <button
                type="button"
                onClick={() => toggleSection('ttd')}
                className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-[#FAFDFB]"
              >
                <span className="flex items-center gap-2 text-sm font-bold text-[#14221B]">
                  <Users className="h-4 w-4 text-[#14532D]" />
                  <span>Penanda Tangan (Kepala Sekolah, Mitra &amp; Pengawas)</span>
                </span>
                {openSections.ttd ? (
                  <ChevronUp className="h-4 w-4 text-[#52635A]" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#52635A]" />
                )}
              </button>

              {openSections.ttd && (
                <div className="space-y-4 border-t border-[#EDF2EE] p-4">
                  <div className="space-y-2.5">
                    <div className="text-xs font-bold uppercase tracking-wide text-[#14532D]">
                      Pihak Sekolah (Kepala Sekolah)
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <label className={labelClass}>Nama Kepala Sekolah</label>
                        <input
                          type="text"
                          value={docData.kepalaSekolah}
                          onChange={(e) =>
                            updateField('kepalaSekolah', e.target.value)
                          }
                          placeholder="Nama lengkap & gelar"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>NIP Kepala Sekolah</label>
                        <input
                          type="text"
                          value={docData.nipKepalaSekolah}
                          onChange={(e) =>
                            updateField('nipKepalaSekolah', e.target.value)
                          }
                          placeholder="19xxxxxxxxxxxxxx"
                          className={inputClass}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 border-t border-[#EDF2EE] pt-3">
                    <div className="text-xs font-bold uppercase tracking-wide text-[#14532D]">
                      Pihak Mitra
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label className={labelClass}>Nama Lembaga / Mitra</label>
                        <input
                          type="text"
                          value={docData.namaMitra}
                          onChange={(e) => updateField('namaMitra', e.target.value)}
                          placeholder="Nama mitra"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Nama Penanggung Jawab</label>
                        <input
                          type="text"
                          value={docData.penanggungJawabMitra}
                          onChange={(e) =>
                            updateField('penanggungJawabMitra', e.target.value)
                          }
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Jabatan di Mitra</label>
                        <input
                          type="text"
                          value={docData.jabatanMitra}
                          onChange={(e) =>
                            updateField('jabatanMitra', e.target.value)
                          }
                          className={inputClass}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className={labelClass}>Alamat Mitra</label>
                        <input
                          type="text"
                          value={docData.alamatMitra}
                          onChange={(e) =>
                            updateField('alamatMitra', e.target.value)
                          }
                          className={inputClass}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 border-t border-[#EDF2EE] pt-3">
                    <label className="flex cursor-pointer items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wide text-[#14532D]">
                        Mengetahui — Pengawas Sekolah
                      </span>
                      <span className="inline-flex items-center gap-2 text-xs font-medium text-[#334A3E]">
                        <input
                          type="checkbox"
                          checked={docData.tampilkanPengawas}
                          onChange={(e) =>
                            updateField('tampilkanPengawas', e.target.checked)
                          }
                          className="h-4 w-4 rounded border-[#B6C9BD] text-[#14532D] focus:ring-[#14532D]"
                        />
                        <span>Sertakan Kolom Pengawas</span>
                      </span>
                    </label>

                    {docData.tampilkanPengawas && (
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div>
                          <label className={labelClass}>Nama Pengawas</label>
                          <input
                            type="text"
                            value={docData.namaPengawas}
                            onChange={(e) =>
                              updateField('namaPengawas', e.target.value)
                            }
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>NIP Pengawas</label>
                          <input
                            type="text"
                            value={docData.nipPengawas}
                            onChange={(e) =>
                              updateField('nipPengawas', e.target.value)
                            }
                            className={inputClass}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* RIGHT COLUMN — LIVE OFFICIAL A4 DOCUMENT PREVIEW */}
        <div
          className={
            fullscreenPreview ? 'w-full' : 'xl:col-span-7'
          }
        >
          {/* Preview Toolbar */}
          <div className="no-print mb-3 flex items-center justify-between gap-2 rounded-xl border border-[#DCE5DF] bg-white px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#334A3E]">
              <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
              <span>
                Pratinjau Dokumen Resmi A4 —{' '}
                {docType === 'MOU'
                  ? 'MoU / PKS'
                  : docType === 'UNDANGAN'
                    ? 'Surat Undangan Mitra'
                    : 'Berita Acara Kegiatan'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFullscreenPreview((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4DDD7] bg-[#F8FAF9] px-3 py-1.5 text-xs font-semibold text-[#14221B] hover:bg-[#EDF3EF]"
            >
              {fullscreenPreview ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5 text-[#14532D]" />
                  <span>Tampilkan Panel Editor</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5 text-[#14532D]" />
                  <span>Perbesar Pratinjau</span>
                </>
              )}
            </button>
          </div>

          {/* Formal Paper Sheet */}
          <div className="rounded-xl border border-[#D5DFD9] bg-[#E8EFEA]/60 p-3 sm:p-6 print:border-0 print:bg-white print:p-0">
            <article className="mx-auto max-w-[820px] rounded-md bg-white px-6 py-8 font-serif text-[13.5px] leading-[1.65] text-[#111827] shadow-md sm:px-12 sm:py-12 print:max-w-none print:rounded-none print:px-4 print:py-2 print:shadow-none">
              {/* KOP SURAT */}
              <header className="border-b-4 border-double border-[#111827] pb-3 text-center">
                {instansiLines.map((line, i) => (
                  <div
                    key={i}
                    className="text-[13.5px] font-bold uppercase tracking-wide"
                  >
                    {line}
                  </div>
                ))}
                <div className="mt-0.5 text-[18px] font-bold uppercase tracking-wide">
                  {docData.namaSekolah || 'NAMA SEKOLAH'}
                </div>
                {(docData.alamatSekolah.trim() || docData.npsn.trim()) && (
                  <div className="mt-1 text-[11.5px] italic text-[#374151]">
                    {[
                      docData.alamatSekolah.trim(),
                      docData.npsn.trim() ? `NPSN: ${docData.npsn.trim()}` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                )}
              </header>

              {/* DOCUMENT BODY */}
              {docType === 'MOU' && (
                <div className="mt-6 space-y-4">
                  <div className="text-center">
                    <h3 className="text-[15px] font-bold uppercase tracking-wide underline underline-offset-4">
                      PERJANJIAN KERJA SAMA (MoU / PKS)
                    </h3>
                    <div className="mt-1 text-[13px] font-bold uppercase">
                      TENTANG{' '}
                      {docData.namaProgram || 'KEMITRAAN PEMBELAJARAN SEKOLAH'}
                    </div>
                    <div className="mt-0.5 text-[12.5px]">
                      Nomor: {docData.nomorSurat || '....../MoU/2026'}
                    </div>
                  </div>

                  <p className="text-justify">
                    Pada hari ini, <strong>{docDayName}</strong>, tanggal{' '}
                    <strong>{longDocDate}</strong>, bertempat di{' '}
                    {docData.kota.trim() ||
                      docData.namaSekolah ||
                      'lingkungan sekolah'}
                    , kami yang bertanda tangan di bawah ini:
                  </p>

                  {/* Pihak Pertama */}
                  <div className="space-y-1">
                    <div className="font-bold">1. PIHAK PERTAMA</div>
                    <table className="w-full text-[13px]">
                      <tbody>
                        <tr>
                          <td className="w-36 py-0.5 pl-4 align-top">Nama</td>
                          <td className="w-4 py-0.5 align-top">:</td>
                          <td className="py-0.5 font-semibold">
                            {docData.kepalaSekolah ||
                              '....................................'}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-0.5 pl-4 align-top">NIP</td>
                          <td className="py-0.5 align-top">:</td>
                          <td className="py-0.5">
                            {docData.nipKepalaSekolah || '-'}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-0.5 pl-4 align-top">Jabatan</td>
                          <td className="py-0.5 align-top">:</td>
                          <td className="py-0.5">
                            Kepala {docData.namaSekolah || 'Sekolah'}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-0.5 pl-4 align-top">Alamat</td>
                          <td className="py-0.5 align-top">:</td>
                          <td className="py-0.5">
                            {docData.alamatSekolah || '-'}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                    <p className="pl-4 text-justify">
                      Dalam hal ini bertindak untuk dan atas nama{' '}
                      <strong>{docData.namaSekolah || 'Sekolah'}</strong>,
                      selanjutnya disebut <strong>PIHAK PERTAMA</strong>.
                    </p>
                  </div>

                  {/* Pihak Kedua */}
                  <div className="space-y-1">
                    <div className="font-bold">2. PIHAK KEDUA</div>
                    <table className="w-full text-[13px]">
                      <tbody>
                        <tr>
                          <td className="w-36 py-0.5 pl-4 align-top">Nama</td>
                          <td className="w-4 py-0.5 align-top">:</td>
                          <td className="py-0.5 font-semibold">
                            {docData.penanggungJawabMitra ||
                              '....................................'}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-0.5 pl-4 align-top">Jabatan</td>
                          <td className="py-0.5 align-top">:</td>
                          <td className="py-0.5">
                            {docData.jabatanMitra ||
                              'Pimpinan / Penanggung Jawab'}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-0.5 pl-4 align-top">
                            Lembaga / Mitra
                          </td>
                          <td className="py-0.5 align-top">:</td>
                          <td className="py-0.5">
                            {docData.namaMitra || 'Nama Mitra'}
                            {docData.kategoriMitra
                              ? ` (${docData.kategoriMitra})`
                              : ''}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-0.5 pl-4 align-top">Alamat</td>
                          <td className="py-0.5 align-top">:</td>
                          <td className="py-0.5">
                            {docData.alamatMitra || '-'}
                          </td>
                        </tr>
                        {docData.teleponMitra.trim() && (
                          <tr>
                            <td className="py-0.5 pl-4 align-top">
                              Telepon / Kontak
                            </td>
                            <td className="py-0.5 align-top">:</td>
                            <td className="py-0.5">
                              {docData.teleponMitra.trim()}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                    <p className="pl-4 text-justify">
                      Dalam hal ini bertindak untuk dan atas nama{' '}
                      <strong>{docData.namaMitra || 'Lembaga Mitra'}</strong>,
                      selanjutnya disebut <strong>PIHAK KEDUA</strong>.
                    </p>
                  </div>

                  <p className="text-justify">
                    PIHAK PERTAMA dan PIHAK KEDUA secara bersama-sama disebut{' '}
                    <strong>PARA PIHAK</strong>, sepakat menjalin kemitraan
                    pendidikan dalam rangka penguatan ekosistem Pembelajaran
                    Mendalam (Area {docData.areaPm || 'Kemitraan Pembelajaran'})
                    Tahun Ajaran {docData.tahunAjaran || '2026/2027'} dengan
                    ketentuan sebagai berikut:
                  </p>

                  {/* PASAL 1 */}
                  <section className="space-y-1.5">
                    <div className="text-center font-bold">
                      <div>PASAL 1</div>
                      <div>MAKSUD DAN TUJUAN</div>
                    </div>
                    <p className="text-justify">{docData.tujuanProgram}</p>
                  </section>

                  {/* PASAL 2 */}
                  <section className="space-y-1.5">
                    <div className="text-center font-bold">
                      <div>PASAL 2</div>
                      <div>RUANG LINGKUP DAN BENTUK KONTRIBUSI</div>
                    </div>
                    <p className="text-justify">
                      Kerja sama ini dilaksanakan pada program &ldquo;
                      {docData.namaProgram || 'Kemitraan Sekolah'}&rdquo;
                      {docData.kodeProgram ? ` (${docData.kodeProgram})` : ''}
                      {docData.sasaran ? ` dengan sasaran ${docData.sasaran}` : ''}
                      , meliputi ruang lingkup sebagai berikut:
                    </p>
                    <ol className="list-decimal space-y-1 pl-8 text-justify">
                      {(scopeLines.length > 0
                        ? scopeLines
                        : [
                            docData.kontribusiMitra ||
                              'Dukungan sumber daya, narasumber, dan pendampingan kegiatan.',
                            'Pelaksanaan kegiatan kolaboratif yang terdokumentasi dan dievaluasi bersama.',
                          ]
                      ).map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ol>
                  </section>

                  {/* PASAL 3 */}
                  <section className="space-y-1.5">
                    <div className="text-center font-bold">
                      <div>PASAL 3</div>
                      <div>PERAN DAN TANGGUNG JAWAB PARA PIHAK</div>
                    </div>
                    <ol className="list-decimal space-y-1.5 pl-8 text-justify">
                      <li>
                        <strong>PIHAK PERTAMA</strong> berkewajiban
                        memfasilitasi: {docData.dukunganSekolah}
                      </li>
                      <li>
                        <strong>PIHAK KEDUA</strong> berkewajiban memberikan
                        kontribusi berupa: {docData.kontribusiMitra}
                      </li>
                    </ol>
                  </section>

                  {/* PASAL 4 */}
                  <section className="space-y-1.5">
                    <div className="text-center font-bold">
                      <div>PASAL 4</div>
                      <div>JANGKA WAKTU DAN PEMBIAYAAN</div>
                    </div>
                    <ol className="list-decimal space-y-1.5 pl-8 text-justify">
                      <li>
                        Perjanjian Kerja Sama ini berlaku sejak tanggal{' '}
                        <strong>{formatLongDateID(docData.tanggalMulaiMou)}</strong>{' '}
                        sampai dengan tanggal{' '}
                        <strong>
                          {formatLongDateID(docData.tanggalBerakhirMou)}
                        </strong>
                        , dan dapat diperpanjang berdasarkan kesepakatan bersama
                        PARA PIHAK.
                      </li>
                      <li>
                        Pembiayaan yang timbul dari pelaksanaan kerja sama ini
                        bersumber dari: {docData.sumberPembiayaan}
                      </li>
                    </ol>
                  </section>

                  {/* PASAL 5 */}
                  <section className="space-y-1.5">
                    <div className="text-center font-bold">
                      <div>PASAL 5</div>
                      <div>MONITORING, EVALUASI, DAN PENUTUP</div>
                    </div>
                    <p className="text-justify">
                      Pelaksanaan kerja sama ini dimonitor dan dievaluasi secara
                      berkala oleh PARA PIHAK bersama Pengawas Sekolah Pembina
                      melalui sistem MITRA KITA. Demikian Perjanjian Kerja Sama
                      ini dibuat dalam rangkap 2 (dua) bermeterai cukup dan
                      memiliki kekuatan hukum yang sama untuk dilaksanakan
                      dengan penuh tanggung jawab.
                    </p>
                  </section>
                </div>
              )}

              {docType === 'UNDANGAN' && (
                <div className="mt-6 space-y-4">
                  <div className="text-right">
                    {cityPrefix}
                    {longDocDate}
                  </div>

                  <table className="w-full text-[13px]">
                    <tbody>
                      <tr>
                        <td className="w-24 py-0.5 align-top">Nomor</td>
                        <td className="w-4 py-0.5 align-top">:</td>
                        <td className="py-0.5">
                          {docData.nomorSurat || '....../UND/2026'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5 align-top">Lampiran</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">{docData.lampiran || '-'}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5 align-top">Perihal</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5 font-bold">
                          {docData.perihal ||
                            `Undangan Kemitraan ${
                              docData.namaKegiatan || docData.namaProgram
                            }`}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <div className="pt-2">
                    <div>Kepada Yth.</div>
                    <div className="font-bold">
                      {docData.jabatanMitra ? `${docData.jabatanMitra} ` : ''}
                      {docData.namaMitra || 'Pimpinan Lembaga Mitra'}
                    </div>
                    {docData.penanggungJawabMitra.trim() && (
                      <div>u.p. {docData.penanggungJawabMitra.trim()}</div>
                    )}
                    <div>di {docData.alamatMitra.trim() || 'Tempat'}</div>
                  </div>

                  <div className="space-y-3 pt-2">
                    <p>Dengan hormat,</p>
                    <p className="text-justify">
                      Dalam rangka pelaksanaan program kemitraan &ldquo;
                      {docData.namaProgram || 'Kemitraan Pembelajaran'}&rdquo;
                      (Area {docData.areaPm || 'Kemitraan Pembelajaran'}) Tahun
                      Ajaran {docData.tahunAjaran || '2026/2027'} di{' '}
                      <strong>{docData.namaSekolah || 'sekolah kami'}</strong>,
                      kami bermaksud mengundang Bapak/Ibu selaku mitra strategis
                      sekolah untuk berkenan hadir dan berpartisipasi pada
                      kegiatan yang akan dilaksanakan pada:
                    </p>

                    <table className="w-full text-[13px]">
                      <tbody>
                        <tr>
                          <td className="w-40 py-0.5 pl-4 align-top">
                            Hari / Tanggal
                          </td>
                          <td className="w-4 py-0.5 align-top">:</td>
                          <td className="py-0.5 font-semibold">
                            {actDayName}, {longActDate}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-0.5 pl-4 align-top">Waktu</td>
                          <td className="py-0.5 align-top">:</td>
                          <td className="py-0.5">
                            {docData.waktuKegiatan || '08.00 WITA – Selesai'}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-0.5 pl-4 align-top">Tempat</td>
                          <td className="py-0.5 align-top">:</td>
                          <td className="py-0.5">
                            {docData.lokasiKegiatan ||
                              `Aula ${docData.namaSekolah || 'Sekolah'}`}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-0.5 pl-4 align-top">
                            Kegiatan / Acara
                          </td>
                          <td className="py-0.5 align-top">:</td>
                          <td className="py-0.5 font-semibold">
                            {docData.namaKegiatan ||
                              docData.namaProgram ||
                              'Koordinasi & Pelaksanaan Kemitraan'}
                          </td>
                        </tr>
                        {docData.sasaran.trim() && (
                          <tr>
                            <td className="py-0.5 pl-4 align-top">
                              Peserta / Sasaran
                            </td>
                            <td className="py-0.5 align-top">:</td>
                            <td className="py-0.5">{docData.sasaran.trim()}</td>
                          </tr>
                        )}
                      </tbody>
                    </table>

                    {docData.agendaAtauRingkasan.trim() && (
                      <p className="text-justify">
                        {docData.agendaAtauRingkasan.trim()}
                      </p>
                    )}

                    {docData.kontribusiMitra.trim() && (
                      <p className="text-justify">
                        Adapun dukungan/peran yang diharapkan:{' '}
                        {docData.kontribusiMitra.trim()}
                      </p>
                    )}

                    <p className="text-justify">
                      Demikian surat undangan ini kami sampaikan. Atas
                      perhatian, dukungan, dan kerja sama Bapak/Ibu dalam
                      memajukan kualitas pembelajaran peserta didik, kami
                      ucapkan terima kasih.
                    </p>
                  </div>
                </div>
              )}

              {docType === 'BERITA_ACARA' && (
                <div className="mt-6 space-y-4">
                  <div className="text-center">
                    <h3 className="text-[15px] font-bold uppercase tracking-wide underline underline-offset-4">
                      BERITA ACARA PELAKSANAAN KEGIATAN KEMITRAAN
                    </h3>
                    <div className="mt-1 text-[12.5px]">
                      Nomor: {docData.nomorSurat || '....../BA/2026'}
                    </div>
                  </div>

                  <p className="text-justify">
                    Pada hari ini, <strong>{actDayName}</strong>, tanggal{' '}
                    <strong>{longActDate}</strong>, bertempat di{' '}
                    {docData.lokasiKegiatan ||
                      docData.namaSekolah ||
                      'lingkungan sekolah'}
                    , telah dilaksanakan kegiatan kemitraan sekolah antara{' '}
                    <strong>{docData.namaSekolah || 'Sekolah'}</strong> dan{' '}
                    <strong>{docData.namaMitra || 'Mitra Sekolah'}</strong>{' '}
                    dengan rincian sebagai berikut:
                  </p>

                  <table className="w-full text-[13px]">
                    <tbody>
                      <tr>
                        <td className="w-44 py-0.5 pl-4 align-top">
                          Nama Kegiatan
                        </td>
                        <td className="w-4 py-0.5 align-top">:</td>
                        <td className="py-0.5 font-semibold">
                          {docData.namaKegiatan || docData.namaProgram || '-'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5 pl-4 align-top">Program Terkait</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">
                          {docData.kodeProgram ? `${docData.kodeProgram} — ` : ''}
                          {docData.namaProgram || '-'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5 pl-4 align-top">
                          Area Kepemimpinan PM
                        </td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">
                          {docData.areaPm || 'Kemitraan Pembelajaran'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5 pl-4 align-top">Mitra Terlibat</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">
                          {docData.namaMitra || '-'}
                          {docData.penanggungJawabMitra
                            ? ` (PJ: ${docData.penanggungJawabMitra})`
                            : ''}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5 pl-4 align-top">Waktu &amp; Lokasi</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">
                          {docData.waktuKegiatan || 'Sesuai jadwal'} ·{' '}
                          {docData.lokasiKegiatan || docData.namaSekolah || '-'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5 pl-4 align-top">Jumlah Peserta</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">
                          {docData.jumlahPeserta
                            ? `${docData.jumlahPeserta} orang`
                            : '-'}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <div className="space-y-3 pt-1">
                    <div>
                      <div className="font-bold">
                        A. Ringkasan Jalannya Kegiatan
                      </div>
                      <p className="mt-1 pl-4 text-justify">
                        {docData.agendaAtauRingkasan}
                      </p>
                    </div>
                    <div>
                      <div className="font-bold">B. Hasil &amp; Capaian Kegiatan</div>
                      <p className="mt-1 pl-4 text-justify">
                        {docData.hasilKegiatan}
                      </p>
                    </div>
                    <div>
                      <div className="font-bold">
                        C. Catatan &amp; Rencana Tindak Lanjut
                      </div>
                      <p className="mt-1 pl-4 text-justify">
                        {docData.tindakLanjut}
                      </p>
                    </div>
                  </div>

                  <p className="text-justify">
                    Demikian Berita Acara ini dibuat dengan sebenar-benarnya
                    sebagai bukti resmi pelaksanaan kemitraan sekolah untuk
                    dipergunakan sebagaimana mestinya.
                  </p>
                </div>
              )}

              {/* SIGNATURE BLOCK */}
              <footer className="mt-10 break-inside-avoid">
                {docType === 'UNDANGAN' ? (
                  <div
                    className={`grid gap-8 ${
                      docData.tampilkanPengawas
                        ? 'grid-cols-2'
                        : 'grid-cols-1 justify-items-end'
                    }`}
                  >
                    {docData.tampilkanPengawas && (
                      <div className="text-center">
                        <div>Mengetahui,</div>
                        <div className="font-bold">Pengawas Sekolah,</div>
                        <div className="h-16" />
                        <div className="font-bold underline underline-offset-2">
                          {docData.namaPengawas.trim() ||
                            '....................................'}
                        </div>
                        <div className="text-[12px]">
                          NIP.{' '}
                          {docData.nipPengawas.trim() ||
                            '........................'}
                        </div>
                      </div>
                    )}

                    <div className="min-w-[220px] text-center">
                      <div>
                        {cityPrefix}
                        {longDocDate}
                      </div>
                      <div className="font-bold">
                        Kepala {docData.namaSekolah || 'Sekolah'},
                      </div>
                      <div className="h-16" />
                      <div className="font-bold underline underline-offset-2">
                        {docData.kepalaSekolah.trim() ||
                          '....................................'}
                      </div>
                      <div className="text-[12px]">
                        NIP.{' '}
                        {docData.nipKepalaSekolah.trim() ||
                          '........................'}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-8">
                    <div className="grid grid-cols-2 gap-8 text-center">
                      <div>
                        <div className="invisible">Spacer</div>
                        <div className="font-bold">
                          {docType === 'MOU' ? 'PIHAK PERTAMA,' : 'Pihak Sekolah,'}
                        </div>
                        <div className="text-[12.5px]">
                          Kepala {docData.namaSekolah || 'Sekolah'}
                        </div>
                        <div className="h-16" />
                        <div className="font-bold underline underline-offset-2">
                          {docData.kepalaSekolah.trim() ||
                            '....................................'}
                        </div>
                        <div className="text-[12px]">
                          NIP.{' '}
                          {docData.nipKepalaSekolah.trim() ||
                            '........................'}
                        </div>
                      </div>

                      <div>
                        <div>
                          {cityPrefix}
                          {longDocDate}
                        </div>
                        <div className="font-bold">
                          {docType === 'MOU' ? 'PIHAK KEDUA,' : 'Pihak Mitra,'}
                        </div>
                        <div className="text-[12.5px]">
                          {docData.jabatanMitra || 'Pimpinan'}{' '}
                          {docData.namaMitra || 'Mitra'}
                        </div>
                        <div className="h-16" />
                        <div className="font-bold underline underline-offset-2">
                          {docData.penanggungJawabMitra.trim() ||
                            '....................................'}
                        </div>
                        <div className="text-[12px]">
                          {docData.namaMitra || ''}
                        </div>
                      </div>
                    </div>

                    {docData.tampilkanPengawas && (
                      <div className="text-center">
                        <div>Mengetahui,</div>
                        <div className="font-bold">Pengawas Sekolah Pembina</div>
                        <div className="h-16" />
                        <div className="font-bold underline underline-offset-2">
                          {docData.namaPengawas.trim() ||
                            '....................................'}
                        </div>
                        <div className="text-[12px]">
                          NIP.{' '}
                          {docData.nipPengawas.trim() ||
                            '........................'}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </footer>
            </article>
          </div>
        </div>
      </div>
    </div>
  );
};
