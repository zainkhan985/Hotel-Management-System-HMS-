'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

const DialogContext = createContext(null);

const TONE_STYLES = {
  success: {
    icon: CheckCircle2,
    iconClass: 'text-[#3F5E4D]',
    accentClass: 'border-l-[3px] border-l-[#3F5E4D]',
    defaultTitle: 'Success',
  },
  error: {
    icon: AlertCircle,
    iconClass: 'text-[#8C3B2B]',
    accentClass: 'border-l-[3px] border-l-[#8C3B2B]',
    defaultTitle: 'Notice',
  },
  warning: {
    icon: AlertTriangle,
    iconClass: 'text-[#9A6B2F]',
    accentClass: 'border-l-[3px] border-l-[#9A6B2F]',
    defaultTitle: 'Attention',
  },
  info: {
    icon: Info,
    iconClass: 'text-[#14213D]',
    accentClass: 'border-l-[3px] border-l-[#14213D]',
    defaultTitle: 'Information',
  },
};

export function DialogProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [modalQueue, setModalQueue] = useState([]);
  const [promptValue, setPromptValue] = useState('');
  const promptInputRef = useRef(null);
  const toastIdRef = useRef(0);

  const activeModal = modalQueue[0] || null;

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (input, maybeTone) => {
      const opts =
        typeof input === 'string'
          ? { message: input, tone: maybeTone || 'info' }
          : input || {};
      const id = ++toastIdRef.current;
      const tone = opts.tone || 'info';
      const duration = typeof opts.duration === 'number' ? opts.duration : 4500;

      setToasts((prev) => [
        ...prev.slice(-4),
        {
          id,
          title: opts.title || '',
          message: opts.message || '',
          tone,
        },
      ]);

      if (duration > 0) {
        setTimeout(() => {
          dismissToast(id);
        }, duration);
      }
    },
    [dismissToast]
  );

  const enqueueModal = useCallback((config) => {
    return new Promise((resolve) => {
      setModalQueue((prev) => [...prev, { ...config, resolve }]);
    });
  }, []);

  const showAlert = useCallback(
    (input, maybeTitle) => {
      const opts =
        typeof input === 'string'
          ? { message: input, title: maybeTitle || 'Notice' }
          : input || {};
      return enqueueModal({
        type: 'alert',
        title: opts.title || 'Notice',
        message: opts.message || '',
        tone: opts.tone || 'info',
        confirmLabel: opts.confirmLabel || 'OK',
      });
    },
    [enqueueModal]
  );

  const showConfirm = useCallback(
    (input, maybeTitle) => {
      const opts =
        typeof input === 'string'
          ? { message: input, title: maybeTitle || 'Confirm Action' }
          : input || {};
      return enqueueModal({
        type: 'confirm',
        title: opts.title || 'Confirm Action',
        message: opts.message || '',
        tone: opts.tone || (opts.danger ? 'warning' : 'info'),
        confirmLabel: opts.confirmLabel || 'Confirm',
        cancelLabel: opts.cancelLabel || 'Cancel',
        danger: Boolean(opts.danger),
      });
    },
    [enqueueModal]
  );

  const showPrompt = useCallback(
    (input, maybeDefaultValue = '') => {
      const opts =
        typeof input === 'string'
          ? { message: input, defaultValue: maybeDefaultValue }
          : input || {};
      return enqueueModal({
        type: 'prompt',
        title: opts.title || 'Enter Details',
        message: opts.message || '',
        defaultValue: opts.defaultValue ?? '',
        placeholder: opts.placeholder || '',
        confirmLabel: opts.confirmLabel || 'Submit',
        cancelLabel: opts.cancelLabel || 'Cancel',
        tone: opts.tone || 'info',
      });
    },
    [enqueueModal]
  );

  useEffect(() => {
    if (activeModal?.type === 'prompt') {
      setPromptValue(activeModal.defaultValue ?? '');
      const timer = setTimeout(() => {
        promptInputRef.current?.focus();
      }, 30);
      return () => clearTimeout(timer);
    }
  }, [activeModal]);

  const closeActiveModal = useCallback((result) => {
    setModalQueue((prev) => {
      const [current, ...rest] = prev;
      if (current?.resolve) {
        current.resolve(result);
      }
      return rest;
    });
  }, []);

  useEffect(() => {
    if (!activeModal) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (activeModal.type === 'alert') closeActiveModal(undefined);
        else if (activeModal.type === 'confirm') closeActiveModal(false);
        else if (activeModal.type === 'prompt') closeActiveModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, closeActiveModal]);

  const activeTone = activeModal ? TONE_STYLES[activeModal.tone] || TONE_STYLES.info : TONE_STYLES.info;
  const ActiveIcon = activeTone.icon;

  return (
    <DialogContext.Provider value={{ showToast, showAlert, showConfirm, showPrompt }}>
      {children}

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[70] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        >
          {toasts.map((t) => {
            const style = TONE_STYLES[t.tone] || TONE_STYLES.info;
            const Icon = style.icon;
            return (
              <div
                key={t.id}
                role="status"
                className={`pointer-events-auto card p-3.5 sm:p-4 bg-[#F7F4EE] border border-[#D6CEC0] shadow-[0_8px_24px_rgba(20,33,61,0.12)] flex items-start gap-3 animate-fadeIn ${style.accentClass}`}
              >
                <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${style.iconClass}`} />
                <div className="flex-1 min-w-0">
                  {t.title && (
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#14213D] mb-0.5">
                      {t.title}
                    </p>
                  )}
                  <p className="text-sm text-[#202322] leading-snug break-words whitespace-pre-line">
                    {t.message}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  aria-label="Dismiss notification"
                  className="p-1 rounded-[4px] text-[#5C574F] hover:text-[#14213D] hover:bg-[#EFEAE0] transition-colors shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Dialog (Alert / Confirm / Prompt) */}
      {activeModal && (
        <div
          className="fixed inset-0 !m-0 z-[60] flex items-center justify-center p-4 bg-[#14213D]/45 backdrop-blur-[3px] animate-fadeIn"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              if (activeModal.type === 'alert') closeActiveModal(undefined);
              else if (activeModal.type === 'confirm') closeActiveModal(false);
              else if (activeModal.type === 'prompt') closeActiveModal(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="card w-full max-w-md p-6 sm:p-7 text-[#202322] bg-[#F7F4EE] border border-[#D6CEC0] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 pb-3.5 mb-4 border-b border-[#D6CEC0]">
              <div className="flex items-center gap-2.5">
                <ActiveIcon className={`w-5 h-5 shrink-0 ${activeTone.iconClass}`} />
                <h3 className="font-editorial text-lg text-[#14213D] leading-snug">
                  {activeModal.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (activeModal.type === 'alert') closeActiveModal(undefined);
                  else if (activeModal.type === 'confirm') closeActiveModal(false);
                  else if (activeModal.type === 'prompt') closeActiveModal(null);
                }}
                aria-label="Close dialog"
                className="p-1.5 rounded-[4px] text-[#5C574F] hover:text-[#14213D] hover:bg-[#EFEAE0] transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeModal.message && (
              <p className="text-sm text-[#202322] leading-relaxed whitespace-pre-line">
                {activeModal.message}
              </p>
            )}

            {activeModal.type === 'prompt' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  closeActiveModal(promptValue);
                }}
                className="mt-4"
              >
                <input
                  ref={promptInputRef}
                  type="text"
                  value={promptValue}
                  onChange={(e) => setPromptValue(e.target.value)}
                  placeholder={activeModal.placeholder}
                  className="input-coastal w-full px-3 py-2 text-sm"
                />
                <div className="flex items-center justify-end gap-2.5 mt-6">
                  <button
                    type="button"
                    onClick={() => closeActiveModal(null)}
                    className="btn-secondary px-4 py-2 text-sm font-medium"
                  >
                    {activeModal.cancelLabel}
                  </button>
                  <button type="submit" className="btn-primary px-4 py-2 text-sm font-medium">
                    {activeModal.confirmLabel}
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex items-center justify-end gap-2.5 mt-6">
                {activeModal.type === 'confirm' && (
                  <button
                    type="button"
                    onClick={() => closeActiveModal(false)}
                    className="btn-secondary px-4 py-2 text-sm font-medium"
                  >
                    {activeModal.cancelLabel}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    closeActiveModal(activeModal.type === 'confirm' ? true : undefined)
                  }
                  className={
                    activeModal.type === 'confirm' && activeModal.danger
                      ? 'px-4 py-2 text-sm font-medium rounded-[4px] bg-[#8C3B2B] hover:bg-[#742D20] text-[#F7F4EE] transition-colors'
                      : 'btn-primary px-4 py-2 text-sm font-medium'
                  }
                >
                  {activeModal.confirmLabel}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
}

export function useDialog() {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error('useDialog must be used within a DialogProvider');
  }
  return ctx;
}
