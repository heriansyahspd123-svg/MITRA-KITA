import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Download,
  Edit3,
  Eye,
  FileText,
  Layers,
  Lightbulb,
  Loader2,
  Plus,
  Radar,
  Search,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  FieldExampleHint,
  FormFillExampleBar,
} from '../components/FieldExampleHint';
import { Modal } from '../components/Modal';
import { useMitraKita } from '../context/MitraKitaContext';
import { THINKING_MATRIX_FIELD_EXAMPLES } from '../data/fieldExamples';
import {
  MatrixQuadrantId,
  PartnershipProgram,
  PM_LEADERSHIP_AREAS,
  PmLeadershipArea,
  ThinkingMatrixEntry,
} from '../types/mitraKita';
import {
  analyzeEcosystemGaps,
  InnovationBlueprint,
} from '../utils/ecosystemGapEngine';
import { formatDateID, getTodayISO } from '../utils/formatters';
import {
  exportEcosystemGapInnovationToPdf,
  exportEcosystemGapInnovationToWord,
  exportThinkingMatrixToPdf,
  exportThinkingMatrixToWord,
  MappedProgramMatrixItem,
  QUADRANT_LABELS,
} from '../utils/matrixExporters';

type MatrixViewTab = 'peta-kuadran' | 'celah-inovasi' | 'lembar-berpikir';

const INVOLVEMENT_RUBRIC = [
  {
    score: 1,
    label: '1 · Pasif / Tercatat',
    desc: 'Baru sekadar nama mitra di daftar atau belum ada komunikasi/keterlibatan nyata.',
  },
  {
    score: 2,
    label: '2 · Seremonial / Insidental',
    desc: 'Hadir sekali pada pembukaan, donasi fisik, atau acara seremonial tanpa peran rutin.',
  },
  {
    score: 3,
    label: '3 · Kolaboratif Aktif',
    desc: 'Mitra terlibat langsung pada pelaksanaan kegiatan bersama guru/murid sesuai jadwal.',
  },
  {
    score: 4,
    label: '4 · Strategis Berkelanjutan',
    desc: 'Mitra ikut merancang, mendampingi proses belajar, mengevaluasi, dan terikat RKT/MoU.',
  },
] as const;

const IMPACT_RUBRIC = [
  {
    score: 1,
    label: '1 · Administratif',
    desc: 'Belum ada perubahan yang terasa di kelas; bukti baru berupa rencana atau dokumen awal.',
  },
  {
    score: 2,
    label: '2 · Dukungan Awal',
    desc: 'Kegiatan terlaksana dan mendapat respons positif, namun dampak belajar murid belum terukur.',
  },
  {
    score: 3,
    label: '3 · Dampak Terukur',
    desc: 'Ada bukti nyata perubahan praktik belajar, karya murid, atau kebiasaan sehat/karakter.',
  },
  {
    score: 4,
    label: '4 · Transformatif & Berdampak Luas',
    desc: 'Meningkatkan kompetensi/karakter murid secara konsisten dan layak direplikasi sekolah lain.',
  },
] as const;

function computeQuadrant(
  skorKeterlibatan: number,
  skorDampakMurid: number
): MatrixQuadrantId {
  if (skorKeterlibatan >= 3 && skorDampakMurid >= 3) return 'TRANSFORMATIF';
  if (skorKeterlibatan >= 3 && skorDampakMurid <= 2) return 'POTENSIAL';
  if (skorKeterlibatan <= 2 && skorDampakMurid >= 3) return 'INSIDENTAL';
  return 'ADMINISTRATIF';
}

const QUADRANT_STYLES: Record<
  MatrixQuadrantId,
  {
    surface: string;
    border: string;
    heading: string;
    subtext: string;
    accentText: string;
  }
> = {
  TRANSFORMATIF: {
    surface: 'bg-[#F0FAF4]',
    border: 'border-[#B7E2C6]',
    heading: 'text-[#14532D]',
    subtext: 'text-[#2D5E3F]',
    accentText: 'text-[#15803D]',
  },
  POTENSIAL: {
    surface: 'bg-[#FFFBEB]',
    border: 'border-[#FDE68A]',
    heading: 'text-[#92400E]',
    subtext: 'text-[#78350F]',
    accentText: 'text-[#B45309]',
  },
  INSIDENTAL: {
    surface: 'bg-[#EFF6FF]',
    border: 'border-[#BFDBFE]',
    heading: 'text-[#1E40AF]',
    subtext: 'text-[#1E3A8A]',
    accentText: 'text-[#1D4ED8]',
  },
  ADMINISTRATIF: {
    surface: 'bg-[#F8FAFC]',
    border: 'border-[#CBD5E1]',
    heading: 'text-[#334155]',
    subtext: 'text-[#475569]',
    accentText: 'text-[#475569]',
  },
};

interface MatrixFormState {
  namaSekolah: string;
  programId: string;
  judulMatriks: string;
  areaPm: PmLeadershipArea;
  kebutuhanNyata: string;
  asetMitra: string;
  aksiPembelajaran: string;
  buktiDampak: string;
  keberlanjutanRkas: string;
  skorKeterlibatan: number;
  skorDampakMurid: number;
  tindakLanjutPengawas: string;
  tanggalRefleksi: string;
}

function createEmptyForm(defaultSchool: string): MatrixFormState {
  return {
    namaSekolah: defaultSchool,
    programId: '',
    judulMatriks: '',
    areaPm: 'Kemitraan Pembelajaran',
    kebutuhanNyata: '',
    asetMitra: '',
    aksiPembelajaran: '',
    buktiDampak: '',
    keberlanjutanRkas: '',
    skorKeterlibatan: 3,
    skorDampakMurid: 3,
    tindakLanjutPengawas: '',
    tanggalRefleksi: getTodayISO(),
  };
}

