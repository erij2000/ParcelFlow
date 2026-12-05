import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle, HelpCircle } from 'lucide-react';

const ConfirmContext = createContext(null);

/**
 * confirm({ title, message, confirmLabel, tone }) → Promise<boolean>
 * Used before every destructive or irreversible action.
 */
export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const resolver = useRef(null);
  const confirmBtn = useRef(null);

  const confirm = useCallback((options) => {
    setState({ confirmLabel: 'Confirm', cancelLabel: 'Cancel', tone: 'primary', ...options });
    return new Promise((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const close = useCallback((answer) => {
    resolver.current?.(answer);
    resolver.current = null;
    setState(null);
  }, []);

  useEffect(() => {
    if (!state) return undefined;
    confirmBtn.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') close(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state, close]);

  const danger = state?.tone === 'danger';
  const Icon = danger ? AlertTriangle : HelpCircle;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state && (
        <div className="modal-backdrop" onMouseDown={() => close(false)}>
          <div
            className="modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-message"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className={`modal__icon ${danger ? 'modal__icon--danger' : ''}`}>
              <Icon size={22} aria-hidden="true" />
            </div>
            <h2 id="confirm-title" className="modal__title">{state.title}</h2>
            <div id="confirm-message" className="modal__message">{state.message}</div>
            <div className="modal__actions">
              <button className="btn btn--ghost" onClick={() => close(false)}>{state.cancelLabel}</button>
              <button
                ref={confirmBtn}
                className={`btn ${danger ? 'btn--danger' : 'btn--primary'}`}
                onClick={() => close(true)}
              >
                {state.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used inside <ConfirmProvider>');
  return ctx;
}
