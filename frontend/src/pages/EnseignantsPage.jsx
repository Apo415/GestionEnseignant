// frontend/src/pages/EnseignantsPage.jsx

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus, Search, Eye, Pencil, Trash2,
  ChevronLeft, ChevronRight, GraduationCap, X,
} from 'lucide-react';
import { useNavigate }   from 'react-router-dom';
import {
  enseignants as enseignantsApi,
  departements as deptApi,
  getErrorMessage,
} from '../services/api';
import { useAuth }       from '../context/AuthContext';
import { LoadingSpinner, ErrorState, SectionHeader } from '../components/UI';
import EnseignantModal   from '../components/Enseignants/EnseignantModal';
import { matchesCreationDateRange } from '../utils/dateCreationFilter';

// ─── Badges ──────────────────────────────────────────────────────────────────
const GRADE_STYLES = {
  'Professeur':            'bg-purple-100 text-purple-700',
  'Maître de Conférences': 'bg-blue-100 text-blue-700',
  'Maître-Assistant':      'bg-cyan-100 text-cyan-700',
  'Attaché de Recherche':  'bg-indigo-100 text-indigo-700',
  'Assistant':             'bg-slate-100 text-slate-600',
};
const GradeBadge  = ({ grade }) => (
  <span className={`badge text-[11px] font-semibold ${GRADE_STYLES[grade] || 'bg-slate-100 text-slate-600'}`}>
    {grade}
  </span>
);
const StatutBadge = ({ statut }) => (
  <span className={`badge font-semibold ${
    statut === 'permanent'
      ? 'bg-emerald-50 text-emerald-700'
      : 'bg-amber-50 text-amber-700'
  }`}>
    {statut === 'permanent' ? 'Permanent' : 'Vacataire'}
  </span>
);

// ─── Confirm suppression ─────────────────────────────────────────────────────
const ConfirmDialog = ({ enseignant, onConfirm, onCancel, loading }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
    <div className="absolute inset-0 bg-black/40" onClick={onCancel} />
    <div className="relative bg-white rounded-2xl shadow-dropdown p-6 w-full max-w-sm animate-fade-in">
      <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4">
        <Trash2 size={22} className="text-red-500" />
      </div>
      <h3 className="text-base font-bold text-slate-800 text-center">Confirmer la suppression</h3>
      <p className="text-sm text-slate-500 text-center mt-2">
        Voulez-vous supprimer <strong>{enseignant?.prenom} {enseignant?.nom}</strong> ?
        Cette action est irréversible.
      </p>
      <div className="flex gap-3 mt-6">
        <button onClick={onCancel} className="btn-secondary flex-1 justify-center" disabled={loading}>
          Annuler
        </button>
        <button
          onClick={onConfirm} disabled={loading}
          className="btn flex-1 justify-center bg-red-500 text-white hover:bg-red-600 focus:ring-red-300"
        >
          {loading ? <span className="spinner" /> : <Trash2 size={14} />}
          Supprimer
        </button>
      </div>
    </div>
  </div>
);

// ─── Toast ────────────────────────────────────────────────────────────────────
const Toast = ({ toast, onClose }) => !toast ? null : (
  <div className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl
    shadow-dropdown text-sm font-medium animate-fade-in
    ${toast.type === 'success'
      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
      : 'bg-red-50 text-red-800 border border-red-200'}`}>
    {toast.message}
    <button onClick={onClose}><X size={14} /></button>
  </div>
);

// ─── Pagination ───────────────────────────────────────────────────────────────
const Pagination = ({ page, totalPages, total, pageSize, onChange }) => {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1)
    .filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 1);

  return (
    <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
      <p className="text-xs text-slate-500">
        {(page-1)*pageSize+1}–{Math.min(page*pageSize,total)} sur {total}
      </p>
      <div className="flex items-center gap-1">
        <button onClick={() => onChange(p => Math.max(1, p-1))} disabled={page===1}
          className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-40 transition-colors">
          <ChevronLeft size={16} />
        </button>
        {pages.reduce((acc, p, idx, arr) => {
          if (idx > 0 && p - arr[idx-1] > 1) acc.push('…');
          acc.push(p); return acc;
        }, []).map((p, i) =>
          p === '…'
            ? <span key={`e${i}`} className="px-2 text-slate-400 text-xs">…</span>
            : <button key={p} onClick={() => onChange(p)}
                className={`w-8 h-8 rounded-lg text-xs font-semibold transition-colors
                  ${page===p ? 'text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                style={page===p ? { background: '#185FA5' } : {}}>
                {p}
              </button>
        )}
        <button onClick={() => onChange(p => Math.min(totalPages, p+1))} disabled={page===totalPages}
          className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-40 transition-colors">
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
const PAGE_SIZE = 20;