export const ThinkingMatrixPage: React.FC = () => {
  const {
    dataset,
    session,
    schoolNameSuggestions,
    addThinkingMatrix,
    updateThinkingMatrix,
    deleteThinkingMatrix,
    notify,
  } = useMitraKita();

  const [activeTab, setActiveTab] = useState<MatrixViewTab>('peta-kuadran');
  const [schoolFilter, setSchoolFilter] = useState<string>('ALL');
  const [quadrantFilter, setQuadrantFilter] = useState<MatrixQuadrantId | 'ALL'>(
    'ALL'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [exportingWord, setExportingWord] = useState(false);

  // Ecosystem Innovation AI state
  const [innovationFocus, setInnovationFocus] = useState('');
  const [generatingInnovation, setGeneratingInnovation] = useState(false);
  const [aiInnovationSummary, setAiInnovationSummary] = useState<string>('');
  const [aiBlueprints, setAiBlueprints] = useState<InnovationBlueprint[]>([]);
  const [aiInnovationError, setAiInnovationError] = useState<string | null>(
    null
  );

  // Detail & Form Modals
  const [selectedProgramItem, setSelectedProgramItem] =
    useState<MappedProgramMatrixItem | null>(null);
  const [detailWorksheet, setDetailWorksheet] =
    useState<ThinkingMatrixEntry | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ThinkingMatrixEntry | null>(
    null
  );
  const [form, setForm] = useState<MatrixFormState>(() =>
    createEmptyForm(schoolNameSuggestions[0] || dataset.schoolProfile.namaSekolah || '')
  );
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<ThinkingMatrixEntry | null>(
    null
  );

  const normalizedFilter =
    schoolFilter === 'ALL' ? '' : schoolFilter.trim().toLowerCase();

  // Compute real-data 4-Quadrant mapping for every PartnershipProgram
  const mappedPrograms = useMemo<MappedProgramMatrixItem[]>(() => {
    const programs = normalizedFilter
      ? dataset.programs.filter(
          (p) => (p.namaSekolah || '').trim().toLowerCase() === normalizedFilter
        )
      : dataset.programs;

    const partnerById = new Map(dataset.partners.map((p) => [p.id, p]));

    return programs.map((prog) => {
      const linkedPartners = prog.partnerIds
        .map((id) => partnerById.get(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p));
      const activePartnersCount = linkedPartners.filter(
        (p) => p.status === 'Aktif'
      ).length;

      const progActivities = dataset.activities.filter(
        (a) => a.programId === prog.id
      );
      const completedActivities = progActivities.filter(
        (a) => a.status === 'Selesai'
      );
      const totalParticipants = progActivities.reduce(
        (sum, a) => sum + (Number(a.jumlahPeserta) || 0),
        0
      );
      const hasResultNarrative = progActivities.some(
        (a) => (a.hasilKegiatan || '').trim().length >= 20
      );
      const progEvidences = dataset.evidences.filter(
        (e) => e.programId === prog.id
      );
      const progEvals = dataset.evaluations.filter(
        (ev) => ev.programId === prog.id
      );
      const avgEvaluationScore =
        progEvals.length > 0
          ? Math.round(
              progEvals.reduce((s, ev) => s + (ev.nilaiAkhir || 0), 0) /
                progEvals.length
            )
          : null;

      // Transparent Factual Scoring — Sumbu X: Kedalaman Keterlibatan Mitra (1..4)
      let xPts = 0;
      if (linkedPartners.length >= 1) xPts += 1;
      if (activePartnersCount >= 1) xPts += 1;
      if ((prog.bentukKontribusi || '').trim().length >= 15) xPts += 1;
      if (
        progActivities.some((a) => a.partnerIds.length > 0) ||
        progActivities.length >= 2
      ) {
        xPts += 1;
      }
      if (prog.status === 'Sedang Berjalan' || prog.status === 'Selesai') {
        xPts += 1;
      }
      const skorKeterlibatan =
        xPts >= 5 ? 4 : xPts >= 3 ? 3 : xPts >= 1 ? 2 : 1;

      // Transparent Factual Scoring — Sumbu Y: Dampak Nyata pada Murid (1..4)
      let yPts = 0;
      if (completedActivities.length >= 1) yPts += 1;
      if (totalParticipants >= 20 || hasResultNarrative) yPts += 1;
      if (progEvidences.length >= 1) yPts += 1;
      if (
        (avgEvaluationScore !== null && avgEvaluationScore >= 75) ||
        (completedActivities.length >= 2 && progEvidences.length >= 2)
      ) {
        yPts += 1;
      }
      if (
        (prog.indikatorKeberhasilan || '').trim().length >= 15 &&
        (prog.targetHasil || '').trim().length >= 15 &&
        completedActivities.length >= 1
      ) {
        yPts += 1;
      }
      const skorDampakMurid =
        yPts >= 5 ? 4 : yPts >= 3 ? 3 : yPts >= 1 ? 2 : 1;

      const kuadran = computeQuadrant(skorKeterlibatan, skorDampakMurid);

      const reasons: string[] = [
        `${linkedPartners.length} mitra tertaut (${activePartnersCount} aktif)`,
        `${completedActivities.length}/${progActivities.length} kegiatan selesai`,
        `${progEvidences.length} bukti terdokumentasi`,
      ];
      if (avgEvaluationScore !== null) {
        reasons.push(`skor M&E ${avgEvaluationScore}`);
      }

      let saranPembinaan = '';
      if (kuadran === 'TRANSFORMATIF') {
        saranPembinaan =
          'Jadikan praktik baik rujukan gugus binaan, lengkapi PKS jangka panjang, dan dokumentasikan portofolio karya murid.';
      } else if (kuadran === 'POTENSIAL') {
        saranPembinaan =
          'Mitra sudah terlibat aktif; arahkan sesi kegiatan agar menyentuh kompetensi murid secara terukur serta unggah bukti dampak & hasil M&E.';
      } else if (kuadran === 'INSIDENTAL') {
        saranPembinaan =
          'Dampak belajar mulai terlihat; perkuat komitmen mitra secara terjadwal, cantumkan dukungan RKAS, dan susun MoU resmi.';
      } else {
        saranPembinaan =
          'Program masih bersifat administratif; jadwalkan rapat aktivasi bersama mitra untuk menetapkan 1 kegiatan nyata di kelas dalam 30 hari.';
      }

      return {
        programId: prog.id,
        kodeProgram: prog.kodeProgram,
        namaProgram: prog.namaProgram,
        namaSekolah: prog.namaSekolah || dataset.schoolProfile.namaSekolah || '-',
        areaPm: prog.areaPm,
        partnerNames: linkedPartners.map((p) => p.nama),
        activityCount: progActivities.length,
        completedActivities: completedActivities.length,
        totalParticipants,
        evidenceCount: progEvidences.length,
        avgEvaluationScore,
        skorKeterlibatan,
        skorDampakMurid,
        kuadran,
        alasanPemetaan: reasons.join(' · '),
        saranPembinaan,
      };
    });
  }, [
    dataset.programs,
    dataset.partners,
    dataset.activities,
    dataset.evidences,
    dataset.evaluations,
    dataset.schoolProfile.namaSekolah,
    normalizedFilter,
  ]);

  const quadrantCounts = useMemo(() => {
    const counts: Record<MatrixQuadrantId, number> = {
      TRANSFORMATIF: 0,
      POTENSIAL: 0,
      INSIDENTAL: 0,
      ADMINISTRATIF: 0,
    };
    mappedPrograms.forEach((item) => {
      counts[item.kuadran] += 1;
    });
    return counts;
  }, [mappedPrograms]);

  // Gap detection across 4 PM Leadership Areas
  const areaCoverage = useMemo(() => {
    return PM_LEADERSHIP_AREAS.map((area) => {
      const items = mappedPrograms.filter((p) => p.areaPm === area.label);
      const transformative = items.filter(
        (p) => p.kuadran === 'TRANSFORMATIF'
      ).length;
      return {
        code: area.code,
        label: area.label,
        total: items.length,
        transformative,
        status:
          transformative > 0
            ? 'Berdampak Nyata'
            : items.length > 0
              ? 'Perlu Pendalaman'
              : 'Celah Kemitraan',
      };
    });
  }, [mappedPrograms]);

  // Filtered saved 5-step thinking worksheets
  const filteredWorksheets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dataset.thinkingMatrices.filter((item) => {
      if (
        normalizedFilter &&
        (item.namaSekolah || '').trim().toLowerCase() !== normalizedFilter
      ) {
        return false;
      }
      if (quadrantFilter !== 'ALL' && item.kuadran !== quadrantFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.judulMatriks.toLowerCase().includes(q) ||
        item.namaSekolah.toLowerCase().includes(q) ||
        item.kebutuhanNyata.toLowerCase().includes(q) ||
        item.asetMitra.toLowerCase().includes(q) ||
        item.aksiPembelajaran.toLowerCase().includes(q)
      );
    });
  }, [dataset.thinkingMatrices, normalizedFilter, quadrantFilter, searchQuery]);

  // Real-time Ecosystem Gap Analysis for selected school scope
  const ecosystemReport = useMemo(() => {
    const matchSchool = (nama?: string) =>
      !normalizedFilter || (nama || '').trim().toLowerCase() === normalizedFilter;

    return analyzeEcosystemGaps({
      schoolScope:
        schoolFilter === 'ALL' ? 'Semua Sekolah Binaan' : schoolFilter,
      partners: dataset.partners.filter((p) => matchSchool(p.namaSekolah)),
      programs: dataset.programs.filter((p) => matchSchool(p.namaSekolah)),
      activities: dataset.activities.filter((a) => matchSchool(a.namaSekolah)),
      evidences: dataset.evidences.filter((e) => matchSchool(e.namaSekolah)),
      evaluations: dataset.evaluations.filter((e) =>
        matchSchool(e.namaSekolah)
      ),
      worksheets: dataset.thinkingMatrices.filter((w) =>
        matchSchool(w.namaSekolah)
      ),
      mappedPrograms,
    });
  }, [
    dataset.partners,
    dataset.programs,
    dataset.activities,
    dataset.evidences,
    dataset.evaluations,
    dataset.thinkingMatrices,
    mappedPrograms,
    normalizedFilter,
    schoolFilter,
  ]);

  const activeBlueprints =
    aiBlueprints.length > 0 ? aiBlueprints : ecosystemReport.starterBlueprints;

  const openModalFromBlueprint = (bp: InnovationBlueprint) => {
    setEditingEntry(null);
    setFormErrors({});
    const defaultSchool =
      schoolFilter !== 'ALL'
        ? schoolFilter
        : schoolNameSuggestions[0] || dataset.schoolProfile.namaSekolah || '';
    setForm({
      namaSekolah: defaultSchool,
      programId: '',
      judulMatriks: bp.judulInovasi,
      areaPm: bp.areaPm,
      kebutuhanNyata: bp.kebutuhanNyata,
      asetMitra: `${bp.kategoriMitraSasaran} — ${bp.asetMitra}`,
      aksiPembelajaran: `${bp.konsepInovasiKekinian} ${bp.aksiPembelajaran}`.trim(),
      buktiDampak: bp.indikatorDampakNyata,
      keberlanjutanRkas: bp.strategiRkas,
      skorKeterlibatan: 3,
      skorDampakMurid: 3,
      tindakLanjutPengawas: bp.langkahCepat30Hari,
      tanggalRefleksi: getTodayISO(),
    });
    setFormOpen(true);
  };

  const handleGenerateAiInnovations = async () => {
    if (generatingInnovation) return;
    setGeneratingInnovation(true);
    setAiInnovationError(null);
    try {
      const matchSchool = (nama?: string) =>
        !normalizedFilter ||
        (nama || '').trim().toLowerCase() === normalizedFilter;

      const res = await fetch('/api/ai/ecosystem-innovation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schoolScope: ecosystemReport.schoolScope,
          missingCategories: ecosystemReport.missingCategories,
          uncoveredPmAreas: ecosystemReport.uncoveredPmAreas,
          operationalGaps: ecosystemReport.operationalGaps.map(
            (g) => `${g.title}: ${g.detail}`
          ),
          existingPartners: dataset.partners
            .filter((p) => matchSchool(p.namaSekolah))
            .slice(0, 18)
            .map((p) => `${p.nama} (${p.kategori})`),
          existingPrograms: dataset.programs
            .filter((p) => matchSchool(p.namaSekolah))
            .slice(0, 18)
            .map((p) => `${p.namaProgram} [${p.areaPm}]`),
          focusTopic: innovationFocus.trim(),
        }),
      });
      const payload = (await res.json()) as {
        ringkasanStrategis?: string;
        blueprints?: InnovationBlueprint[];
        error?: string;
      };
      if (
        !res.ok ||
        !Array.isArray(payload.blueprints) ||
        payload.blueprints.length === 0
      ) {
        setAiInnovationError(
          payload.error ||
            'Gagal menyusun blueprint inovasi AI. Silakan coba kembali.'
        );
        return;
      }
      setAiInnovationSummary(payload.ringkasanStrategis || '');
      setAiBlueprints(payload.blueprints);
      notify(
        'success',
        'Blueprint Inovasi Kekinian siap',
        `${payload.blueprints.length} ide inovasi disusun khusus dari celah ekosistem ${ecosystemReport.schoolScope}.`
      );
    } catch {
      setAiInnovationError(
        'Koneksi ke layanan AI terputus. Periksa jaringan lalu coba kembali.'
      );
    } finally {
      setGeneratingInnovation(false);
    }
  };

  const hydrateFormFromProgram = (program: PartnershipProgram) => {
    const partnerMap = new Map(dataset.partners.map((p) => [p.id, p]));
    const partners = program.partnerIds
      .map((id) => partnerMap.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    const acts = dataset.activities.filter((a) => a.programId === program.id);
    const mapped = mappedPrograms.find((m) => m.programId === program.id);

    const asetMitraText =
      partners.length > 0
        ? partners
            .map(
              (p) =>
                `${p.nama} (${p.kategori})${
                  p.jenisKontribusi ? `: ${p.jenisKontribusi}` : ''
                }`
            )
            .join('; ')
        : program.bentukKontribusi || '';

    const aksiText = [
      program.strategiPelaksanaan?.trim(),
      acts[0]?.deskripsiPelaksanaan?.trim(),
    ]
      .filter(Boolean)
      .join(' ');

    const buktiText = [
      acts.find((a) => a.hasilKegiatan?.trim())?.hasilKegiatan?.trim(),
      program.targetHasil?.trim(),
    ]
      .filter(Boolean)
      .join(' ');

    setForm((prev) => ({
      ...prev,
      namaSekolah: program.namaSekolah || prev.namaSekolah,
      programId: program.id,
      judulMatriks: program.namaProgram,
      areaPm: program.areaPm,
      kebutuhanNyata:
        program.latarBelakang?.trim() || program.tujuan?.trim() || prev.kebutuhanNyata,
      asetMitra: asetMitraText || prev.asetMitra,
      aksiPembelajaran: aksiText || prev.aksiPembelajaran,
      buktiDampak: buktiText || prev.buktiDampak,
      keberlanjutanRkas:
        program.sumberPembiayaan
          ? `Didukung melalui ${program.sumberPembiayaan}${
              program.waktuPelaksanaan ? ` (${program.waktuPelaksanaan})` : ''
            }.`
          : prev.keberlanjutanRkas,
      skorKeterlibatan: mapped?.skorKeterlibatan ?? prev.skorKeterlibatan,
      skorDampakMurid: mapped?.skorDampakMurid ?? prev.skorDampakMurid,
      tindakLanjutPengawas: mapped?.saranPembinaan ?? prev.tindakLanjutPengawas,
    }));
  };

  const openCreateModal = (fromProgramId?: string) => {
    setEditingEntry(null);
    setFormErrors({});
    const defaultSchool =
      schoolFilter !== 'ALL'
        ? schoolFilter
        : schoolNameSuggestions[0] || dataset.schoolProfile.namaSekolah || '';
    const fresh = createEmptyForm(defaultSchool);
    setForm(fresh);
    setFormOpen(true);

    if (fromProgramId) {
      const prog = dataset.programs.find((p) => p.id === fromProgramId);
      if (prog) {
        setTimeout(() => hydrateFormFromProgram(prog), 0);
      }
    }
  };

  const openEditModal = (entry: ThinkingMatrixEntry) => {
    setEditingEntry(entry);
    setFormErrors({});
    setForm({
      namaSekolah: entry.namaSekolah,
      programId: entry.programId || '',
      judulMatriks: entry.judulMatriks,
      areaPm: entry.areaPm,
      kebutuhanNyata: entry.kebutuhanNyata,
      asetMitra: entry.asetMitra,
      aksiPembelajaran: entry.aksiPembelajaran,
      buktiDampak: entry.buktiDampak,
      keberlanjutanRkas: entry.keberlanjutanRkas,
      skorKeterlibatan: entry.skorKeterlibatan,
      skorDampakMurid: entry.skorDampakMurid,
      tindakLanjutPengawas: entry.tindakLanjutPengawas,
      tanggalRefleksi: entry.tanggalRefleksi || getTodayISO(),
    });
    setFormOpen(true);
  };

  const fillMatrixExample = () => {
    setForm((prev) => ({
      ...prev,
      namaSekolah:
        prev.namaSekolah.trim() || THINKING_MATRIX_FIELD_EXAMPLES.namaSekolah[0],
      judulMatriks: THINKING_MATRIX_FIELD_EXAMPLES.judulMatriks[0],
      areaPm: 'Kemitraan Pembelajaran',
      kebutuhanNyata: THINKING_MATRIX_FIELD_EXAMPLES.kebutuhanNyata[0],
      asetMitra: THINKING_MATRIX_FIELD_EXAMPLES.asetMitra[0],
      aksiPembelajaran: THINKING_MATRIX_FIELD_EXAMPLES.aksiPembelajaran[0],
      buktiDampak: THINKING_MATRIX_FIELD_EXAMPLES.buktiDampak[0],
      keberlanjutanRkas: THINKING_MATRIX_FIELD_EXAMPLES.keberlanjutanRkas[0],
      skorKeterlibatan: 4,
      skorDampakMurid: 4,
      tindakLanjutPengawas:
        THINKING_MATRIX_FIELD_EXAMPLES.tindakLanjutPengawas[0],
    }));
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!form.namaSekolah.trim()) errors.namaSekolah = 'Nama sekolah wajib diisi.';
    if (!form.judulMatriks.trim()) errors.judulMatriks = 'Judul matriks wajib diisi.';
    if (!form.kebutuhanNyata.trim())
      errors.kebutuhanNyata = 'Langkah 1 (Kebutuhan Nyata Sekolah) wajib diisi.';
    if (!form.asetMitra.trim())
      errors.asetMitra = 'Langkah 2 (Aset & Mitra Relevan) wajib diisi.';
    if (!form.aksiPembelajaran.trim())
      errors.aksiPembelajaran = 'Langkah 3 (Aksi Nyata Pembelajaran) wajib diisi.';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    const kuadran = computeQuadrant(form.skorKeterlibatan, form.skorDampakMurid);
    const payload: Omit<ThinkingMatrixEntry, 'id' | 'createdAt' | 'updatedAt'> = {
      namaSekolah: form.namaSekolah.trim(),
      programId: form.programId.trim() || undefined,
      judulMatriks: form.judulMatriks.trim(),
      areaPm: form.areaPm,
      kebutuhanNyata: form.kebutuhanNyata.trim(),
      asetMitra: form.asetMitra.trim(),
      aksiPembelajaran: form.aksiPembelajaran.trim(),
      buktiDampak: form.buktiDampak.trim(),
      keberlanjutanRkas: form.keberlanjutanRkas.trim(),
      skorKeterlibatan: form.skorKeterlibatan,
      skorDampakMurid: form.skorDampakMurid,
      kuadran,
      tindakLanjutPengawas: form.tindakLanjutPengawas.trim(),
      tanggalRefleksi: form.tanggalRefleksi || getTodayISO(),
    };

    const ok = editingEntry
      ? updateThinkingMatrix(editingEntry.id, payload)
      : addThinkingMatrix(payload);

    if (ok) {
      setFormOpen(false);
      setEditingEntry(null);
      setActiveTab('lembar-berpikir');
    }
  };

  const schoolScopeLabel =
    schoolFilter === 'ALL' ? 'Semua Sekolah Binaan' : schoolFilter;

  const handleExportPdf = () => {
    try {
      if (activeTab === 'celah-inovasi') {
        exportEcosystemGapInnovationToPdf({
          schoolScope: schoolScopeLabel,
          tahunAjaran: dataset.schoolProfile.tahunAjaran || '2026/2027',
          namaPengawas:
            session?.namaPengawas || dataset.schoolProfile.namaPengawas || '',
          nipPengawas: session?.nip || dataset.schoolProfile.nipPengawas || '',
          filledCategoryCount: ecosystemReport.filledCategoryCount,
          totalCategoryCount: ecosystemReport.totalCategoryCount,
          pillars: ecosystemReport.pillars,
          operationalGaps: ecosystemReport.operationalGaps,
          ringkasanStrategis:
            aiInnovationSummary || ecosystemReport.concentrationWarning || undefined,
          blueprints: activeBlueprints,
        });
        notify(
          'success',
          'PDF Deteksi Celah & Inovasi diunduh',
          `Siap digunakan sebagai bahan pengembangan dan inovasi ${schoolScopeLabel}.`
        );
        return;
      }

      exportThinkingMatrixToPdf({
        schoolScope: schoolScopeLabel,
        tahunAjaran: dataset.schoolProfile.tahunAjaran || '2026/2027',
        namaPengawas:
          session?.namaPengawas || dataset.schoolProfile.namaPengawas || '',
        nipPengawas: session?.nip || dataset.schoolProfile.nipPengawas || '',
        mappedPrograms,
        worksheets: filteredWorksheets,
      });
      notify(
        'success',
        'PDF Matriks Kemitraan diunduh',
        `Mencakup ${mappedPrograms.length} program terpetakan dan ${filteredWorksheets.length} lembar berpikir.`
      );
    } catch {
      notify('error', 'Gagal mengekspor PDF', 'Silakan coba kembali.');
    }
  };

  const handleExportWord = async () => {
    setExportingWord(true);
    try {
      if (activeTab === 'celah-inovasi') {
        await exportEcosystemGapInnovationToWord({
          schoolScope: schoolScopeLabel,
          tahunAjaran: dataset.schoolProfile.tahunAjaran || '2026/2027',
          namaPengawas:
            session?.namaPengawas || dataset.schoolProfile.namaPengawas || '',
          nipPengawas: session?.nip || dataset.schoolProfile.nipPengawas || '',
          filledCategoryCount: ecosystemReport.filledCategoryCount,
          totalCategoryCount: ecosystemReport.totalCategoryCount,
          pillars: ecosystemReport.pillars,
          operationalGaps: ecosystemReport.operationalGaps,
          ringkasanStrategis:
            aiInnovationSummary || ecosystemReport.concentrationWarning || undefined,
          blueprints: activeBlueprints,
        });
        notify(
          'success',
          'Word (.docx) Deteksi Celah & Inovasi diunduh',
          'Siap disunting menjadi bahan presentasi pembinaan atau usulan inovasi sekolah.'
        );
        return;
      }

      await exportThinkingMatrixToWord({
        schoolScope: schoolScopeLabel,
        tahunAjaran: dataset.schoolProfile.tahunAjaran || '2026/2027',
        namaPengawas:
          session?.namaPengawas || dataset.schoolProfile.namaPengawas || '',
        nipPengawas: session?.nip || dataset.schoolProfile.nipPengawas || '',
        mappedPrograms,
        worksheets: filteredWorksheets,
      });
      notify(
        'success',
        'Word (.docx) Matriks Kemitraan diunduh',
        'Siap disunting atau dilampirkan pada laporan pembinaan.'
      );
    } catch {
      notify('error', 'Gagal mengekspor Word', 'Silakan coba kembali.');
    } finally {
      setExportingWord(false);
    }
  };

  const renderQuadrantBox = (quadrantId: MatrixQuadrantId) => {
    const meta = QUADRANT_LABELS[quadrantId];
    const style = QUADRANT_STYLES[quadrantId];
    const items = mappedPrograms.filter((p) => p.kuadran === quadrantId);
    const isDimmed = quadrantFilter !== 'ALL' && quadrantFilter !== quadrantId;

    return (
      <div
        className={`flex min-h-[250px] flex-col rounded-xl border p-4 transition-opacity ${
          style.surface
        } ${style.border} ${isDimmed ? 'opacity-45' : 'opacity-100'}`}
      >
        <div className="flex items-start justify-between gap-2 border-b border-black/8 pb-2.5">
          <div className="min-w-0">
            <h4 className={`text-sm font-bold ${style.heading}`}>
              {meta.title}
            </h4>
            <p className={`mt-0.5 text-xs ${style.subtext}`}>
              {meta.actionTag} · {meta.summary}
            </p>
          </div>
          <span
            className={`shrink-0 font-mono text-lg font-bold tabular-nums ${style.heading}`}
          >
            {items.length}
          </span>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 items-center justify-center py-8 text-center text-xs text-[#64748B]">
            Belum ada program pada kuadran ini.
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {items.map((item) => (
              <li key={item.programId}>
                <button
                  type="button"
                  onClick={() => setSelectedProgramItem(item)}
                  className="w-full rounded-lg border border-black/8 bg-white/95 px-3 py-2.5 text-left transition-colors hover:border-[#14532D]/45 hover:bg-white"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-[#14221B] leading-snug">
                      {item.namaProgram}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-[#14532D] tabular-nums">
                      X:{item.skorKeterlibatan} · Y:{item.skorDampakMurid}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#52635A]">
                    <span>{item.namaSekolah}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.areaPm}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {item.completedActivities}/{item.activityCount} kegiatan
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {item.evidenceCount} bukti
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  const liveFormQuadrant = computeQuadrant(
    form.skorKeterlibatan,
    form.skorDampakMurid
  );
  const inputClass =
    'w-full rounded-lg border border-[#D4DDD7] bg-white px-3 py-2 text-sm text-[#14221B] placeholder:text-[#8A9A91] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15';
  const labelClass = 'mb-1 block text-xs font-semibold text-[#14221B]';

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-[#52635A]">
            Pemetaan otomatis kemitraan seremonial vs berdampak nyata &amp;
            lembar kerja alur berpikir 5 langkah kritis.
          </p>
          <h2 className="mt-0.5 text-xl font-bold tracking-tight text-[#14221B]">
            Matriks Berpikir Kemitraan Nyata
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={schoolFilter}
            onChange={(e) => {
              setSchoolFilter(e.target.value);
              setAiBlueprints([]);
              setAiInnovationSummary('');
              setAiInnovationError(null);
            }}
            aria-label="Filter cakupan sekolah"
            className="rounded-lg border border-[#D4DDD7] bg-white px-3 py-2 text-xs font-semibold text-[#14221B] focus:border-[#14532D] focus:outline-none"
          >
            <option value="ALL">Semua Sekolah Binaan</option>
            {schoolNameSuggestions.map((school) => (
              <option key={school} value={school}>
                {school}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4DDD7] bg-white px-3 py-2 text-xs font-semibold text-[#14221B] hover:bg-[#F3F6F4] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-[#14532D]" />
            <span>Ekspor PDF</span>
          </button>

          <button
            type="button"
            onClick={() => void handleExportWord()}
            disabled={exportingWord}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-xs font-semibold text-[#1E40AF] hover:bg-[#DBEAFE] disabled:opacity-60 whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>{exportingWord ? 'Menyusun...' : 'Word (.docx)'}</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Buat Lembar Berpikir</span>
          </button>
        </div>
      </div>

      {/* View Switcher Segmented Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE5DF] pb-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#E9F0EC] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('peta-kuadran')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'peta-kuadran'
                ? 'bg-white text-[#14532D] shadow-sm'
                : 'text-[#4B6155] hover:text-[#14221B]'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Peta 4 Kuadran ({mappedPrograms.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('celah-inovasi')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'celah-inovasi'
                ? 'bg-white text-[#14532D] shadow-sm'
                : 'text-[#4B6155] hover:text-[#14221B]'
            }`}
          >
            <Radar className="h-3.5 w-3.5" />
            <span>
              Deteksi Celah &amp; Inovasi ({ecosystemReport.missingCategories.length}{' '}
              celah)
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('lembar-berpikir')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'lembar-berpikir'
                ? 'bg-white text-[#14532D] shadow-sm'
                : 'text-[#4B6155] hover:text-[#14221B]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>
              Lembar Berpikir 5 Langkah ({filteredWorksheets.length})
            </span>
          </button>
        </div>

        <div className="text-xs text-[#52635A]">
          Cakupan aktif:{' '}
          <strong className="font-semibold text-[#14221B]">
            {schoolScopeLabel}
          </strong>
        </div>
      </div>

      {/* VIEW 1: PETA 4 KUADRAN OTOMATIS */}
      {activeTab === 'peta-kuadran' && (
        <div className="space-y-6">
          {/* 4-Column Quadrant Summary Strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {(
              [
                'TRANSFORMATIF',
                'POTENSIAL',
                'INSIDENTAL',
                'ADMINISTRATIF',
              ] as MatrixQuadrantId[]
            ).map((qid) => {
              const meta = QUADRANT_LABELS[qid];
              const active = quadrantFilter === qid;
              return (
                <button
                  key={qid}
                  type="button"
                  onClick={() =>
                    setQuadrantFilter((prev) => (prev === qid ? 'ALL' : qid))
                  }
                  className={`rounded-xl border p-4 text-left transition-all ${
                    active
                      ? 'border-[#14532D] bg-[#F2FBF5] ring-2 ring-[#14532D]/15'
                      : 'border-[#DCE5DF] bg-white hover:border-[#B6C9BD]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-[#52635A]">
                      {meta.shortTitle}
                    </span>
                    <span className="font-mono text-2xl font-bold text-[#14221B] tabular-nums">
                      {quadrantCounts[qid]}
                    </span>
                  </div>
                  <div className="mt-1.5 text-[11.5px] font-medium text-[#14532D]">
                    {meta.actionTag}
                  </div>
                </button>
              );
            })}
          </div>

          {/* 2x2 Strategic Quadrant Matrix */}
          <section className="rounded-xl border border-[#DCE5DF] bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#14221B]">
                  Peta 4 Kuadran Kemitraan Nyata (Berdasarkan Data Program,
                  Kegiatan, Bukti &amp; M&amp;E)
                </h3>
                <p className="mt-0.5 text-xs text-[#52635A]">
                  Klik salah satu program di dalam kuadran untuk melihat rincian
                  skor faktual dan mengubahnya menjadi Lembar Berpikir 5 Langkah.
                </p>
              </div>
              {quadrantFilter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setQuadrantFilter('ALL')}
                  className="rounded-lg border border-[#D4DDD7] bg-white px-2.5 py-1 text-xs font-semibold text-[#14532D] hover:bg-[#F3F6F4]"
                >
                  Tampilkan Semua Kuadran
                </button>
              )}
            </div>

            {mappedPrograms.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAF9] px-6 py-12 text-center">
                <Target className="mx-auto h-8 w-8 text-[#14532D]/60" />
                <p className="mt-3 text-sm font-semibold text-[#14221B]">
                  Belum ada Program Kemitraan pada cakupan ini
                </p>
                <p className="mt-1 text-xs text-[#52635A]">
                  Tambahkan Program Kemitraan terlebih dahulu agar sistem
                  memetakannya secara otomatis ke 4 kuadran, atau mulai menyusun
                  Lembar Berpikir 5 Langkah secara mandiri.
                </p>
                <button
                  type="button"
                  onClick={() => openCreateModal()}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Buat Lembar Berpikir Baru</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Axis header row */}
                <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#52635A]">
                  <span>
                    ↑ Sumbu Y: Dampak Nyata pada Murid (Tinggi: Skor 3–4)
                  </span>
                  <span className="hidden sm:inline">
                    Sumbu X: Keterlibatan Mitra Rendah (1–2) → Tinggi (3–4)
                  </span>
                </div>

                {/* Top row: High Student Impact (Insidental on Left, Transformatif on Right) */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {renderQuadrantBox('INSIDENTAL')}
                  {renderQuadrantBox('TRANSFORMATIF')}
                </div>

                {/* Bottom row: Low Student Impact (Administratif on Left, Potensial/Seremonial on Right) */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {renderQuadrantBox('ADMINISTRATIF')}
                  {renderQuadrantBox('POTENSIAL')}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#64748B]">
                  <span>
                    ↓ Sumbu Y Bawah: Dampak Murid Masih Awal/Administratif (Skor
                    1–2)
                  </span>
                  <span>
                    Kanan = Keterlibatan Mitra Tinggi (Skor 3–4) · Kiri =
                    Keterlibatan Mitra Rendah (Skor 1–2)
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* Gap Detection: 4 Area Pembelajaran Mendalam */}
          <section className="rounded-xl border border-[#DCE5DF] bg-white p-5">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#14221B]">
                  Deteksi Celah Ekosistem pada 4 Area Pembelajaran Mendalam
                </h3>
                <p className="mt-0.5 text-xs text-[#52635A]">
                  Memastikan kemitraan sekolah tidak menumpuk pada satu bidang
                  saja dan menyentuh keempat area penguatan pembelajaran.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('celah-inovasi')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#14532D]/30 bg-[#F2FBF5] px-3 py-1.5 text-xs font-semibold text-[#14532D] hover:bg-[#DCFCE7] whitespace-nowrap"
              >
                <Radar className="h-3.5 w-3.5" />
                <span>Buka Peta Celah &amp; Inovasi Kekinian</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2EAE5] text-[#52635A]">
                    <th className="py-2.5 pr-4 font-semibold">Area PM</th>
                    <th className="px-4 py-2.5 text-right font-semibold">
                      Total Program
                    </th>
                    <th className="px-4 py-2.5 text-right font-semibold">
                      Kuadran Transformatif
                    </th>
                    <th className="py-2.5 pl-4 font-semibold">
                      Status Cakupan
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2EE]">
                  {areaCoverage.map((row) => (
                    <tr key={row.code} className="hover:bg-[#FAFDFB]">
                      <td className="py-3 pr-4 font-semibold text-[#14221B]">
                        Area {row.code} · {row.label}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#334155]">
                        {row.total}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#14532D]">
                        {row.transformative}
                      </td>
                      <td className="py-3 pl-4 font-semibold">
                        <span
                          className={
                            row.status === 'Berdampak Nyata'
                              ? 'text-[#15803D]'
                              : row.status === 'Perlu Pendalaman'
                                ? 'text-[#B45309]'
                                : 'text-[#B91C1C]'
                          }
                        >
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* VIEW 2: DETEKSI CELAH EKOSISTEM & INOVASI KEKINIAN */}
      {activeTab === 'celah-inovasi' && (
        <div className="space-y-6">
          {/* Top Ecosystem Summary Strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#DCE5DF] bg-white p-4">
              <div className="text-xs font-semibold text-[#52635A]">
                Keragaman Kategori Mitra Aktif
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#14221B] tabular-nums">
                {ecosystemReport.filledCategoryCount}
                <span className="text-sm font-normal text-[#64748B]">
                  /{ecosystemReport.totalCategoryCount} kategori
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#52635A]">
                {ecosystemReport.missingCategories.length} kategori potensial
                belum terisi aktif
              </p>
            </div>

            <div className="rounded-xl border border-[#DCE5DF] bg-white p-4">
              <div className="text-xs font-semibold text-[#52635A]">
                Pilar Pentahelix Terisi
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#14532D] tabular-nums">
                {
                  ecosystemReport.pillars.filter(
                    (p) => p.status !== 'Celah Ekosistem'
                  ).length
                }
                <span className="text-sm font-normal text-[#64748B]">
                  /5 pilar
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#52635A]">
                Keluarga · Kesehatan/Desa · UMKM · Kampus · Komunitas
              </p>
            </div>

            <div className="rounded-xl border border-[#DCE5DF] bg-white p-4">
              <div className="text-xs font-semibold text-[#52635A]">
                Area PM Belum Transformatif
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#B45309] tabular-nums">
                {ecosystemReport.uncoveredPmAreas.length}
                <span className="text-sm font-normal text-[#64748B]">
                  /4 area
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#52635A]">
                Peluang utama pengembangan program berdampak
              </p>
            </div>

            <div className="rounded-xl border border-[#DCE5DF] bg-white p-4">
              <div className="text-xs font-semibold text-[#52635A]">
                Temuan Celah Eksekusi
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#14221B] tabular-nums">
                {ecosystemReport.operationalGaps.length}
              </div>
              <p className="mt-1 text-[11px] text-[#52635A]">
                Rantai Mitra → Program → Kegiatan → Bukti → M&amp;E
              </p>
            </div>
          </div>

          {ecosystemReport.concentrationWarning && (
            <div className="flex items-start gap-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-xs text-[#78350F]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
              <div>
                <div className="font-bold text-[#92400E]">
                  Deteksi Ketimpangan Ekosistem Mitra
                </div>
                <p className="mt-0.5 leading-relaxed">
                  {ecosystemReport.concentrationWarning}
                </p>
              </div>
            </div>
          )}

          {/* 5 Pilar Pentahelix Kemitraan */}
          <section className="rounded-xl border border-[#DCE5DF] bg-white p-5">
            <div className="mb-4">
              <h3 className="text-sm font-bold text-[#14221B]">
                Peta 5 Pilar Pentahelix Kemitraan Sekolah
              </h3>
              <p className="mt-0.5 text-xs text-[#52635A]">
                Mendeteksi otomatis unsur ekosistem mana yang sudah kuat dan
                unsur mana yang masih kosong sebagai bahan pengembangan inovasi
                sekolah.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2EAE5] text-[#52635A]">
                    <th className="py-2.5 pr-4 font-semibold">
                      Pilar Ekosistem
                    </th>
                    <th className="px-4 py-2.5 text-right font-semibold">
                      Mitra Aktif
                    </th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="py-2.5 pl-4 font-semibold">
                      Celah Kategori yang Bisa Dikembangkan
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2EE]">
                  {ecosystemReport.pillars.map((pillar) => (
                    <tr key={pillar.id} className="hover:bg-[#FAFDFB]">
                      <td className="py-3 pr-4 align-top">
                        <div className="font-semibold text-[#14221B]">
                          {pillar.label}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#52635A]">
                          {pillar.description}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right align-top font-mono font-semibold tabular-nums text-[#14221B]">
                        {pillar.activePartners}{' '}
                        <span className="font-normal text-[#64748B]">
                          / {pillar.totalPartners}
                        </span>
                      </td>
                      <td className="px-4 py-3 align-top font-semibold whitespace-nowrap">
                        <span
                          className={
                            pillar.status === 'Kuat'
                              ? 'text-[#15803D]'
                              : pillar.status === 'Tumbuh'
                                ? 'text-[#B45309]'
                                : 'text-[#B91C1C]'
                          }
                        >
                          {pillar.status}
                        </span>
                      </td>
                      <td className="py-3 pl-4 align-top text-[#334155]">
                        {pillar.missingCategories.length > 0 ? (
                          <span>
                            Belum ada mitra aktif:{' '}
                            <strong className="font-semibold text-[#14221B]">
                              {pillar.missingCategories.join(', ')}
                            </strong>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-medium text-[#15803D]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>
                              Seluruh kategori pilar ini sudah terisi aktif
                            </span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Operational Execution Chain Alerts */}
          <section className="rounded-xl border border-[#DCE5DF] bg-white p-5">
            <div className="mb-3">
              <h3 className="text-sm font-bold text-[#14221B]">
                Deteksi Celah Rantai Eksekusi &amp; Verifikasi Dampak
              </h3>
              <p className="mt-0.5 text-xs text-[#52635A]">
                Titik rawan kemitraan yang terdeteksi langsung dari data aktual
                agar tidak berhenti pada tataran rencana administratif.
              </p>
            </div>

            {ecosystemReport.operationalGaps.length === 0 ? (
              <div className="flex items-center gap-2.5 rounded-lg border border-[#B7E2C6] bg-[#F0FAF4] px-4 py-3 text-xs font-medium text-[#14532D]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Rantai eksekusi kemitraan (Mitra → Program → Kegiatan → Bukti
                  → M&amp;E) sudah terisi rapi. Fokuskan pembinaan pada
                  pendalaman inovasi kekinian di bawah ini.
                </span>
              </div>
            ) : (
              <div className="divide-y divide-[#EDF2EE]">
                {ecosystemReport.operationalGaps.map((gap) => (
                  <div
                    key={gap.id}
                    className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-bold ${
                          gap.severity === 'Tinggi'
                            ? 'text-[#B91C1C]'
                            : gap.severity === 'Sedang'
                              ? 'text-[#B45309]'
                              : 'text-[#14532D]'
                        }`}
                      >
                        Prioritas {gap.severity}
                      </span>
                      <span aria-hidden="true" className="text-[#94A3B8]">
                        ·
                      </span>
                      <span className="font-bold text-[#14221B]">
                        {gap.title}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#475569]">
                      {gap.detail}
                    </p>
                    <p className="text-xs font-medium text-[#14532D]">
                      Aksi disarankan: {gap.actionHint}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Lab Inovasi Kemitraan Kekinian */}
          <section className="rounded-xl border border-[#DCE5DF] bg-white p-5">
            <div className="flex flex-col gap-4 border-b border-[#EDF2EE] pb-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <div className="flex items-center gap-2 text-sm font-bold text-[#14221B]">
                  <Lightbulb className="h-4 w-4 text-[#14532D]" />
                  <span>
                    Bahan Pengembangan &amp; Blueprint Inovasi Kemitraan Kekinian
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#52635A]">
                  Setiap celah yang terdeteksi otomatis diterjemahkan menjadi
                  rancangan inovasi siap pakai. Tekan tombol AI untuk menyusun
                  blueprint kekinian yang dipersonalisasi penuh dengan konteks
                  sekolah Anda, lalu ubah sekali klik menjadi Lembar Berpikir 5
                  Langkah.
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={innovationFocus}
                  onChange={(e) => setInnovationFocus(e.target.value)}
                  placeholder="Fokus opsional (mis. literasi digital, STEM, adiwiyata)..."
                  className="w-full rounded-lg border border-[#D4DDD7] bg-white px-3 py-2 text-xs text-[#14221B] placeholder:text-[#8A9A91] focus:border-[#14532D] focus:outline-none sm:w-64"
                />
                <button
                  type="button"
                  onClick={() => void handleGenerateAiInnovations()}
                  disabled={generatingInnovation}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22] disabled:cursor-wait disabled:opacity-65 whitespace-nowrap"
                >
                  {generatingInnovation ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {generatingInnovation
                      ? 'Menyusun Blueprint AI...'
                      : 'Rancang Inovasi AI'}
                  </span>
                </button>
              </div>
            </div>

            {aiInnovationError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-[#B91C1C]">
                {aiInnovationError}
              </div>
            )}

            {aiInnovationSummary && (
              <div className="mt-4 rounded-lg border border-[#B7E2C6] bg-[#F0FAF4] px-4 py-3 text-xs leading-relaxed text-[#14532D]">
                <span className="font-bold">Arah Pengembangan AI:</span>{' '}
                {aiInnovationSummary}
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              {activeBlueprints.map((bp, idx) => (
                <article
                  key={bp.id}
                  className="flex flex-col justify-between rounded-xl border border-[#DCE5DF] bg-[#FAFDFB] p-4"
                >
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#52635A]">
                        <span>
                          0{idx + 1}. {bp.areaPm} · Mitra:{' '}
                          <strong className="text-[#14221B]">
                            {bp.kategoriMitraSasaran}
                          </strong>
                        </span>
                        <span className="font-semibold text-[#14532D]">
                          {bp.source === 'AI'
                            ? 'Rekomendasi AI'
                            : 'Blueprint Celah'}
                        </span>
                      </div>
                      <h4 className="mt-1 text-sm font-bold text-[#14221B]">
                        {bp.judulInovasi}
                      </h4>
                      <p className="mt-0.5 text-xs font-medium text-[#B45309]">
                        Menjawab celah: {bp.celahYangDijawab}
                      </p>
                    </div>

                    <div className="space-y-2 border-t border-[#E4ECE7] pt-2.5 text-xs leading-relaxed text-[#334155]">
                      <p>
                        <strong className="text-[#14221B]">
                          Kebaruan Kekinian:
                        </strong>{' '}
                        {bp.konsepInovasiKekinian}
                      </p>
                      <p>
                        <strong className="text-[#14221B]">
                          Aksi Pembelajaran:
                        </strong>{' '}
                        {bp.aksiPembelajaran}
                      </p>
                      <p>
                        <strong className="text-[#14221B]">
                          Indikator Dampak Murid:
                        </strong>{' '}
                        {bp.indikatorDampakNyata}
                      </p>
                      <p>
                        <strong className="text-[#14221B]">
                          Keberlanjutan RKT/RKAS:
                        </strong>{' '}
                        {bp.strategiRkas}
                      </p>
                      <p className="text-[#14532D]">
                        <strong>Langkah Cepat 30 Hari:</strong>{' '}
                        {bp.langkahCepat30Hari}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-end border-t border-[#E4ECE7] pt-3">
                    <button
                      type="button"
                      onClick={() => openModalFromBlueprint(bp)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#14532D]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#14532D] hover:bg-[#ECFDF5] whitespace-nowrap"
                    >
                      <span>Jadikan Lembar Berpikir 5 Langkah</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* VIEW 2: LEMBAR BERPIKIR 5 LANGKAH KRITIS */}
      {activeTab === 'lembar-berpikir' && (
        <div className="space-y-4">
          {/* Search & Quadrant Filter Bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari judul matriks, kebutuhan sekolah, atau aset mitra..."
                className="w-full rounded-lg border border-[#D4DDD7] bg-white py-2 pl-9 pr-3 text-xs text-[#14221B] placeholder:text-[#8A9A91] focus:border-[#14532D] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: 'Semua' },
                  { id: 'TRANSFORMATIF', label: 'Transformatif' },
                  { id: 'POTENSIAL', label: 'Potensial' },
                  { id: 'INSIDENTAL', label: 'Insidental' },
                  { id: 'ADMINISTRATIF', label: 'Administratif' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setQuadrantFilter(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    quadrantFilter === tab.id
                      ? 'bg-[#14532D] text-white'
                      : 'border border-[#D4DDD7] bg-white text-[#4B6155] hover:bg-[#F3F6F4]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Saved Worksheets */}
          {filteredWorksheets.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white px-6 py-12 text-center">
              <Layers className="mx-auto h-8 w-8 text-[#14532D]/60" />
              <p className="mt-3 text-sm font-semibold text-[#14221B]">
                Belum ada Lembar Berpikir Kemitraan Nyata tersimpan
              </p>
              <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-[#52635A]">
                Susun alur berpikir 5 langkah (Kebutuhan Nyata → Aset Mitra →
                Aksi Pembelajaran → Bukti Dampak Murid → Keberlanjutan RKAS)
                secara manual atau tarik langsung dari Program Kemitraan yang
                sudah ada.
              </p>
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
              >
                <Plus className="h-4 w-4" />
                <span>Susun Lembar Berpikir Pertama</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredWorksheets.map((entry) => {
                const qMeta = QUADRANT_LABELS[entry.kuadran];
                const qStyle = QUADRANT_STYLES[entry.kuadran];
                return (
                  <article
                    key={entry.id}
                    className="rounded-xl border border-[#DCE5DF] bg-white p-5"
                  >
                    <div className="flex flex-col gap-3 border-b border-[#EDF2EE] pb-3.5 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-[#14221B]">
                          {entry.judulMatriks}
                        </h3>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#52635A]">
                          <span className="font-semibold text-[#14221B]">
                            {entry.namaSekolah}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{entry.areaPm}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-semibold ${qStyle.accentText}`}>
                            {qMeta.shortTitle} ({qMeta.actionTag})
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            Keterlibatan {entry.skorKeterlibatan}/4 · Dampak{' '}
                            {entry.skorDampakMurid}/4
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDateID(entry.tanggalRefleksi)}</span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailWorksheet(entry)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#D4DDD7] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#14221B] hover:bg-[#F3F6F4]"
                        >
                          <Eye className="h-3.5 w-3.5 text-[#14532D]" />
                          <span>Detail</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(entry)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#D4DDD7] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#14221B] hover:bg-[#F3F6F4]"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-[#14532D]" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(entry)}
                          aria-label="Hapus lembar berpikir"
                          className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-white p-1.5 text-[#B91C1C] hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* 5-Step Flow Grid */}
                    <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-5">
                      <div>
                        <div className="text-[11px] font-bold text-[#14532D]">
                          01. Kebutuhan Nyata
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#334155]">
                          {entry.kebutuhanNyata || '-'}
                        </p>
                      </div>
                      <div>
                        <div className="text-[11px] font-bold text-[#14532D]">
                          02. Aset &amp; Mitra
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#334155]">
                          {entry.asetMitra || '-'}
                        </p>
                      </div>
                      <div>
                        <div className="text-[11px] font-bold text-[#14532D]">
                          03. Aksi Pembelajaran
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#334155]">
                          {entry.aksiPembelajaran || '-'}
                        </p>
                      </div>
                      <div>
                        <div className="text-[11px] font-bold text-[#14532D]">
                          04. Bukti Dampak Murid
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#334155]">
                          {entry.buktiDampak || 'Belum dicatat'}
                        </p>
                      </div>
                      <div>
                        <div className="text-[11px] font-bold text-[#14532D]">
                          05. Keberlanjutan RKAS
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#334155]">
                          {entry.keberlanjutanRkas || 'Belum dicatat'}
                        </p>
                      </div>
                    </div>

                    {entry.tindakLanjutPengawas && (
                      <div className="mt-4 border-t border-[#EDF2EE] pt-3 text-xs text-[#334155]">
                        <span className="font-bold text-[#14532D]">
                          Arah Tindak Lanjut Pengawas:
                        </span>{' '}
                        {entry.tindakLanjutPengawas}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MODAL 1: PROGRAM QUADRANT BREAKDOWN */}
      <Modal
        open={Boolean(selectedProgramItem)}
        onClose={() => setSelectedProgramItem(null)}
        title={selectedProgramItem?.namaProgram || 'Rincian Pemetaan Kuadran'}
        subtitle={
          selectedProgramItem
            ? `${selectedProgramItem.namaSekolah} · ${selectedProgramItem.areaPm}`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {selectedProgramItem && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] p-3">
                <div className="text-[11px] text-[#52635A]">Keterlibatan (X)</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-[#14532D] tabular-nums">
                  {selectedProgramItem.skorKeterlibatan}/4
                </div>
              </div>
              <div className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] p-3">
                <div className="text-[11px] text-[#52635A]">Dampak Murid (Y)</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-[#14532D] tabular-nums">
                  {selectedProgramItem.skorDampakMurid}/4
                </div>
              </div>
              <div className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] p-3">
                <div className="text-[11px] text-[#52635A]">Kegiatan Selesai</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-[#14221B] tabular-nums">
                  {selectedProgramItem.completedActivities}/
                  {selectedProgramItem.activityCount}
                </div>
              </div>
              <div className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] p-3">
                <div className="text-[11px] text-[#52635A]">Bukti &amp; Peserta</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-[#14221B] tabular-nums">
                  {selectedProgramItem.evidenceCount} bukti ·{' '}
                  {selectedProgramItem.totalParticipants} org
                </div>
              </div>
            </div>

            <div className="space-y-2 text-xs leading-relaxed text-[#334155]">
              <div>
                <span className="font-bold text-[#14221B]">Posisi Kuadran:</span>{' '}
                {QUADRANT_LABELS[selectedProgramItem.kuadran].title} (
                {QUADRANT_LABELS[selectedProgramItem.kuadran].actionTag})
              </div>
              <div>
                <span className="font-bold text-[#14221B]">Mitra Tertaut:</span>{' '}
                {selectedProgramItem.partnerNames.length > 0
                  ? selectedProgramItem.partnerNames.join(', ')
                  : 'Belum ada mitra ditautkan'}
              </div>
              <div>
                <span className="font-bold text-[#14221B]">Dasar Fakta:</span>{' '}
                {selectedProgramItem.alasanPemetaan}
              </div>
              <div>
                <span className="font-bold text-[#14532D]">
                  Saran Pembinaan Pengawas:
                </span>{' '}
                {selectedProgramItem.saranPembinaan}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E6ECE8] pt-4">
              <button
                type="button"
                onClick={() => setSelectedProgramItem(null)}
                className="rounded-lg border border-[#D4DDD7] bg-white px-4 py-2 text-xs font-semibold text-[#14221B] hover:bg-[#F3F6F4]"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  const pid = selectedProgramItem.programId;
                  setSelectedProgramItem(null);
                  openCreateModal(pid);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
              >
                <span>Susun Lembar Berpikir 5 Langkah</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL 2: DETAIL WORKSHEET */}
      <Modal
        open={Boolean(detailWorksheet)}
        onClose={() => setDetailWorksheet(null)}
        title={detailWorksheet?.judulMatriks || 'Detail Matriks Berpikir'}
        subtitle={
          detailWorksheet
            ? `${detailWorksheet.namaSekolah} · ${detailWorksheet.areaPm} · ${formatDateID(
                detailWorksheet.tanggalRefleksi
              )}`
            : undefined
        }
        maxWidthClass="max-w-3xl"
      >
        {detailWorksheet && (
          <div className="space-y-4 text-sm text-[#14221B]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6ECE8] pb-3 text-xs text-[#52635A]">
              <span className="font-semibold text-[#14532D]">
                {QUADRANT_LABELS[detailWorksheet.kuadran].title} —{' '}
                {QUADRANT_LABELS[detailWorksheet.kuadran].actionTag}
              </span>
              <span className="font-mono font-semibold tabular-nums text-[#14221B]">
                Keterlibatan {detailWorksheet.skorKeterlibatan}/4 · Dampak Murid{' '}
                {detailWorksheet.skorDampakMurid}/4
              </span>
            </div>

            <div className="space-y-3.5">
              <div>
                <h4 className="text-xs font-bold text-[#14532D]">
                  01. Kebutuhan Nyata Sekolah / Rapor Pendidikan
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-[#334155]">
                  {detailWorksheet.kebutuhanNyata}
                </p>
              </div>
              <div>
                <h4 className="text-xs font-bold text-[#14532D]">
                  02. Aset &amp; Mitra Paling Relevan
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-[#334155]">
                  {detailWorksheet.asetMitra}
                </p>
              </div>
              <div>
                <h4 className="text-xs font-bold text-[#14532D]">
                  03. Aksi Nyata di Proses Belajar
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-[#334155]">
                  {detailWorksheet.aksiPembelajaran}
                </p>
              </div>
              <div>
                <h4 className="text-xs font-bold text-[#14532D]">
                  04. Bukti Dampak Terukur (Sebelum vs Sesudah)
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-[#334155]">
                  {detailWorksheet.buktiDampak || 'Belum dicatat'}
                </p>
              </div>
              <div>
                <h4 className="text-xs font-bold text-[#14532D]">
                  05. Keberlanjutan &amp; Dukungan RKT/RKAS
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-[#334155]">
                  {detailWorksheet.keberlanjutanRkas || 'Belum dicatat'}
                </p>
              </div>
              {detailWorksheet.tindakLanjutPengawas && (
                <div className="border-t border-[#E6ECE8] pt-3">
                  <h4 className="text-xs font-bold text-[#14532D]">
                    Catatan &amp; Tindak Lanjut Pengawas Sekolah
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-[#334155]">
                    {detailWorksheet.tindakLanjutPengawas}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#E6ECE8] pt-4">
              <button
                type="button"
                onClick={() => setDetailWorksheet(null)}
                className="rounded-lg border border-[#D4DDD7] bg-white px-4 py-2 text-xs font-semibold text-[#14221B] hover:bg-[#F3F6F4]"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = detailWorksheet;
                  setDetailWorksheet(null);
                  openEditModal(target);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Lembar Ini</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL 3: CREATE / EDIT 5-STEP THINKING MATRIX */}
      <Modal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingEntry(null);
        }}
        preventAccidentalClose
        title={
          editingEntry
            ? 'Edit Lembar Matriks Berpikir Kemitraan Nyata'
            : 'Susun Lembar Matriks Berpikir Kemitraan Nyata'
        }
        subtitle="Rancang atau refleksikan kemitraan agar bergerak dari seremonial menuju dampak nyata bagi murid."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleSubmitForm} className="space-y-4">
          <FormFillExampleBar onFillAll={fillMatrixExample} />

          {/* Optional Auto-Fill from Existing Program */}
          {dataset.programs.length > 0 && (
            <div className="rounded-lg border border-[#DCE8E0] bg-[#F7FAF8] p-3.5">
              <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#14532D]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Tarik Data Otomatis dari Program Kemitraan (Opsional)</span>
              </label>
              <select
                value={form.programId}
                onChange={(e) => {
                  const pid = e.target.value;
                  setForm((prev) => ({ ...prev, programId: pid }));
                  const found = dataset.programs.find((p) => p.id === pid);
                  if (found) hydrateFormFromProgram(found);
                }}
                className={inputClass}
              >
                <option value="">
                  — Susun Mandiri (Tanpa Menautkan Program) —
                </option>
                {dataset.programs.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.namaSekolah ? `${pr.namaSekolah} · ` : ''}
                    {pr.kodeProgram ? `${pr.kodeProgram} — ` : ''}
                    {pr.namaProgram}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Core Identity */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Nama Sekolah *</label>
              <input
                type="text"
                list="mitra-kita-school-list"
                value={form.namaSekolah}
                onChange={(e) =>
                  setForm({ ...form, namaSekolah: e.target.value })
                }
                placeholder="Nama satuan pendidikan"
                className={inputClass}
              />
              <FieldExampleHint
                examples={THINKING_MATRIX_FIELD_EXAMPLES.namaSekolah}
                fieldLabel="Nama Sekolah"
                onApply={(val) => setForm({ ...form, namaSekolah: val })}
              />
              {formErrors.namaSekolah && (
                <p className="mt-1 text-xs text-[#B91C1C]">
                  {formErrors.namaSekolah}
                </p>
              )}
            </div>

            <div>
              <label className={labelClass}>Tanggal Refleksi *</label>
              <input
                type="date"
                value={form.tanggalRefleksi}
                onChange={(e) =>
                  setForm({ ...form, tanggalRefleksi: e.target.value })
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Judul Matriks / Tema Kemitraan *</label>
              <input
                type="text"
                value={form.judulMatriks}
                onChange={(e) =>
                  setForm({ ...form, judulMatriks: e.target.value })
                }
                placeholder="Contoh: Transformasi Pojok Literasi Berbasis Keluarga"
                className={inputClass}
              />
              <FieldExampleHint
                examples={THINKING_MATRIX_FIELD_EXAMPLES.judulMatriks}
                fieldLabel="Judul Matriks Berpikir Kemitraan Nyata"
                context={`Sekolah: ${form.namaSekolah} · Area PM: ${form.areaPm}`}
                onApply={(val) => setForm({ ...form, judulMatriks: val })}
              />
              {formErrors.judulMatriks && (
                <p className="mt-1 text-xs text-[#B91C1C]">
                  {formErrors.judulMatriks}
                </p>
              )}
            </div>

            <div>
              <label className={labelClass}>Area Pembelajaran Mendalam</label>
              <select
                value={form.areaPm}
                onChange={(e) =>
                  setForm({
                    ...form,
                    areaPm: e.target.value as PmLeadershipArea,
                  })
                }
                className={inputClass}
              >
                {PM_LEADERSHIP_AREAS.map((area) => (
                  <option key={area.code} value={area.label}>
                    Area {area.code} · {area.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 5 Critical Thinking Steps */}
          <div className="space-y-4 border-t border-[#E6ECE8] pt-4">
            <div>
              <label className={labelClass}>
                01. Kebutuhan Nyata Sekolah / Rapor Pendidikan *
              </label>
              <textarea
                rows={2}
                value={form.kebutuhanNyata}
                onChange={(e) =>
                  setForm({ ...form, kebutuhanNyata: e.target.value })
                }
                placeholder="Masalah belajar nyata apa yang ingin diselesaikan melalui kemitraan ini?"
                className={inputClass}
              />
              <FieldExampleHint
                examples={THINKING_MATRIX_FIELD_EXAMPLES.kebutuhanNyata}
                fieldLabel="Kebutuhan Nyata Sekolah / Rapor Pendidikan"
                context={`Tema: ${form.judulMatriks || form.areaPm}`}
                onApply={(val) => setForm({ ...form, kebutuhanNyata: val })}
              />
              {formErrors.kebutuhanNyata && (
                <p className="mt-1 text-xs text-[#B91C1C]">
                  {formErrors.kebutuhanNyata}
                </p>
              )}
            </div>

            <div>
              <label className={labelClass}>
                02. Aset &amp; Mitra Paling Relevan *
              </label>
              <textarea
                rows={2}
                value={form.asetMitra}
                onChange={(e) => setForm({ ...form, asetMitra: e.target.value })}
                placeholder="Siapa mitra lokal yang punya keahlian, fasilitas, atau jejaring paling sesuai?"
                className={inputClass}
              />
              <FieldExampleHint
                examples={THINKING_MATRIX_FIELD_EXAMPLES.asetMitra}
                fieldLabel="Aset & Mitra Lokal yang Relevan"
                context={`Kebutuhan: ${form.kebutuhanNyata.slice(0, 120)}`}
                onApply={(val) => setForm({ ...form, asetMitra: val })}
              />
              {formErrors.asetMitra && (
                <p className="mt-1 text-xs text-[#B91C1C]">
                  {formErrors.asetMitra}
                </p>
              )}
            </div>

            <div>
              <label className={labelClass}>
                03. Aksi Nyata di Proses Belajar *
              </label>
              <textarea
                rows={2}
                value={form.aksiPembelajaran}
                onChange={(e) =>
                  setForm({ ...form, aksiPembelajaran: e.target.value })
                }
                placeholder="Apa peran konkret mitra bersama guru dan murid di kelas atau lapangan?"
                className={inputClass}
              />
              <FieldExampleHint
                examples={THINKING_MATRIX_FIELD_EXAMPLES.aksiPembelajaran}
                fieldLabel="Aksi Nyata Kemitraan di Proses Belajar Murid"
                context={`Mitra: ${form.asetMitra.slice(0, 120)}`}
                onApply={(val) => setForm({ ...form, aksiPembelajaran: val })}
              />
              {formErrors.aksiPembelajaran && (
                <p className="mt-1 text-xs text-[#B91C1C]">
                  {formErrors.aksiPembelajaran}
                </p>
              )}
            </div>

            <div>
              <label className={labelClass}>
                04. Bukti Dampak Terukur (Sebelum vs Sesudah)
              </label>
              <textarea
                rows={2}
                value={form.buktiDampak}
                onChange={(e) =>
                  setForm({ ...form, buktiDampak: e.target.value })
                }
                placeholder="Perubahan nyata apa pada karya, kebiasaan, atau capaian murid (bukan sekadar daftar hadir)?"
                className={inputClass}
              />
              <FieldExampleHint
                examples={THINKING_MATRIX_FIELD_EXAMPLES.buktiDampak}
                fieldLabel="Bukti Dampak Nyata Sebelum vs Sesudah pada Murid"
                context={`Aksi: ${form.aksiPembelajaran.slice(0, 120)}`}
                onApply={(val) => setForm({ ...form, buktiDampak: val })}
              />
            </div>

            <div>
              <label className={labelClass}>
                05. Keberlanjutan &amp; Dukungan RKT/RKAS
              </label>
              <textarea
                rows={2}
                value={form.keberlanjutanRkas}
                onChange={(e) =>
                  setForm({ ...form, keberlanjutanRkas: e.target.value })
                }
                placeholder="Bagaimana kemitraan ini dijaga agar berlanjut dalam RKT, RKAS, atau PKS/MoU?"
                className={inputClass}
              />
              <FieldExampleHint
                examples={THINKING_MATRIX_FIELD_EXAMPLES.keberlanjutanRkas}
                fieldLabel="Keberlanjutan Kemitraan & Dukungan RKT/RKAS"
                context={`Tema: ${form.judulMatriks || form.areaPm}`}
                onApply={(val) => setForm({ ...form, keberlanjutanRkas: val })}
              />
            </div>
          </div>

          {/* 2-Axis Rubric Scoring */}
          <div className="space-y-4 border-t border-[#E6ECE8] pt-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className={labelClass}>
                  Sumbu X · Kedalaman Keterlibatan Mitra (1–4)
                </label>
                <div className="space-y-1.5">
                  {INVOLVEMENT_RUBRIC.map((opt) => (
                    <button
                      key={opt.score}
                      type="button"
                      onClick={() =>
                        setForm({ ...form, skorKeterlibatan: opt.score })
                      }
                      className={`w-full rounded-lg border px-3 py-2 text-left transition-colors ${
                        form.skorKeterlibatan === opt.score
                          ? 'border-[#14532D] bg-[#F0FAF4]'
                          : 'border-[#DCE5DF] bg-white hover:bg-[#FAFDFB]'
                      }`}
                    >
                      <div className="text-xs font-bold text-[#14221B]">
                        {opt.label}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#52635A]">
                        {opt.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className={labelClass}>
                  Sumbu Y · Dampak Nyata pada Murid (1–4)
                </label>
                <div className="space-y-1.5">
                  {IMPACT_RUBRIC.map((opt) => (
                    <button
                      key={opt.score}
                      type="button"
                      onClick={() =>
                        setForm({ ...form, skorDampakMurid: opt.score })
                      }
                      className={`w-full rounded-lg border px-3 py-2 text-left transition-colors ${
                        form.skorDampakMurid === opt.score
                          ? 'border-[#14532D] bg-[#F0FAF4]'
                          : 'border-[#DCE5DF] bg-white hover:bg-[#FAFDFB]'
                      }`}
                    >
                      <div className="text-xs font-bold text-[#14221B]">
                        {opt.label}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#52635A]">
                        {opt.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Live Quadrant Classification Preview */}
            <div
              className={`rounded-lg border px-4 py-3 text-xs ${QUADRANT_STYLES[liveFormQuadrant].surface} ${QUADRANT_STYLES[liveFormQuadrant].border}`}
            >
              <div
                className={`font-bold ${QUADRANT_STYLES[liveFormQuadrant].heading}`}
              >
                Hasil Pemetaan: {QUADRANT_LABELS[liveFormQuadrant].title} —{' '}
                {QUADRANT_LABELS[liveFormQuadrant].actionTag}
              </div>
              <div
                className={`mt-0.5 ${QUADRANT_STYLES[liveFormQuadrant].subtext}`}
              >
                {QUADRANT_LABELS[liveFormQuadrant].summary}
              </div>
            </div>

            <div>
              <label className={labelClass}>
                Catatan &amp; Rencana Pembinaan Pengawas Sekolah
              </label>
              <textarea
                rows={2}
                value={form.tindakLanjutPengawas}
                onChange={(e) =>
                  setForm({ ...form, tindakLanjutPengawas: e.target.value })
                }
                placeholder="Langkah pembinaan konkret Pengawas untuk mendorong kemitraan ke Kuadran Transformatif"
                className={inputClass}
              />
              <FieldExampleHint
                examples={THINKING_MATRIX_FIELD_EXAMPLES.tindakLanjutPengawas}
                fieldLabel="Catatan & Rencana Pembinaan Pengawas Sekolah"
                context={`Kuadran saat ini: ${QUADRANT_LABELS[liveFormQuadrant].shortTitle}`}
                onApply={(val) =>
                  setForm({ ...form, tindakLanjutPengawas: val })
                }
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#E6ECE8] pt-4">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingEntry(null);
              }}
              className="rounded-lg border border-[#D4DDD7] bg-white px-4 py-2 text-xs font-semibold text-[#14221B] hover:bg-[#F3F6F4]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#14532D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
            >
              {editingEntry ? 'Simpan Perubahan' : 'Simpan Matriks Berpikir'}
            </button>
          </div>
        </form>
      </Modal>

      {/* DELETE CONFIRMATION */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Lembar Matriks Berpikir?"
        description={
          deleteTarget
            ? `Lembar "${deleteTarget.judulMatriks}" (${deleteTarget.namaSekolah}) akan dihapus permanen dari database.`
            : ''
        }
        confirmLabel="Ya, Hapus"
        variant="danger"
        onConfirm={() => {
          if (deleteTarget) {
            deleteThinkingMatrix(deleteTarget.id);
          }
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
