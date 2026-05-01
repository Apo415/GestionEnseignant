// frontend/src/components/common/index.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Composants utilitaires partagés — exportés individuellement
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Search, X, FileDown, AlertCircle, ChevronLeft, ChevronRight,
  Loader2, AlertTriangle, Info, CheckCircle,
} from 'lucide-react';

// =============================================================================
// 1. LoadingSpinner
// =============================================================================
export const LoadingSpinner = ({
  message   = 'Chargement…',
  taille    = 'md',
  className = '',
  inline    = false,
}) => {
  const sizes = { sm: 'w-5 h-5 border-2', md: 'w-9 h-9 border-[3px]', lg: 'w-14 h-14 border-4' };

  if (inline) {
    return (
      <span
        className={`inline-block rounded-full border-current border-t-transparent animate-spin ${sizes.sm}`}
        aria-label="Chargement"
      />
    );
  }

  return (
    <div className={`flex flex-col items-center justify-center gap-3 py-12 ${className}`}
      role="status" aria-label={message}>
      <div
        className={`rounded-full border-slate-200 animate-spin ${sizes[taille]}`}
        style={{ borderTopColor: '#185FA5' }}
      />
      {message && <p className="text-sm text-slate-400 font-medium">{message}</p>}
    </div>
  );
};

// =============================================================================
// 2. ErrorMessage
// =============================================================================
const ALERT_VARIANTS = {
  error:   { bg: 'bg-red-50 border-red-200 text-red-800',   icon: AlertCircle,   iconColor: 'text-red-500'   },
  warning: { bg: 'bg-amber-50 border-amber-200 text-amber-800', icon: AlertTriangle, iconColor: 'text-amber-500' },
  info:    { bg: 'bg-blue-50 border-blue-200 text-blue-800',  icon: Info,          iconColor: 'text-blue-500'  },
  success: { bg: 'bg-emerald-50 border-emerald-200 text-emerald-800', icon: CheckCircle, iconColor: 'text-emerald-600' },
};

export const ErrorMessage = ({
  message,
  variant   = 'error',
  onRetry,
  onDismiss,
  className = '',
}) => {
  if (!message) return null;
  const v    = ALERT_VARIANTS[variant] || ALERT_VARIANTS.error;
  const Icon = v.icon;

  return (
    <div className={`flex items-start gap-3 p-4 rounded-xl border text-sm ${v.bg} ${className}`}
      role="alert">
      <Icon size={16} className={`${v.iconColor} shrink-0 mt-0.5`} />
      <span className="flex-1 leading-relaxed">{message}</span>
      <div className="flex items-center gap-2 shrink-0">
        {onRetry && (
          <button onClick={onRetry}
            className="text-xs font-semibold underline underline-offset-2 hover:opacity-70 transition-opacity">
            Réessayer
          </button>
        )}
        {onDismiss && (
          <button onClick={onDismiss} className="hover:opacity-70 transition-opacity">
            <X size={13} />
          </button>
        )}
      </div>
    </div>
  );
};

// =============================================================================
// 3. Badge
// =============================================================================
const BADGE_PRESETS = {
  admin:      'bg-red-100 text-red-700',
  rh:         'bg-orange-100 text-orange-700',
  enseignant: 'bg-blue-100 text-blue-700',
  permanent:  'bg-emerald-50 text-emerald-700',
  vacataire:  'bg-amber-50 text-amber-700',
  actif:      'bg-emerald-50 text-emerald-700',
  inactif:    'bg-slate-100 text-slate-500',
  CM:         'bg-violet-100 text-violet-700',
  TD:         'bg-blue-100 text-blue-700',
  TP:         'bg-emerald-100 text-emerald-700',
  success:    'bg-emerald-50 text-emerald-700',
  danger:     'bg-red-50 text-red-700',
  warning:    'bg-amber-50 text-amber-700',
  info:       'bg-blue-50 text-blue-700',
  default:    'bg-slate-100 text-slate-600',
};

