// frontend/src/components/UI/index.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Composants réutilisables partagés dans toute l'application
// ─────────────────────────────────────────────────────────────────────────────

import { AlertCircle, Inbox, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import DatePickerInput from './DatePickerInput';

// =============================================================================
// LOADING SPINNER
// =============================================================================
export const LoadingSpinner = ({ message = 'Chargement…', className = '' }) => (
  <div className={`flex flex-col items-center justify-center gap-3 py-12 ${className}`}>
    <div
      className="w-9 h-9 rounded-full border-[3px] border-slate-200 animate-spin"
      style={{ borderTopColor: '#185FA5' }}
    />
    {message && <p className="text-sm text-slate-400 font-medium">{message}</p>}
  </div>
);

// =============================================================================
// ERROR STATE
// =============================================================================
export const ErrorState = ({ message = 'Une erreur est survenue.', onRetry }) => (
  <div className="flex flex-col items-center justify-center gap-3 py-12">
    <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
      <AlertCircle size={20} className="text-red-500" />
    </div>
    <p className="text-sm text-slate-600 font-medium">{message}</p>
    {onRetry && (
      <button onClick={onRetry} className="btn-secondary btn-sm">
        Réessayer
      </button>
    )}
  </div>
);

// =============================================================================
// EMPTY STATE
// =============================================================================
export const EmptyState = ({ title = 'Aucune donnée', description, icon: Icon = Inbox }) => (
  <div className="flex flex-col items-center justify-center gap-2 py-12">
    <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center">
      <Icon size={22} className="text-slate-400" />
    </div>
    <p className="text-sm font-semibold text-slate-500">{title}</p>
    {description && <p className="text-xs text-slate-400 text-center max-w-xs">{description}</p>}
  </div>
);

// =============================================================================
// METRIC CARD
// =============================================================================

/**
 * @param {string}  titre       Libellé de la métrique
 * @param {string}  valeur      Valeur principale (string ou number)
 * @param {string}  [sous]      Sous-texte optionnel
 * @param {React.ComponentType} [icon]  Icône Lucide
 * @param {string}  [couleur]   'blue' | 'green' | 'amber' | 'red' | 'slate'
 * @param {number}  [tendance]  Variation en % (positif = hausse, négatif = baisse)
 * @param {string}  [className]
 */
export const MetricCard = ({
  titre,
  valeur,
  sous,
  icon: Icon,
  couleur = 'blue',
  tendance,
  className = '',
}) => {
  const palettes = {
    blue:  { bg: 'bg-blue-50',    text: 'text-blue-600',    icon: 'text-blue-500'   },
    green: { bg: 'bg-emerald-50', text: 'text-emerald-600', icon: 'text-emerald-500'},
    amber: { bg: 'bg-amber-50',   text: 'text-amber-600',   icon: 'text-amber-500'  },
    red:   { bg: 'bg-red-50',     text: 'text-red-600',     icon: 'text-red-500'    },
    slate: { bg: 'bg-slate-100',  text: 'text-slate-600',   icon: 'text-slate-500'  },
  };
  const pal = palettes[couleur] || palettes.blue;

  const TendanceIcon = tendance > 0 ? TrendingUp : tendance < 0 ? TrendingDown : Minus;
  const tendanceCouleur = tendance > 0 ? 'text-emerald-600' : tendance < 0 ? 'text-red-500' : 'text-slate-400';

  return (
    <div className={`card p-5 flex items-start gap-4 animate-fade-in ${className}`}>
      {Icon && (
        <div className={`w-10 h-10 rounded-xl ${pal.bg} flex items-center justify-center shrink-0`}>
          <Icon size={19} className={pal.icon} />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide truncate">
          {titre}
        </p>
        <p className="text-2xl font-bold text-slate-800 mt-0.5 leading-none">
          {valeur}
        </p>
        <div className="flex items-center gap-2 mt-1">
          {sous && <p className="text-xs text-slate-400 truncate">{sous}</p>}
          {tendance !== undefined && (
            <span className={`flex items-center gap-0.5 text-[11px] font-semibold ${tendanceCouleur}`}>
              <TendanceIcon size={11} />
              {Math.abs(tendance)}%
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

// =============================================================================
// DATA TABLE
// =============================================================================

/**
 * @param {Array<{key, label, align?, render?}>} colonnes
 * @param {Array<Object>} lignes
 * @param {boolean} [loading]
 * @param {string}  [emptyMessage]
 * @param {function} [onRowClick]
 */
export const DataTable = ({
  colonnes,
  lignes = [],
  loading = false,
  emptyMessage = 'Aucune donnée à afficher.',
  onRowClick,
  className = '',
}) => {
  if (loading) return <LoadingSpinner />;

  if (lignes.length === 0) {
    return <EmptyState description={emptyMessage} />;
  }

  return (
    <div className={`table-wrapper ${className}`}>
      <table className="table">
        <thead>
          <tr>
            {colonnes.map(col => (
              <th key={col.key} style={{ textAlign: col.align || 'left' }}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lignes.map((ligne, idx) => (
            <tr
              key={ligne.id || idx}
              onClick={() => onRowClick?.(ligne)}
              className={onRowClick ? 'cursor-pointer' : ''}
            >
              {colonnes.map(col => (
                <td key={col.key} style={{ textAlign: col.align || 'left' }}>
                  {col.render ? col.render(ligne[col.key], ligne) : (ligne[col.key] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// =============================================================================
// PROGRESS BAR
// =============================================================================
export const ProgressBar = ({ valeur, max, couleur = '#185FA5', showLabel = true, hauteur = 8 }) => {
  const pct = max > 0 ? Math.min((valeur / max) * 100, 100) : 0;
  const depassement = valeur > max && max > 0;

  return (
    <div className="space-y-1">
      {showLabel && (
        <div className="flex justify-between text-xs text-slate-500">
          <span>{valeur}h réalisées</span>
          <span>{max}h contrat ({pct.toFixed(0)}%)</span>
        </div>
      )}
      <div
        className="w-full rounded-full bg-slate-100 overflow-hidden"
        style={{ height: hauteur }}
      >
        <div
          className="h-full rounded-full transition-all duration-700 ease-out"
          style={{
            width: `${pct}%`,
            background: depassement ? '#e74c3c' : couleur,
          }}
        />
      </div>
      {depassement && (
        <p className="text-[10px] text-red-500 font-medium">
          +{(valeur - max).toFixed(1)}h au-delà du contrat
        </p>
      )}
    </div>
  );
};

// =============================================================================
// SECTION HEADER
// =============================================================================
export const SectionHeader = ({ titre, sous, action }) => (
  <div className="flex items-start justify-between gap-4 mb-4">
    <div>
      <h2 className="section-title">{titre}</h2>
      {sous && <p className="section-sub">{sous}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

// =============================================================================
// DATE PICKER INPUT
// =============================================================================
export { DatePickerInput };