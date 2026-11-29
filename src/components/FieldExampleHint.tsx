import React, { useMemo, useState } from 'react';
import {
  Loader2,
  MousePointerClick,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';

export interface ExampleOption {
  label?: string;
  value: string;
}

interface FieldExampleHintProps {
  examples: ReadonlyArray<string | ExampleOption>;
  onApply: (value: string) => void;
  disabled?: boolean;
  /** Optional descriptive field label for sharper AI examples */
  fieldLabel?: string;
  /** Optional live form context (e.g., selected partner category or school name) */
  context?: string;
  /** Set false for sequential auto-IDs where AI generation isn't helpful */
  allowAiMore?: boolean;
}

function normalizeExample(item: string | ExampleOption): ExampleOption {
  return typeof item === 'string' ? { value: item } : item;
}

export const FieldExampleHint: React.FC<FieldExampleHintProps> = ({
  examples,
  onApply,
  disabled = false,
  fieldLabel,
  context,
  allowAiMore = true,
}) => {
  const [index, setIndex] = useState(0);
  const [aiExamples, setAiExamples] = useState<ExampleOption[]>([]);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const baseExamples = useMemo(
    () => examples.map(normalizeExample),
    [examples]
  );

  const allExamples = useMemo(
    () => [...baseExamples, ...aiExamples],
    [baseExamples, aiExamples]
  );

  if (disabled || allExamples.length === 0) return null;

  const safeIndex = index % allExamples.length;
  const current = allExamples[safeIndex];
  const isAiGenerated = safeIndex >= baseExamples.length;
  const hasMultiple = allExamples.length > 1;

  const handleGenerateMoreAi = async () => {
    if (loadingAi) return;
    setLoadingAi(true);
    setAiError(null);
    try {
      const existingValues = allExamples.map((ex) => ex.value).slice(-40);
      const res = await fetch('/api/ai/field-examples', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fieldLabel: fieldLabel || '',
          context: context || '',
          existingExamples: existingValues,
          count: 5,
        }),
      });
      const payload = (await res.json()) as {
        examples?: ExampleOption[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(payload.examples) || payload.examples.length === 0) {
        setAiError(
          payload.error || 'Gagal membuat contoh AI baru. Silakan coba lagi.'
        );
        return;
      }

      const existingKeys = new Set(
        allExamples.map((item) => item.value.trim().toLowerCase())
      );
      const fresh = payload.examples
        .filter((item) => item && typeof item.value === 'string')
        .map((item) => ({
          label: item.label?.trim() || undefined,
          value: item.value.trim(),
        }))
        .filter((item) => {
          if (!item.value) return false;
          const k = item.value.toLowerCase();
          if (existingKeys.has(k)) return false;
          existingKeys.add(k);
          return true;
        });

      if (fresh.length === 0) {
        setAiError('Belum ada variasi baru yang berbeda. Coba tekan lagi.');
        return;
      }

      const nextIndex = allExamples.length;
      setAiExamples((prev) => [...prev, ...fresh]);
      setIndex(nextIndex);
    } catch {
      setAiError('Koneksi ke layanan AI terputus. Periksa jaringan lalu coba lagi.');
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div className="mt-1.5 space-y-1">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onApply(current.value)}
          title={`Klik untuk mengisi otomatis: ${current.value}`}
          className={`group flex min-w-0 flex-1 items-center gap-1.5 rounded-md border px-2.5 py-1 text-left text-[11px] leading-snug transition-colors ${
            isAiGenerated
              ? 'border-[#B7E4C7] bg-[#EFFAF3] text-[#14532D] hover:border-[#14532D]/50 hover:bg-[#DCFCE7]'
              : 'border-[#DCE8E0] bg-[#F7FAF8] text-[#52635A] hover:border-[#14532D]/40 hover:bg-[#ECFDF5] hover:text-[#14532D]'
          }`}
        >
          {isAiGenerated ? (
            <Sparkles className="h-3 w-3 shrink-0 text-[#15803D]" />
          ) : (
            <MousePointerClick className="h-3 w-3 shrink-0 text-[#14532D]" />
          )}
          <span className="shrink-0 font-semibold text-[#14532D]">
            {current.label
              ? `${isAiGenerated ? 'Contoh AI' : 'Contoh'} (${current.label}):`
              : isAiGenerated
                ? 'Contoh AI:'
                : 'Contoh:'}
          </span>
          <span className="min-w-0 flex-1 truncate text-[#334155] group-hover:text-[#14532D]">
            {current.value}
          </span>
        </button>

        {hasMultiple && (
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev + 1) % allExamples.length)}
            title={`Lihat contoh lain (${safeIndex + 1}/${allExamples.length})`}
            aria-label="Ganti contoh pengisian"
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#DCE8E0] bg-white px-2 py-1 text-[11px] font-medium text-[#52635A] transition-colors hover:border-[#14532D]/40 hover:bg-[#F6F8F7] hover:text-[#14532D] tabular-nums"
          >
            <RefreshCw className="h-3 w-3" />
            <span>
              {safeIndex + 1}/{allExamples.length}
            </span>
          </button>
        )}

        {allowAiMore && (
          <button
            type="button"
            onClick={() => void handleGenerateMoreAi()}
            disabled={loadingAi}
            title="Buat 5 contoh AI baru lagi tanpa batas"
            aria-label="Buat contoh AI baru tanpa batas"
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#14532D]/25 bg-[#F2FBF5] px-2 py-1 text-[11px] font-semibold text-[#14532D] transition-colors hover:border-[#14532D]/50 hover:bg-[#DCFCE7] disabled:cursor-wait disabled:opacity-65 whitespace-nowrap"
          >
            {loadingAi ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Sparkles className="h-3 w-3" />
            )}
            <span>{loadingAi ? 'AI...' : '+ AI'}</span>
          </button>
        )}
      </div>

      {aiError && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] text-[#B91C1C]">
          <span className="min-w-0 flex-1">{aiError}</span>
          <button
            type="button"
            onClick={() => setAiError(null)}
            aria-label="Tutup pesan kesalahan"
            className="shrink-0 rounded p-0.5 hover:bg-red-100"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
};

interface FormFillExampleBarProps {
  onFillAll: () => void;
  label?: string;
}

export const FormFillExampleBar: React.FC<FormFillExampleBarProps> = ({
  onFillAll,
  label = 'Isi Semua Contoh',
}) => (
  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DCE8E0] bg-[#F4FAF6] px-3.5 py-2.5 text-xs text-[#334155]">
    <div className="flex items-center gap-2 min-w-0">
      <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#14532D]" />
      <span className="leading-snug">
        Klik kotak <strong className="text-[#14532D]">Contoh</strong> untuk
        mengisi otomatis, tekan <strong className="text-[#14532D]">+ AI</strong>{' '}
        untuk membuat contoh baru tanpa batas, atau isi seluruh formulir
        sekaligus.
      </span>
    </div>
    <button
      type="button"
      onClick={onFillAll}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#14532D]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#14532D] transition-colors hover:bg-[#ECFDF5] whitespace-nowrap"
    >
      <MousePointerClick className="h-3.5 w-3.5" />
      <span>{label}</span>
    </button>
  </div>
);
