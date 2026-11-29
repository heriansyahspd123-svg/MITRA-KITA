import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  onClose: () => void;
  preventAccidentalClose?: boolean;
  allowFullscreen?: boolean;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  title,
  subtitle,
  maxWidthClass = 'max-w-2xl',
  onClose,
  preventAccidentalClose = false,
  allowFullscreen = true,
  children,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [closeGuardHint, setCloseGuardHint] = useState(false);
  const mouseDownOnBackdropRef = useRef(false);
  const hintTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      setIsFullscreen(false);
      setCloseGuardHint(false);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isFullscreen) {
        setIsFullscreen(false);
        return;
      }
      if (!preventAccidentalClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose, isFullscreen, preventAccidentalClose]);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) {
        window.clearTimeout(hintTimerRef.current);
      }
    };
  }, []);

  if (!open) return null;

  const triggerCloseGuardHint = () => {
    setCloseGuardHint(true);
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
    }
    hintTimerRef.current = window.setTimeout(() => {
      setCloseGuardHint(false);
    }, 2600);
  };

  const handleBackdropMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    mouseDownOnBackdropRef.current = e.target === e.currentTarget;
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const clickedBackdropDirectly =
      e.target === e.currentTarget && mouseDownOnBackdropRef.current;
    mouseDownOnBackdropRef.current = false;

    if (!clickedBackdropDirectly) return;
    if (preventAccidentalClose) {
      triggerCloseGuardHint();
      return;
    }
    onClose();
  };

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-40 flex items-stretch justify-center bg-black/40 p-0'
          : 'fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:items-center sm:p-6'
      }
      role="dialog"
      aria-modal="true"
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
    >
      <div
        className={
          isFullscreen
            ? 'flex h-[100dvh] max-h-[100dvh] w-full max-w-none flex-col overflow-hidden rounded-none border-0 bg-white shadow-none'
            : `my-auto flex max-h-[90vh] w-full flex-col overflow-hidden rounded-xl border border-[#DCE5DF] bg-white shadow-xl transition-[max-width] duration-150 ${maxWidthClass}`
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E7ECE9] bg-white px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-[#14221B]">{title}</h2>
            {subtitle && (
              <p className="mt-0.5 text-sm text-[#52635A]">{subtitle}</p>
            )}
            {closeGuardHint && (
              <p className="mt-1 text-xs font-medium text-[#14532D]">
                Formulir dilindungi agar tidak tertutup tak sengaja. Klik tombol{' '}
                <strong>×</strong> atau <strong>Batal</strong> untuk menutup.
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {allowFullscreen && (
              <button
                type="button"
                onClick={() => setIsFullscreen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4DDD7] bg-[#F8FBF9] px-2.5 py-1.5 text-xs font-medium text-[#334155] transition-colors hover:border-[#14532D]/40 hover:bg-[#EDF6F0] hover:text-[#14532D]"
                title={
                  isFullscreen
                    ? 'Kembalikan ukuran normal'
                    : 'Perbesar ke layar penuh'
                }
                aria-label={
                  isFullscreen
                    ? 'Kembalikan ukuran normal'
                    : 'Perbesar ke layar penuh'
                }
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Ukuran Normal</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Layar Penuh</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#52635A] hover:bg-[#F1F5F2] hover:text-[#14221B]"
              title="Tutup jendela"
              aria-label="Tutup jendela"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div
          className={
            isFullscreen
              ? 'flex-1 overflow-y-auto px-5 py-5 sm:px-10 sm:py-6'
              : 'overflow-y-auto px-5 py-5 sm:px-6'
          }
        >
          {isFullscreen ? (
            <div className="mx-auto w-full max-w-5xl">{children}</div>
          ) : (
            children
          )}
        </div>
      </div>
    </div>
  );
};