const EnseignantsPage = () => {
  const navigate     = useNavigate();
  const { isAdmin }  = useAuth();

  const [enseignants,  setEnseignants]  = useState([]);
  const [departements, setDepartements] = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState(null);

  const [search,     setSearch]     = useState('');
  const [filterDept, setFilterDept] = useState('');
  const [filterStat, setFilterStat] = useState('');
  const [dateCreationDe, setDateCreationDe] = useState('');
  const [dateCreationA,  setDateCreationA]  = useState('');
  const [page,       setPage]       = useState(1);

  const [modalOpen,     setModalOpen]     = useState(false);
  const [editTarget,    setEditTarget]    = useState(null);
  const [deleteTarget,  setDeleteTarget]  = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [toast,         setToast]         = useState(null);

  const charger = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [ensRes, deptRes] = await Promise.all([
        enseignantsApi.getAll(),
        deptApi.getAll(),
      ]);
      setEnseignants(ensRes.data.data || []);
      setDepartements(deptRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  const filtered = useMemo(() => {
    let list = enseignants;
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(e =>
        e.nom?.toLowerCase().includes(q) ||
        e.prenom?.toLowerCase().includes(q)
      );
    }
    if (filterDept) list = list.filter(e => String(e.id_departement) === filterDept);
    if (filterStat) list = list.filter(e => e.statut === filterStat);
    if (dateCreationDe || dateCreationA) {
      list = list.filter(e => matchesCreationDateRange(e.created_at, dateCreationDe, dateCreationA));
    }
    return list;
  }, [enseignants, search, filterDept, filterStat, dateCreationDe, dateCreationA]);

  useEffect(() => { setPage(1); }, [search, filterDept, filterStat, dateCreationDe, dateCreationA]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated  = filtered.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE);

  const showToast = (message, type='success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      await enseignantsApi.delete(deleteTarget.id);
      setEnseignants(prev => prev.filter(e => e.id !== deleteTarget.id));
      showToast('Enseignant supprimé avec succès.');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setDeleteLoading(false);
      setDeleteTarget(null);
    }
  };

  const handleModalSuccess = (data, isEdit) => {
    if (isEdit) {
      setEnseignants(prev => prev.map(e => e.id === data.id ? { ...e, ...data } : e));
      showToast('Enseignant mis à jour.');
    } else {
      setEnseignants(prev => [data, ...prev]);
      showToast('Enseignant ajouté.');
    }
    setModalOpen(false);
    setEditTarget(null);
  };

  if (loading) return <LoadingSpinner message="Chargement des enseignants…" className="py-24" />;
  if (error)   return <ErrorState message={error} onRetry={charger} />;

  return (
    <div className="space-y-5 animate-fade-in">
      <Toast toast={toast} onClose={() => setToast(null)} />

      {/* En-tête */}
      <SectionHeader
        titre={`Enseignants (${filtered.length})`}
        sous="Permanents et vacataires"
        action={isAdmin && (
          <button onClick={() => { setEditTarget(null); setModalOpen(true); }}
            className="btn-primary btn-sm">
            <Plus size={14} /> Ajouter
          </button>
        )}
      />

      {/* Filtres */}
      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="text" placeholder="Rechercher nom / prénom…"
            value={search} onChange={e => setSearch(e.target.value)}
            className="input pl-9" />
          {search && <button onClick={() => setSearch('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
            <X size={13} /></button>}
        </div>
        <select value={filterDept} onChange={e => setFilterDept(e.target.value)}
          className="input w-auto min-w-[160px]">
          <option value="">Tous les départements</option>
          {departements.map(d => (
            <option key={d.id} value={String(d.id)}>{d.nom_departement}</option>
          ))}
        </select>
        <select value={filterStat} onChange={e => setFilterStat(e.target.value)}
          className="input w-auto min-w-[130px]">
          <option value="">Tous statuts</option>
          <option value="permanent">Permanent</option>
          <option value="vacataire">Vacataire</option>
        </select>
        <div className="flex flex-wrap gap-2 items-end">
          <div className="min-w-[140px]">
            <label className="block text-xs text-slate-500 font-medium mb-1">Créé du</label>
            <input
              type="date"
              value={dateCreationDe}
              onChange={e => setDateCreationDe(e.target.value)}
              className="input w-full"
            />
          </div>
          <div className="min-w-[140px]">
            <label className="block text-xs text-slate-500 font-medium mb-1">Créé au</label>
            <input
              type="date"
              value={dateCreationA}
              onChange={e => setDateCreationA(e.target.value)}
              className="input w-full"
            />
          </div>
        </div>
        {(filterDept || filterStat || search || dateCreationDe || dateCreationA) && (
          <button
            onClick={() => {
              setSearch('');
              setFilterDept('');
              setFilterStat('');
              setDateCreationDe('');
              setDateCreationA('');
            }}
            className="btn-ghost btn-sm whitespace-nowrap self-end"
          >
            <X size={13} /> Réinitialiser
          </button>
        )}
      </div>

      {/* Tableau */}
      <div className="card overflow-hidden">
        {paginated.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3">
            <GraduationCap size={36} className="text-slate-300" />
            <p className="text-sm font-semibold text-slate-400">Aucun enseignant trouvé</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Nom & Prénom</th>
                  <th>Grade</th>
                  <th>Statut</th>
                  <th>Département</th>
                  <th>Créé le</th>
                  <th className="text-right">Taux/h</th>
                  <th className="text-right">H. Contrat</th>
                  <th className="text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map(ens => (
                  <tr key={ens.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center
                          text-xs font-bold text-white shrink-0"
                          style={{ background: '#185FA5' }}>
                          {ens.prenom?.[0]}{ens.nom?.[0]}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-800 text-sm">
                            {ens.prenom} {ens.nom}
                          </p>
                          {ens.telephone && (
                            <p className="text-xs text-slate-400">{ens.telephone}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td><GradeBadge grade={ens.grade} /></td>
                    <td><StatutBadge statut={ens.statut} /></td>
                    <td>
                      <span className="text-sm text-slate-600">{ens.nom_departement}</span>
                      <span className="ml-1 text-[10px] text-slate-400 font-mono">
                        [{ens.code_departement}]
                      </span>
                    </td>
                    <td>
                      <span className="text-sm text-slate-600">
                        {ens.created_at ? new Date(ens.created_at).toLocaleDateString('fr-FR') : '—'}
                      </span>
                    </td>
                    <td className="text-right">
                      <span className="text-sm font-semibold text-slate-700">
                        {Number(ens.taux_horaire).toLocaleString('fr-FR')}
                      </span>
                      <span className="text-xs text-slate-400 ml-0.5">FCFA</span>
                    </td>
                    <td className="text-right">
                      {Number(ens.heures_contrat) > 0
                        ? <span className="text-sm font-semibold text-slate-700">{ens.heures_contrat}h</span>
                        : <span className="text-xs text-slate-400">—</span>
                      }
                    </td>
                    <td>
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => navigate(`/enseignants/${ens.id}`)}
                          title="Voir" className="p-1.5 rounded-lg hover:bg-blue-50
                          text-slate-400 hover:text-blue-600 transition-colors">
                          <Eye size={15} />
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              onClick={() => { setEditTarget(ens); setModalOpen(true); }}
                              title="Modifier"
                              className="p-1.5 rounded-lg hover:bg-amber-50
                              text-slate-400 hover:text-amber-600 transition-colors">
                              <Pencil size={15} />
                            </button>
                            <button onClick={() => setDeleteTarget(ens)}
                              title="Supprimer"
                              className="p-1.5 rounded-lg hover:bg-red-50
                              text-slate-400 hover:text-red-600 transition-colors">
                              <Trash2 size={15} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={page} totalPages={totalPages}
          total={filtered.length} pageSize={PAGE_SIZE}
          onChange={setPage}
        />
      </div>

      {modalOpen && (
        <EnseignantModal
          enseignant={editTarget}
          departements={departements}
          onSuccess={handleModalSuccess}
          onClose={() => { setModalOpen(false); setEditTarget(null); }}
        />
      )}
      {deleteTarget && (
        <ConfirmDialog
          enseignant={deleteTarget}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
          loading={deleteLoading}
        />
      )}
    </div>
  );
};

export default EnseignantsPage;