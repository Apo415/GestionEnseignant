// frontend/src/pages/HeuresPage.jsx

import { useState, useEffect, useCallback } from 'react';
import { Pencil, Trash2, FileDown, X, Filter, AlertCircle, Save } from 'lucide-react';
import {
  heures as heuresApi,
  enseignants as enseignantsApi,
  exports_,
  getErrorMessage,
} from '../services/api';
import { useAuth }  from '../context/AuthContext';
import { LoadingSpinner, ErrorState, SectionHeader } from '../components/UI';

const TYPE_STYLES = {
  CM: 'bg-violet-100 text-violet-700',
  TD: 'bg-blue-100 text-blue-700',
  TP: 'bg-emerald-100 text-emerald-700',
};
const TypeBadge = ({ type }) => (
  <span className={`badge font-bold ${TYPE_STYLES[type] || 'bg-slate-100 text-slate-600'}`}>{type}</span>
);

const ModifModal = ({ seance, onSave, onClose }) => {
  const calcDuree = (debut, fin) => {
    if (!debut || !fin) return 0;
    const [h1, m1] = debut.split(':').map(Number);
    const [h2, m2] = fin.split(':').map(Number);
    const diff = ((h2 * 60) + m2) - ((h1 * 60) + m1);
    return diff > 0 ? Number((diff / 60).toFixed(2)) : 0;
  };
  const [form, setForm] = useState({
    date_cours:   seance.date_cours?.split('T')[0] || '',
    heure_debut:  seance.heure_debut || '',
    heure_fin:    seance.heure_fin || '',
    type_heure:   seance.type_heure || 'CM',
    duree:        String(seance.duree || ''),
    salle:        seance.salle || '',
    observations: seance.observations || '',
  });
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const autoDuree = calcDuree(form.heure_debut, form.heure_fin);
    const finalDuree = autoDuree || Number(form.duree);
    if (!finalDuree || Number(finalDuree) <= 0) { setError('Durée invalide.'); return; }
    setLoading(true);
    try {
      await onSave(seance.id, { ...form, duree: Number(finalDuree) });
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-dropdown w-full max-w-md animate-fade-in">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-800">Modifier la séance</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400"><X size={15} /></button>
        </div>
        <form onSubmit={handleSubmit} className="px-5 py-5 space-y-4">
          {error && <div className="alert-error"><AlertCircle size={14} className="shrink-0" />{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Date</label>
              <input type="date" value={form.date_cours} max={new Date().toISOString().split('T')[0]}
                onChange={e => setForm(p => ({ ...p, date_cours: e.target.value }))} className="input" />
            </div>
            <div>
              <label className="label">Type</label>
              <select value={form.type_heure} onChange={e => setForm(p => ({ ...p, type_heure: e.target.value }))} className="input">
                <option>CM</option><option>TD</option><option>TP</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Début</label>
              <input type="time" value={form.heure_debut}
                onChange={e => setForm(p => ({ ...p, heure_debut: e.target.value }))} className="input" />
            </div>
            <div>
              <label className="label">Fin</label>
              <input type="time" value={form.heure_fin}
                onChange={e => setForm(p => ({ ...p, heure_fin: e.target.value }))} className="input" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Durée (h)</label>
              <input type="number" min="0.5" max="8" step="0.5" value={form.duree}
                onChange={e => setForm(p => ({ ...p, duree: e.target.value }))} className="input" />
            </div>
            <div>
              <label className="label">Salle</label>
              <input type="text" value={form.salle}
                onChange={e => setForm(p => ({ ...p, salle: e.target.value }))} className="input" placeholder="Amphi A…" />
            </div>
          </div>
          <div>
            <label className="label">Observations</label>
            <textarea rows={2} value={form.observations}
              onChange={e => setForm(p => ({ ...p, observations: e.target.value }))}
              className="input resize-none" />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn-secondary flex-1 justify-center">Annuler</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1 justify-center">
              {loading ? <><span className="spinner"/>Enreg…</> : <><Save size={13}/>Enregistrer</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const ConfirmDelete = ({ seance, onConfirm, onCancel, loading }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
    <div className="absolute inset-0 bg-black/40" onClick={onCancel} />
    <div className="relative bg-white rounded-2xl shadow-dropdown w-full max-w-sm p-6 animate-fade-in">
      <div className="w-11 h-11 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4">
        <Trash2 size={20} className="text-red-500" />
      </div>
      <h3 className="text-sm font-bold text-slate-800 text-center">Confirmer la suppression</h3>
      <p className="text-sm text-slate-500 text-center mt-2">
        {seance?.type_heure} — {Number(seance?.duree)}h — {new Date(seance?.date_cours).toLocaleDateString('fr-FR')}
      </p>
      <div className="flex gap-3 mt-5">
        <button onClick={onCancel} className="btn-secondary flex-1 justify-center" disabled={loading}>Annuler</button>
        <button onClick={onConfirm} disabled={loading}
          className="btn flex-1 justify-center bg-red-500 text-white hover:bg-red-600 focus:ring-red-300">
          {loading ? <span className="spinner" /> : <Trash2 size={14} />}Supprimer
        </button>
      </div>
    </div>
  </div>
);

const PAGE_SIZE = 20;

const HeuresPage = () => {
  const { isAdmin } = useAuth();
  const [heures,        setHeures]        = useState([]);
  const [enseignants,   setEnseignants]   = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState(null);
  const [total,         setTotal]         = useState(0);
  const [page,          setPage]          = useState(1);
  const [filterEns,     setFilterEns]     = useState('');
  const [filterType,    setFilterType]    = useState('');
  const [filterDebut,   setFilterDebut]   = useState('');
  const [filterFin,     setFilterFin]     = useState('');
  const [editSeance,    setEditSeance]    = useState(null);
  const [deleteSeance,  setDeleteSeance]  = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [toast,         setToast]         = useState(null);
  const [exportLoading, setExportLoading] = useState(false);

  const showToast = (msg, type='success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const charger = useCallback(async (pg=1, ens=filterEns, tp=filterType, db=filterDebut, df=filterFin) => {
    setLoading(true); setError(null);
    try {
      const params = { page: pg, limit: PAGE_SIZE };
      if (ens) params.enseignant = ens;
      if (tp)  params.type      = tp;
      if (db)  params.dateDebut = db;
      if (df)  params.dateFin   = df;
      const res = await heuresApi.getAll(params);
      setHeures(res.data.data || []);
      setTotal(res.data.pagination?.total || 0);
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    enseignantsApi.getAll().then(r => setEnseignants(r.data.data || [])).catch(() => {});
    charger(1);
  }, []);

  const appliquer = () => { setPage(1); charger(1, filterEns, filterType, filterDebut, filterFin); };
  const reset = () => {
    setFilterEns(''); setFilterType(''); setFilterDebut(''); setFilterFin('');
    setPage(1); charger(1,'','','','');
  };

  const totalPages = Math.ceil(total / PAGE_SIZE);

  const handleSave = async (id, data) => {
    const res = await heuresApi.update(id, data);
    setHeures(prev => prev.map(h => h.id === id ? { ...h, ...res.data.data } : h));
    showToast('Séance mise à jour.');
  };

  const handleDelete = async () => {
    if (!deleteSeance) return;
    setDeleteLoading(true);
    try {
      await heuresApi.delete(deleteSeance.id);
      setHeures(prev => prev.filter(h => h.id !== deleteSeance.id));
      setTotal(t => t - 1);
      showToast('Séance supprimée.');
    } catch (err) { showToast(getErrorMessage(err), 'error'); }
    finally { setDeleteLoading(false); setDeleteSeance(null); }
  };

  const handleExport = async () => {
    setExportLoading(true);
    try { await exports_.etatExcel(filterEns ? { enseignant: filterEns } : {}); }
    catch { /* silencieux */ }
    finally { setExportLoading(false); }
  };

  const COEFFS = { CM: 1.5, TD: 1.0, TP: 0.75 };

  return (
    <div className="space-y-5 animate-fade-in">
      {toast && (
        <div className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl
          shadow-dropdown text-sm font-medium animate-fade-in
          ${toast.type==='success'?'bg-emerald-50 text-emerald-800 border border-emerald-200'
            :'bg-red-50 text-red-800 border border-red-200'}`}>
          {toast.msg}<button onClick={() => setToast(null)}><X size={13}/></button>
        </div>
      )}

      <SectionHeader
        titre={`Heures effectuées (${total})`}
        sous="Historique de toutes les séances enregistrées"
        action={
          <button onClick={handleExport} disabled={exportLoading} className="btn-secondary btn-sm">
            {exportLoading ? <span className="spinner"/> : <FileDown size={14}/>}
            Exporter Excel
          </button>
        }
      />

      {/* Filtres */}
      <div className="card p-4 space-y-3">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="label">Enseignant</label>
            <select value={filterEns} onChange={e => setFilterEns(e.target.value)} className="input">
              <option value="">Tous</option>
              {enseignants.map(e => (
                <option key={e.id} value={e.id}>{e.prenom} {e.nom}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Type</label>
            <select value={filterType} onChange={e => setFilterType(e.target.value)} className="input">
              <option value="">Tous</option>
              <option value="CM">CM — Cours Magistral</option>
              <option value="TD">TD — Trav. Dirigés</option>
              <option value="TP">TP — Trav. Pratiques</option>
            </select>
          </div>
          <div>
            <label className="label">Date début</label>
            <input type="date" value={filterDebut} onChange={e => setFilterDebut(e.target.value)} className="input" />
          </div>
          <div>
            <label className="label">Date fin</label>
            <input type="date" value={filterFin} onChange={e => setFilterFin(e.target.value)} className="input" />
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={appliquer} className="btn-primary btn-sm"><Filter size={13}/> Appliquer</button>
          {(filterEns||filterType||filterDebut||filterFin) && (
            <button onClick={reset} className="btn-ghost btn-sm"><X size={13}/> Réinitialiser</button>
          )}
        </div>
      </div>

      {/* Tableau */}
      <div className="card overflow-hidden">
        {loading ? <LoadingSpinner message="Chargement…" />
          : error ? <ErrorState message={error} onRetry={() => charger(page)} />
          : heures.length === 0 ? (
            <div className="flex flex-col items-center py-16 gap-3">
              <Filter size={32} className="text-slate-300"/>
              <p className="text-sm font-semibold text-slate-400">Aucune séance trouvée</p>
            </div>
          ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th><th>Enseignant</th><th>Matière</th><th>Filière</th><th>Classe</th>
                  <th className="text-center">Début</th><th className="text-center">Fin</th>
                  <th className="text-center">Type</th><th className="text-center">Durée</th>
                  <th>Salle</th><th className="text-right">Équivalent</th>
                  <th>Saisi par</th><th className="text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {heures.map(h => (
                  <tr key={h.id}>
                    <td className="whitespace-nowrap text-sm font-medium text-slate-700">
                      {new Date(h.date_cours).toLocaleDateString('fr-FR')}
                    </td>
                    <td>
                      <p className="text-sm font-semibold text-slate-800 whitespace-nowrap">{h.enseignant_nom}</p>
                      <p className="text-xs text-slate-400">{h.enseignant_grade}</p>
                    </td>
                    <td>
                      <p className="text-sm text-slate-700 truncate max-w-[160px]" title={h.matiere_intitule}>
                        {h.matiere_intitule}
                      </p>
                    </td>
                    <td className="text-xs text-slate-500">{h.filiere || '—'}</td>
                    <td className="text-xs text-slate-500">{h.niveau || '—'}</td>
                    <td className="text-center text-xs">{h.heure_debut || '—'}</td>
                    <td className="text-center text-xs">{h.heure_fin || '—'}</td>
                    <td className="text-center"><TypeBadge type={h.type_heure}/></td>
                    <td className="text-center font-bold text-slate-700">{Number(h.duree)}h</td>
                    <td className="text-slate-500 text-sm">{h.salle || '—'}</td>
                    <td className="text-right">
                      <span className="text-sm font-bold" style={{ color: '#185FA5' }}>
                        {(Number(h.duree) * (COEFFS[h.type_heure]||1)).toFixed(2)}h
                      </span>
                    </td>
                    <td className="text-xs text-slate-500 whitespace-nowrap">{h.saisie_par_nom}</td>
                    <td>
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => setEditSeance(h)}
                          className="p-1.5 rounded-lg hover:bg-amber-50 text-slate-400 hover:text-amber-600 transition-colors">
                          <Pencil size={14}/>
                        </button>
                        {isAdmin && (
                          <button onClick={() => setDeleteSeance(h)}
                            className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors">
                            <Trash2 size={14}/>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
            <p className="text-xs text-slate-500">Page {page} / {totalPages} — {total} séance(s)</p>
            <div className="flex gap-1">
              <button onClick={() => { setPage(p => p-1); charger(page-1, filterEns, filterType, filterDebut, filterFin); }}
                disabled={page===1} className="btn-secondary btn-sm disabled:opacity-40">‹ Préc.</button>
              <button onClick={() => { setPage(p => p+1); charger(page+1, filterEns, filterType, filterDebut, filterFin); }}
                disabled={page===totalPages} className="btn-secondary btn-sm disabled:opacity-40">Suiv. ›</button>
            </div>
          </div>
        )}
      </div>

      {editSeance   && <ModifModal seance={editSeance} onSave={handleSave} onClose={() => setEditSeance(null)} />}
      {deleteSeance && <ConfirmDelete seance={deleteSeance} onConfirm={handleDelete} onCancel={() => setDeleteSeance(null)} loading={deleteLoading} />}
    </div>
  );
};

export default HeuresPage;
