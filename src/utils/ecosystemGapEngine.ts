import {
  EvidenceItem,
  MonitoringEvaluation,
  Partner,
  PARTNER_CATEGORIES,
  PartnerCategory,
  PartnershipActivity,
  PartnershipProgram,
  PM_LEADERSHIP_AREAS,
  PmLeadershipArea,
  ThinkingMatrixEntry,
} from '../types/mitraKita';
import { MappedProgramMatrixItem } from './matrixExporters';

export interface PentahelixPillarStatus {
  id: string;
  label: string;
  description: string;
  categories: PartnerCategory[];
  totalPartners: number;
  activePartners: number;
  missingCategories: PartnerCategory[];
  status: 'Kuat' | 'Tumbuh' | 'Celah Ekosistem';
}

export interface CategoryGapItem {
  category: PartnerCategory;
  total: number;
  active: number;
  isGap: boolean;
}

export interface OperationalGapAlert {
  id: string;
  severity: 'Tinggi' | 'Sedang' | 'Peluang';
  title: string;
  detail: string;
  actionHint: string;
  count: number;
}

export interface InnovationBlueprint {
  id: string;
  judulInovasi: string;
  celahYangDijawab: string;
  areaPm: PmLeadershipArea;
  kategoriMitraSasaran: string;
  kebutuhanNyata: string;
  asetMitra: string;
  konsepInovasiKekinian: string;
  aksiPembelajaran: string;
  indikatorDampakNyata: string;
  strategiRkas: string;
  langkahCepat30Hari: string;
  source: 'OTOMATIS' | 'AI';
}

export interface EcosystemGapReport {
  schoolScope: string;
  pillars: PentahelixPillarStatus[];
  categoryCoverage: CategoryGapItem[];
  filledCategoryCount: number;
  totalCategoryCount: number;
  missingCategories: PartnerCategory[];
  uncoveredPmAreas: PmLeadershipArea[];
  operationalGaps: OperationalGapAlert[];
  concentrationWarning: string | null;
  starterBlueprints: InnovationBlueprint[];
}

const PENTAHELIX_DEFINITIONS: Array<{
  id: string;
  label: string;
  description: string;
  categories: PartnerCategory[];
}> = [
  {
    id: 'keluarga',
    label: 'Pilar 1 · Keluarga & Komite',
    description: 'Sinergi pengasuhan, literasi rumah, dan tata kelola partisipatif.',
    categories: ['Orang Tua', 'Komite Sekolah'],
  },
  {
    id: 'pemerintah-kesehatan',
    label: 'Pilar 2 · Layanan Kesehatan & Pemerintahan',
    description: 'Sekolah sehat, keamanan pangan, perlindungan anak, dan dukungan desa.',
    categories: ['Puskesmas', 'Pemerintah Desa/Kelurahan'],
  },
  {
    id: 'dudi-umkm',
    label: 'Pilar 3 · UMKM & Dunia Usaha (DUDI)',
    description: 'Kewirausahaan kearifan lokal, magang mikro, dan praktik kerja nyata.',
    categories: ['UMKM', 'Dunia Usaha'],
  },
  {
    id: 'akademisi',
    label: 'Pilar 4 · Akademisi & Perguruan Tinggi',
    description: 'Riset aksi guru, penguatan numerasi/STEM, dan pendampingan teknologi.',
    categories: ['Perguruan Tinggi'],
  },
  {
    id: 'komunitas',
    label: 'Pilar 5 · Komunitas & Masyarakat',
    description: 'Komunitas literasi, seni budaya, lingkungan hidup, dan relawan edukasi.',
    categories: ['Komunitas Pendidikan', 'Organisasi Masyarakat', 'Lainnya'],
  },
];

