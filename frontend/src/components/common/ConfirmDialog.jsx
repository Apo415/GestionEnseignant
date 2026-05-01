// frontend/src/components/common/ConfirmDialog.jsx

import { useEffect } from 'react';
import { AlertTriangle, Trash2, AlertCircle, CheckCircle } from 'lucide-react';

/**
 * ConfirmDialog
 *
 * @param {boolean}   open         Contrôle l'affichage
 * @param {Function}  onConfirm    Callback confirmation
 * @param {Function}  onCancel     Callback annulation
 * @param {string}    titre        Titre du dialog
 * @param {string}    message      Corps du message
 * @param {string}    [variant]    'danger' | 'warning' | 'info'  (défaut: 'danger')
 * @param {string}    [labelOk]    Texte bouton confirmation (défaut: 'Confirmer')
 * @param {string}    [labelCancel]Texte bouton annulation  (défaut: 'Annuler')
 * @param {boolean}   [loading]    Spinner sur le bouton confirmation
 */
const VARIANTS = {
  danger: {
    icon:       Trash2,
    iconBg:     'bg-red-50',
    iconColor:  'text-red-500',
    btnClass:   'bg-red-500 hover:bg-red-600 focus:ring-red-300',
  },
  warning: {
    icon:       AlertTriangle,
    iconBg:     'bg-amber-50',
    iconColor:  'text-amber-500',
    btnClass:   'bg-amber-500 hover:bg-amber-600 focus:ring-amber-300',
  },
  info: {
    icon:       AlertCircle,
    iconBg:     'bg-blue-50',
    iconColor:  'text-blue-500',
    btnClass:   '',  // utilisera btn-primary
  },
  success: {
    icon:       CheckCircle,
    iconBg:     'bg-emerald-50',
    iconColor:  'text-emerald-500',
    btnClass:   'bg-emerald-500 hover:bg-emerald-600 focus:ring-emerald-300',
  },
};

const ConfirmDialog = ({
  open,
  onConfirm,
  onCancel,
  titre       = 'Confirmer l\'action',
  message,
  variant     = 'danger',
  labelOk     = 'Confirmer',
  labelCancel = 'Annuler',
  loading     = false,
}) => {
  const v = VARIANTS[variant] || VARIANTS.danger;
  const Icon = v.icon;

  // Fermeture Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e) => { if (e.key === 'Escape') onCancel?.(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(15, 23, 42, 0.45)', backdropFilter: 'blur(2px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onCancel?.(); }}
    >
      <div className="relative bg-white rounded-2xl shadow-dropdown w-full max-w-sm p-6 animate-fade-in">
        {/* Icône */}
        <div className={`w-12 h-12 rounded-full ${v.iconBg} flex items-center justify-center mx-auto mb-4`}>
          <Icon size={22} className={v.iconColor} />
        </div>

        {/* Texte */}
        <h3 className="text-base font-bold text-slate-800 text-center">{titre}</h3>
        {message && (
          <p className="text-sm text-slate-500 text-center mt-2 leading-relaxed">{message}</p>
        )}

        {/* Boutons */}
        <div className="flex gap-3 mt-6">
          <button
            onClick={onCancel}
            disabled={loading}
            className="btn-secondary flex-1 justify-center"
          >
            {labelCancel}
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`btn flex-1 justify-center text-white focus:ring-2 focus:ring-offset-1
              ${v.btnClass || 'btn-primary'}`}
          >
            {loading
              ? <><span className="spinner w-3.5 h-3.5" /><span>Traitement…</span></>
              : labelOk
            }
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialog;