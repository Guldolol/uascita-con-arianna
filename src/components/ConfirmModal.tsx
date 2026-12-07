import React, { useEffect } from 'react';
import { AlertTriangle, CalendarPlus, X } from 'lucide-react';

export interface ConfirmItemPreview {
  title: string;
  subtitle?: string;
}

interface ConfirmModalProps {
  open: boolean;
  variant?: 'primary' | 'danger';
  title: string;
  description: string;
  items?: ConfirmItemPreview[];
  confirmLabel: string;
  cancelLabel?: string;
  isProcessing?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  variant = 'primary',
  title,
  description,
  items = [],
  confirmLabel,
  cancelLabel = 'Annulla',
  isProcessing = false,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isProcessing) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, isProcessing, onCancel]);

  if (!open) return null;

  const isDanger = variant === 'danger';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2b1e21]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#eadbd9] bg-[#fffdfc] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isDanger ? 'bg-[#fdf2f4] text-[#b4233c]' : 'bg-[#fceef1] text-[#9f2b48]'
              }`}
              aria-hidden="true"
            >
              {isDanger ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <CalendarPlus className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2
                id="confirm-modal-title"
                className="font-display text-lg font-semibold text-[#2b1e21]"
              >
                {title}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[#5e4b4f]">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            aria-label="Chiudi finestra di conferma"
            className="rounded-lg p-1.5 text-[#856d72] hover:bg-[#f9f1f0] hover:text-[#2b1e21] transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {items.length > 0 && (
          <div className="mt-4 max-h-56 overflow-y-auto rounded-xl border border-[#eadbd9] bg-[#f9f1f0]/75 divide-y divide-[#efe2e0]">
            {items.map((item, index) => (
              <div key={`${item.title}-${index}`} className="px-3.5 py-2.5">
                <p className="text-sm font-medium text-[#2b1e21]">{item.title}</p>
                {item.subtitle && (
                  <p className="mt-0.5 font-mono text-xs text-[#6e575b] tabular-nums">
                    {item.subtitle}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            className="rounded-xl border border-[#dfccca] bg-[#fffdfc] px-4 py-2 text-sm font-medium text-[#2b1e21] hover:bg-[#fcf4f5] transition-colors cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isProcessing}
            className={`rounded-xl px-4 py-2 text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-60 ${
              isDanger
                ? 'bg-[#b4233c] hover:bg-[#931c30]'
                : 'bg-[#9f2b48] hover:bg-[#832039]'
            }`}
          >
            {isProcessing ? 'Attendere…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