export function analyzeEcosystemGaps(params: {
  schoolScope: string;
  partners: Partner[];
  programs: PartnershipProgram[];
  activities: PartnershipActivity[];
  evidences: EvidenceItem[];
  evaluations: MonitoringEvaluation[];
  worksheets: ThinkingMatrixEntry[];
  mappedPrograms: MappedProgramMatrixItem[];
}): EcosystemGapReport {
  const {
    schoolScope,
    partners,
    programs,
    activities,
    evidences,
    evaluations,
    worksheets,
    mappedPrograms,
  } = params;

  const categoryCoverage: CategoryGapItem[] = PARTNER_CATEGORIES.map((cat) => {
    const matched = partners.filter((p) => p.kategori === cat);
    const active = matched.filter((p) => p.status === 'Aktif').length;
    return {
      category: cat,
      total: matched.length,
      active,
      isGap: active === 0,
    };
  });

  const pillars: PentahelixPillarStatus[] = PENTAHELIX_DEFINITIONS.map((def) => {
    const matched = partners.filter((p) => def.categories.includes(p.kategori));
    const active = matched.filter((p) => p.status === 'Aktif').length;
    const missingCategories = def.categories.filter(
      (cat) => !matched.some((p) => p.kategori === cat && p.status === 'Aktif')
    );
    const status: PentahelixPillarStatus['status'] =
      active >= 2 || (def.categories.length === 1 && active >= 1)
        ? 'Kuat'
        : active >= 1
          ? 'Tumbuh'
          : 'Celah Ekosistem';
    return {
      id: def.id,
      label: def.label,
      description: def.description,
      categories: def.categories,
      totalPartners: matched.length,
      activePartners: active,
      missingCategories,
      status,
    };
  });

  const filledCategoryCount = categoryCoverage.filter((c) => c.active > 0).length;
  const missingCategories = categoryCoverage
    .filter((c) => c.category !== 'Lainnya' && c.isGap)
    .map((c) => c.category);

  // Concentration check: e.g. >70% partners from Orang Tua + Komite Sekolah
  let concentrationWarning: string | null = null;
  if (partners.length >= 3) {
    const familyCount = partners.filter(
      (p) => p.kategori === 'Orang Tua' || p.kategori === 'Komite Sekolah'
    ).length;
    const pct = Math.round((familyCount / partners.length) * 100);
    if (pct >= 70) {
      concentrationWarning = `${pct}% mitra saat ini masih terkonsentrasi pada Orang Tua & Komite Sekolah. Perlu ekspansi terarah ke UMKM, Puskesmas, Perguruan Tinggi, atau Komunitas Pendidikan agar ekosistem belajar lebih kaya.`;
    }
  }

  // Uncovered PM areas (no transformative program yet)
  const uncoveredPmAreas: PmLeadershipArea[] = PM_LEADERSHIP_AREAS.filter(
    (area) =>
      !mappedPrograms.some(
        (m) => m.areaPm === area.label && m.kuadran === 'TRANSFORMATIF'
      )
  ).map((a) => a.label);

  // Operational Execution Chain Gaps
  const operationalGaps: OperationalGapAlert[] = [];

  const linkedPartnerIds = new Set<string>();
  programs.forEach((pr) => pr.partnerIds.forEach((id) => linkedPartnerIds.add(id)));
  const idleActivePartners = partners.filter(
    (p) => p.status === 'Aktif' && !linkedPartnerIds.has(p.id)
  );
  if (idleActivePartners.length > 0) {
    operationalGaps.push({
      id: 'gap-idle-partners',
      severity: 'Sedang',
      title: `${idleActivePartners.length} Mitra Aktif Belum Tertaut Program`,
      detail: `Mitra seperti ${idleActivePartners
        .slice(0, 3)
        .map((p) => p.nama)
        .join(', ')} sudah berstatus Aktif tetapi belum diaktifkan dalam Program Kemitraan mana pun.`,
      actionHint:
        'Tautkan mitra tersebut pada Program Kemitraan atau rancang 1 projek pembelajaran kolaboratif.',
      count: idleActivePartners.length,
    });
  }

  const programsWithoutActivities = programs.filter(
    (pr) =>
      (pr.status === 'Direncanakan' || pr.status === 'Sedang Berjalan') &&
      !activities.some((a) => a.programId === pr.id)
  );
  if (programsWithoutActivities.length > 0) {
    operationalGaps.push({
      id: 'gap-programs-no-act',
      severity: 'Tinggi',
      title: `${programsWithoutActivities.length} Program Belum Memiliki Kegiatan Nyata`,
      detail: `Program (${programsWithoutActivities
        .slice(0, 2)
        .map((p) => p.namaProgram)
        .join(', ')}) masih berada di tahap rencana dan belum dieksekusi di lapangan.`,
      actionHint:
        'Jadwalkan kegiatan perdana bersama mitra dalam 30 hari agar kemitraan tidak berhenti di atas kertas.',
      count: programsWithoutActivities.length,
    });
  }

  const completedWithoutEvidence = programs.filter((pr) => {
    const hasCompleted = activities.some(
      (a) => a.programId === pr.id && a.status === 'Selesai'
    );
    const hasEvidence = evidences.some((e) => e.programId === pr.id);
    return hasCompleted && !hasEvidence;
  });
  if (completedWithoutEvidence.length > 0) {
    operationalGaps.push({
      id: 'gap-no-evidence',
      severity: 'Tinggi',
      title: `${completedWithoutEvidence.length} Program Terlaksana Tanpa Bukti Dokumentasi`,
      detail:
        'Kegiatan sudah selesai dilaksanakan, tetapi belum ada unggahan foto, daftar hadir, MoU, atau berita acara pada Bukti & Dokumentasi.',
      actionHint:
        'Terbitkan Berita Acara otomatis melalui menu Dokumen & MoU lalu catat ke Bukti & Dokumentasi.',
      count: completedWithoutEvidence.length,
    });
  }

  const activeProgramsWithoutEval = programs.filter(
    (pr) =>
      (pr.status === 'Sedang Berjalan' || pr.status === 'Selesai') &&
      !evaluations.some((ev) => ev.programId === pr.id)
  );
  if (activeProgramsWithoutEval.length > 0) {
    operationalGaps.push({
      id: 'gap-no-eval',
      severity: 'Sedang',
      title: `${activeProgramsWithoutEval.length} Program Berjalan/Selesai Belum Dievaluasi M&E`,
      detail:
        'Dampak dan keterlaksanaan program belum dinilai pada instrumen Monitoring & Evaluasi 10 indikator.',
      actionHint:
        'Lakukan penilaian M&E singkat agar dampak belajar murid terverifikasi secara objektif.',
      count: activeProgramsWithoutEval.length,
    });
  }

  if (worksheets.length === 0) {
    operationalGaps.push({
      id: 'gap-no-worksheet',
      severity: 'Peluang',
      title: 'Belum Ada Lembar Berpikir 5 Langkah Tersimpan',
      detail:
        'Perencanaan kemitraan belum dipetakan pada alur berpikir Kebutuhan Nyata → Aset Mitra → Aksi Belajar → Bukti Dampak → Keberlanjutan RKAS.',
      actionHint:
        'Klik tombol "Jadikan Lembar Berpikir" pada salah satu ide inovasi di bawah ini.',
      count: 1,
    });
  }

  // Build Instant Starter Innovation Blueprints mapped to real detected gaps
  const starterBlueprints: InnovationBlueprint[] = [];

  if (
    uncoveredPmAreas.includes('Pemanfaatan Digital') ||
    missingCategories.includes('Komunitas Pendidikan') ||
    missingCategories.includes('Perguruan Tinggi')
  ) {
    starterBlueprints.push({
      id: 'std-digital-family',
      judulInovasi: 'Klinik Literasi Digital & Portofolio Karya Murid Berbasis Keluarga',
      celahYangDijawab: uncoveredPmAreas.includes('Pemanfaatan Digital')
        ? 'Area C (Pemanfaatan Digital) belum memiliki kemitraan transformatif'
        : 'Pilar Akademisi / Komunitas Pendidikan belum terisi mitra aktif',
      areaPm: 'Pemanfaatan Digital',
      kategoriMitraSasaran: missingCategories.includes('Perguruan Tinggi')
        ? 'Perguruan Tinggi'
        : 'Komunitas Pendidikan',
      kebutuhanNyata:
        'Pemanfaatan gawai oleh murid belum terarah ke pembelajaran bermakna dan dokumentasi karya belajar masih bersifat manual.',
      asetMitra:
        'Mahasiswa/dosen pengabdian Perguruan Tinggi atau relawan Komunitas Pendidikan Digital yang menguasai literasi digital ramah anak dan desain portofolio belajar.',
      konsepInovasiKekinian:
        'Pembelajaran kolaboratif membuat portofolio karya digital sederhana murid disertai kelas keamanan siber ramah anak bagi orang tua.',
      aksiPembelajaran:
        'Mentor mitra bersama guru memandu murid mengubah hasil proyek kelas menjadi poster/e-book mini, sementara orang tua mengikuti sesi pendampingan penggunaan gawai sehat.',
      indikatorDampakNyata:
        'Minimal 80% murid memiliki portofolio karya digital per semester dan 75% keluarga menyepakati aturan waktu belajar digital di rumah.',
      strategiRkas:
        'Dialokasikan pada RKAS untuk akses internet/bahan presentasi panen karya serta dikukuhkan dalam PKS tahunan bersama kampus/komunitas.',
      langkahCepat30Hari:
        'Identifikasi 1 komunitas literasi digital atau prodi PGSD/Informatika terdekat dan terbitkan Surat Undangan penjajakan lewat menu Dokumen & MoU.',
      source: 'OTOMATIS',
    });
  }

  if (
    missingCategories.includes('UMKM') ||
    missingCategories.includes('Dunia Usaha')
  ) {
    starterBlueprints.push({
      id: 'std-umkm-projek',
      judulInovasi: 'Lab Wirausaha Mikro & Projek Kearifan Lokal Bersama UMKM Sekitar',
      celahYangDijawab:
        'Pilar UMKM & Dunia Usaha belum memiliki mitra aktif (celah pembelajaran kontekstual)',
      areaPm: 'Kemitraan Pembelajaran',
      kategoriMitraSasaran: missingCategories.includes('UMKM')
        ? 'UMKM'
        : 'Dunia Usaha',
      kebutuhanNyata:
        'Pembelajaran numerasi, IPAS, dan karakter kemandirian murid masih dominan teoritis di kelas dan belum terhubung dengan dunia kerja nyata di sekitar sekolah.',
      asetMitra:
        'Pelaku UMKM lokal (kuliner sehat, kerajinan, pertanian/perikanan olahan) yang memiliki tempat produksi dekat sekolah dan pengalaman langsung mengelola usaha.',
      konsepInovasiKekinian:
        'Model Micro-Apprenticeship / Projek Nyata: murid mengamati rantai produksi, menghitung biaya sederhana (numerasi terapan), dan membuat prototipe kemasan ramah lingkungan.',
      aksiPembelajaran:
        'Kunjungan belajar terstruktur ke sentra UMKM dilanjutkan sesi mentoring pelaku usaha di sekolah hingga pameran Panen Karya bersama orang tua.',
      indikatorDampakNyata:
        'Terbentuk minimal 1 produk projek kolaboratif per rombel dengan laporan refleksi numerasi terapan dan peningkatan kepercayaan diri presentasi murid.',
      strategiRkas:
        'Dukungan bahan praktik projek tercantum di RKAS serta MoU kemitraan non-finansial dengan paguyuban UMKM desa/kelurahan.',
      langkahCepat30Hari:
        'Petakan 2 UMKM paling ramah anak dalam radius 1 km dari sekolah lalu jadwalkan observasi guru dan kepala sekolah.',
      source: 'OTOMATIS',
    });
  }

  if (
    missingCategories.includes('Puskesmas') ||
    missingCategories.includes('Pemerintah Desa/Kelurahan') ||
    uncoveredPmAreas.includes('Lingkungan Belajar')
  ) {
    starterBlueprints.push({
      id: 'std-sehat-lingkungan',
      judulInovasi: 'Ekosistem Sekolah Sehat & Audit Lingkungan Berbasis Data Murid',
      celahYangDijawab: uncoveredPmAreas.includes('Lingkungan Belajar')
        ? 'Area B (Lingkungan Belajar) masih membutuhkan kemitraan berdampak nyata'
        : 'Pilar Layanan Kesehatan (Puskesmas) / Pemerintah Desa belum terisi aktif',
      areaPm: 'Lingkungan Belajar',
      kategoriMitraSasaran: missingCategories.includes('Puskesmas')
        ? 'Puskesmas'
        : 'Pemerintah Desa/Kelurahan',
      kebutuhanNyata:
        'Pembiasaan hidup bersih, konsumsi jajanan sehat, serta pengelolaan sampah sekolah belum ditopang data pemantauan rutin dan keterlibatan ahli kesehatan.',
      asetMitra:
        'Tim Gizi & Promosi Kesehatan Puskesmas serta perangkat Desa/Kelurahan yang memiliki tenaga ahli, alat skrining dasar, dan program lingkungan bersih.',
      konsepInovasiKekinian:
        'Citizen Science tingkat sekolah: kader murid (Dokter Kecil / Duta Hijau) dilatih mencatat data kebersihan kantin & pemilahan sampah bulanan bersama tenaga Puskesmas.',
      aksiPembelajaran:
        'Integrasi skrining kesehatan dan audit kantin sehat ke dalam projek IPAS/PJOK, sehingga murid menganalisis data nyata sekolahnya sendiri.',
      indikatorDampakNyata:
        '100% pengelola kantin memenuhi standar higienitas, penurunan timbulan sampah plastik harian sekolah, dan tersedianya rapor kesehatan berkala murid.',
      strategiRkas:
        'Masuk agenda tetap RKT/RKAS untuk penguatan UKS/sanitasi serta MoU resmi 2 tahun ajaran bersama Puskesmas dan Pemerintah Desa.',
      langkahCepat30Hari:
        'Susun draft MoU Sekolah Sehat di menu Dokumen & MoU dan koordinasikan jadwal skrining perdana dengan koordinator UKS Puskesmas.',
      source: 'OTOMATIS',
    });
  }

  if (
    uncoveredPmAreas.includes('Praktik Pedagogis') ||
    starterBlueprints.length < 3
  ) {
    starterBlueprints.push({
      id: 'std-pedagogis-inspirasi',
      judulInovasi: 'Co-Teaching Praktisi & Kelas Inspirasi Berbasis Rapor Pendidikan',
      celahYangDijawab: uncoveredPmAreas.includes('Praktik Pedagogis')
        ? 'Area A (Praktik Pedagogis) belum memiliki program kemitraan transformatif'
        : 'Mendorong lompatan dari kemitraan seremonial menjadi kolaborasi langsung di ruang kelas',
      areaPm: 'Praktik Pedagogis',
      kategoriMitraSasaran: 'Orang Tua',
      kebutuhanNyata:
        'Guru membutuhkan variasi konteks nyata pada pembelajaran mendalam agar murid tidak sekadar menghafal materi, melainkan mampu memecahkan masalah sehari-hari.',
      asetMitra:
        'Keberagaman profesi orang tua, alumni, dan praktisi komunitas lokal (petani modern, bidan, teknisi, pustakawan, pengrajin) yang relevan dengan topik pelajaran.',
      konsepInovasiKekinian:
        'Co-Teaching Terjadwal: praktisi mitra bukan sekadar ceramah umum, melainkan berpasangan dengan guru merancang 1 tantangan kontekstual di kelas.',
      aksiPembelajaran:
        'Guru dan mitra praktisi menyusun lembar tantangan 60 menit di kelas, murid berdiskusi memecahkan kasus nyata, lalu merefleksikan pembelajarannya.',
      indikatorDampakNyata:
        'Terlaksana minimal 1 sesi co-teaching praktisi per bulan per jenjang kelas disertai hasil asesmen formatif dan umpan balik keaktifan murid.',
      strategiRkas:
        'Pemetaan bank data profesi orang tua pada awal tahun ajaran dan pencantuman kalender kelas inspirasi pada RKT sekolah tanpa membebani biaya besar.',
      langkahCepat30Hari:
        'Sebarkan formulir pendataan keahlian orang tua/komite dan pilih 2 topik pelajaran bulan depan untuk uji coba sesi co-teaching.',
      source: 'OTOMATIS',
    });
  }

  return {
    schoolScope,
    pillars,
    categoryCoverage,
    filledCategoryCount,
    totalCategoryCount: PARTNER_CATEGORIES.length,
    missingCategories,
    uncoveredPmAreas,
    operationalGaps,
    concentrationWarning,
    starterBlueprints: starterBlueprints.slice(0, 4),
  };
}