export const Badge = ({
  texte,
  preset,
  couleur,
  className = '',
  icone: Icon,
  taille = 'md',
}) => {
  const tailleClass = taille === 'sm' ? 'text-[10px] px-1.5 py-0.5' : 'text-xs px-2 py-0.5';
  const presetClass = preset ? (BADGE_PRESETS[preset] || BADGE_PRESETS.default) : '';
  const styleInline = couleur ? { background: `${couleur}18`, color: couleur } : {};

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md font-semibold
        ${tailleClass} ${presetClass} ${className}`}
      style={styleInline}
    >
      {Icon && <Icon size={10} />}
      {texte}
    </span>
  );
};

// =============================================================================
// 4. SearchInput
// =============================================================================
/**
 * SearchInput avec debounce intégré (300ms par défaut)
 *
 * @param {Function} onChange     Appelé avec la valeur debounced
 * @param {string}   placeholder
 * @param {number}   [delay]      Délai debounce en ms (défaut: 300)
 * @param {string}   [className]
 */
export const SearchInput = ({
  onChange,
  placeholder = 'Rechercher…',
  delay       = 300,
  value: controlledValue,
  className   = '',
  autoFocus   = false,
}) => {
  const [internal, setInternal] = useState(controlledValue || '');
  const timerRef = useRef(null);

  // Sync si valeur contrôlée change extérieurement
  useEffect(() => {
    if (controlledValue !== undefined) setInternal(controlledValue);
  }, [controlledValue]);

  const handleChange = (e) => {
    const val = e.target.value;
    setInternal(val);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => onChange?.(val), delay);
  };

  const handleClear = () => {
    setInternal('');
    if (timerRef.current) clearTimeout(timerRef.current);
    onChange?.('');
  };

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  return (
    <div className={`relative ${className}`}>
      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
      <input
        type="text"
        value={internal}
        onChange={handleChange}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="input pl-9 pr-8"
        aria-label={placeholder}
      />
      {internal && (
        <button
          onClick={handleClear}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded
            text-slate-400 hover:text-slate-600 transition-colors"
          aria-label="Effacer la recherche"
        >
          <X size={13} />
        </button>
      )}
    </div>
  );
};

// =============================================================================
// 5. ExportButtons
// =============================================================================
/**
 * Groupe de boutons d'export
 *
 * @param {number}   enseignantId  ID pour la fiche individuelle (optionnel)
 * @param {number}   [anneeId]     Année pour l'export (optionnel → année active)
 * @param {number}   [deptId]      Département pour filtrer l'export (optionnel)
 * @param {boolean}  [showFiche]   Afficher le bouton fiche individuelle
 * @param {boolean}  [showExcel]   Afficher le bouton état Excel
 * @param {boolean}  [showCompta]  Afficher le bouton état comptabilité PDF
 */
export const ExportButtons = ({
  enseignantId,
  anneeId,
  deptId,
  showFiche  = false,
  showExcel  = true,
  showCompta = true,
  className  = '',
}) => {
  const [loadingFiche,  setLoadingFiche]  = useState(false);
  const [loadingExcel,  setLoadingExcel]  = useState(false);
  const [loadingCompta, setLoadingCompta] = useState(false);

  const exporter = async (type, fn, setLoader) => {
    setLoader(true);
    try { await fn(); }
    catch { /* silencieux */ }
    finally { setLoader(false); }
  };

  // Import dynamique pour éviter les imports circulaires
  const getExports = async () => {
    const { exports_ } = await import('../../services/api');
    return exports_;
  };

  const handleFiche = async () => {
    if (!enseignantId) return;
    const e_ = await getExports();
    exporter('fiche', () => e_.fichePDF(enseignantId, anneeId ? { annee: anneeId } : {}), setLoadingFiche);
  };

  const handleExcel = async () => {
    const e_ = await getExports();
    const params = {};
    if (anneeId) params.annee      = anneeId;
    if (deptId)  params.departement = deptId;
    exporter('excel', () => e_.etatExcel(params), setLoadingExcel);
  };

  const handleCompta = async () => {
    const e_ = await getExports();
    const params = {};
    if (anneeId) params.annee      = anneeId;
    if (deptId)  params.departement = deptId;
    exporter('compta', () => e_.comptabilitePDF(params), setLoadingCompta);
  };

  return (
    <div className={`flex items-center gap-2 flex-wrap ${className}`}>
      {showFiche && (
        <button
          onClick={handleFiche}
          disabled={loadingFiche || !enseignantId}
          className="btn-secondary btn-sm"
          title="Télécharger la fiche PDF individuelle"
        >
          {loadingFiche ? <span className="spinner" /> : <FileDown size={14} />}
          Fiche PDF
        </button>
      )}
      {showExcel && (
        <button
          onClick={handleExcel}
          disabled={loadingExcel}
          className="btn-secondary btn-sm"
          title="Exporter l'état de paiement Excel"
        >
          {loadingExcel ? <span className="spinner" /> : <FileDown size={14} />}
          État Excel
        </button>
      )}
      {showCompta && (
        <button
          onClick={handleCompta}
          disabled={loadingCompta}
          className="btn-secondary btn-sm"
          title="Exporter l'état de paiement PDF comptabilité"
        >
          {loadingCompta ? <span className="spinner" /> : <FileDown size={14} />}
          Comptabilité PDF
        </button>
      )}
    </div>
  );
};

// =============================================================================
// 6. DataTable
// =============================================================================
/**
 * DataTable configurable avec colonnes, pagination, loading state
 *
 * @param {Array<{
 *   key:      string,
 *   label:    string,
 *   align?:   'left'|'center'|'right',
 *   width?:   string,  // Classe Tailwind ex: 'w-32'
 *   render?:  (cellValue, row, rowIndex) => ReactNode,
 *   sortable?:boolean,
 * }>}    colonnes
 *
 * @param {Array<Object>} lignes        Données
 * @param {boolean}       loading       Affiche le spinner
 * @param {string}        [emptyTitle]  Titre si vide
 * @param {string}        [emptyDesc]   Description si vide
 * @param {Function}      [onRowClick]  Callback clic sur une ligne
 * @param {string}        [rowKey]      Clé unique (défaut: 'id')
 *
 * Pagination :
 * @param {number}  [total]       Total de lignes (pagination serveur)
 * @param {number}  [page]        Page courante
 * @param {number}  [pageSize]    Lignes par page
 * @param {Function}[onPageChange]Callback changement de page
 *
 * @param {string}  [className]
 */
export const DataTable = ({
  colonnes      = [],
  lignes        = [],
  loading       = false,
  emptyTitle    = 'Aucune donnée',
  emptyDesc     = '',
  onRowClick,
  rowKey        = 'id',
  total,
  page          = 1,
  pageSize      = 20,
  onPageChange,
  className     = '',
}) => {
  const totalPages = total ? Math.ceil(total / pageSize) : 1;
  const hasPages   = total !== undefined && totalPages > 1;

  // Pagination locale si pas de total serveur fourni
  const [localPage, setLocalPage] = useState(1);
  const currentPage = total !== undefined ? page : localPage;
  const paginatedRows = total !== undefined
    ? lignes
    : lignes.slice((localPage - 1) * pageSize, localPage * pageSize);
  const localTotalPages = Math.ceil(lignes.length / pageSize);
  const hasLocalPages   = total === undefined && localTotalPages > 1;

  const handlePageChange = (newPage) => {
    if (total !== undefined) { onPageChange?.(newPage); }
    else { setLocalPage(newPage); }
  };

  const renderPagination = (currPg, totPgs, tot) => (
    <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
      <p className="text-xs text-slate-500">
        {total !== undefined
          ? `${(currPg - 1) * pageSize + 1}–${Math.min(currPg * pageSize, tot || lignes.length)} sur ${tot || lignes.length}`
          : `Page ${currPg} sur ${totPgs}`
        }
      </p>
      <div className="flex items-center gap-1">
        <button
          onClick={() => handlePageChange(currPg - 1)}
          disabled={currPg === 1}
          className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-40 transition-colors"
          aria-label="Page précédente"
        >
          <ChevronLeft size={15} />
        </button>

        {/* Pages numérotées — max 7 affichées */}
        {Array.from({ length: totPgs }, (_, i) => i + 1)
          .filter(p => p === 1 || p === totPgs || Math.abs(p - currPg) <= 2)
          .reduce((acc, p, idx, arr) => {
            if (idx > 0 && p - arr[idx - 1] > 1) acc.push('…');
            acc.push(p);
            return acc;
          }, [])
          .map((p, i) =>
            p === '…'
              ? <span key={`sep-${i}`} className="px-1.5 text-slate-400 text-xs">…</span>
              : (
                <button key={p} onClick={() => handlePageChange(p)}
                  className={`w-8 h-8 rounded-lg text-xs font-semibold transition-colors
                    ${currPg === p ? 'text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                  style={currPg === p ? { background: '#185FA5' } : {}}>
                  {p}
                </button>
              )
          )
        }

        <button
          onClick={() => handlePageChange(currPg + 1)}
          disabled={currPg === totPgs}
          className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-40 transition-colors"
          aria-label="Page suivante"
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );

  return (
    <div className={`overflow-hidden rounded-xl border border-slate-100 ${className}`}>
      {loading ? (
        <LoadingSpinner className="py-12" />
      ) : paginatedRows.length === 0 ? (
        <div className="flex flex-col items-center py-14 gap-2">
          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center">
            <Search size={20} className="text-slate-400" />
          </div>
          <p className="text-sm font-semibold text-slate-500">{emptyTitle}</p>
          {emptyDesc && <p className="text-xs text-slate-400 text-center max-w-xs">{emptyDesc}</p>}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  {colonnes.map(col => (
                    <th
                      key={col.key}
                      className={col.width || ''}
                      style={{ textAlign: col.align || 'left' }}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paginatedRows.map((row, rowIdx) => (
                  <tr
                    key={row[rowKey] ?? rowIdx}
                    onClick={() => onRowClick?.(row)}
                    className={onRowClick ? 'cursor-pointer' : ''}
                  >
                    {colonnes.map(col => (
                      <td
                        key={col.key}
                        style={{ textAlign: col.align || 'left' }}
                      >
                        {col.render
                          ? col.render(row[col.key], row, rowIdx)
                          : (row[col.key] ?? '—')
                        }
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination serveur */}
          {hasPages && renderPagination(page, totalPages, total)}

          {/* Pagination locale */}
          {hasLocalPages && renderPagination(localPage, localTotalPages, lignes.length)}
        </>
      )}
    </div>
  );
};

// Re-exports nommés pour faciliter l'import
export { default as Modal }         from './Modal';
export { default as ConfirmDialog } from './ConfirmDialog';