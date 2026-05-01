// frontend/src/components/common/Modal.jsx
// Wrapper modal avec overlay, fermeture ESC/clic extérieur, slot footer

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

/**
 * Modal
 *
 * @param {boolean}   open          Contrôle l'affichage
 * @param {Function}  onClose       Callback fermeture
 * @param {string}    titre         Titre dans l'en-tête
 * @param {string}    [sous]        Sous-titre optionnel
 * @param {ReactNode} children      Contenu du body
 * @param {ReactNode} [footer]      Contenu du footer (boutons)
 * @param {string}    [taille]      'sm' | 'md' | 'lg' | 'xl'  (défaut: 'md')
 * @param {boolean}   [closable]    Affiche le bouton × (défaut: true)
 */
const TAILLERS = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
};

const Modal = ({
  open,
  onClose,
  titre,
  sous,
  children,
  footer,
  taille    = 'md',
  closable  = true,
  className = '',
}) => {
  const overlayRef = useRef(null);

  // Fermeture avec la touche Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e) => { if (e.key === 'Escape' && closable) onClose?.(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, closable, onClose]);

  // Bloquer le scroll du body quand la modal est ouverte
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  if (!open) return null;

  const handleOverlayClick = (e) => {
    if (closable && e.target === overlayRef.current) onClose?.();
  };

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(15, 23, 42, 0.45)', backdropFilter: 'blur(2px)' }}
      role="dialog"
      aria-modal="true"
      aria-label={titre}
    >
      <div
        className={`
          relative bg-white rounded-2xl shadow-dropdown
          w-full ${TAILLERS[taille] || TAILLERS.md}
          max-h-[90vh] flex flex-col
          animate-fade-in
          ${className}
        `}
      >
        {/* ── En-tête ────────────────────────────────────────────────── */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100 shrink-0">
          <div>
            <h2 className="text-base font-bold text-slate-800 leading-tight">{titre}</h2>
            {sous && <p className="text-xs text-slate-400 mt-0.5">{sous}</p>}
          </div>
          {closable && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400
                hover:text-slate-600 transition-colors shrink-0 mt-0.5"
              aria-label="Fermer"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* ── Corps scrollable ───────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto px-5 py-5 min-h-0">
          {children}
        </div>

        {/* ── Footer ────────────────────────────────────────────────── */}
        {footer && (
          <div className="flex items-center justify-end gap-3 px-5 py-4
            border-t border-slate-100 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export default Modal;