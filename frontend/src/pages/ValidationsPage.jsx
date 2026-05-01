import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, XCircle, RefreshCw, Filter, X, AlertCircle } from 'lucide-react';
import { validations as validationsApi, getErrorMessage } from '../services/api';
import { LoadingSpinner, ErrorState, SectionHeader } from '../components/UI';

const STATUS_STYLE = {
  en_attente: 'bg-amber-100 text-amber-700',
  'validé': 'bg-emerald-100 text-emerald-700',
  'rejeté': 'bg-red-100 text-red-700',
};

const StatutBadge = ({ statut }) => (
  <span className={`badge font-semibold ${STATUS_STYLE[statut] || 'bg-slate-100 text-slate-700'}`}>
    {statut === 'en_attente' ? 'En attente' : statut}
  </span>
);

const MotifModal = ({ open, loading, onClose, onConfirm }) => {
  const [motif, setMotif] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      setMotif('');
      setError('');
    }
  }, [open]);

  if (!open) return null;

  const submit = () => {
    if (!motif.trim() || motif.trim().length < 5) {
      setError('Le motif de rejet doit contenir au moins 5 caractères.');
      return;
    }
    onConfirm(motif.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-dropdown w-full max-w-md animate-fade-in">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-800">Motif du rejet</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400">
            <X size={15} />
          </button>
        </div>
        <div className="px-5 py-4 space-y-3">
          {error && <div className="alert-error"><AlertCircle size={14} className="shrink-0" />{error}</div>}
          <textarea
            rows={4}
            className="input resize-none"
            placeholder="Ex: incohérence de matière, date invalide, pièce justificative manquante..."
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
          />
          <div className="flex gap-2">
            <button onClick={onClose} className="btn-secondary flex-1 justify-center" disabled={loading}>Annuler</button>
            <button onClick={submit} className="btn flex-1 justify-center bg-red-500 text-white hover:bg-red-600" disabled={loading}>
              {loading ? <span className="spinner" /> : <><XCircle size={14} /> Rejeter</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const PAGE_SIZE = 20;

const ValidationsPage = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [heures, setHeures] = useState([]);
  const [synthese, setSynthese] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [filterEnseignant, setFilterEnseignant] = useState('');
  const [filterAnnee, setFilterAnnee] = useState('');
  const [actionLoading, setActionLoading] = useState(0);
  const [rejetTarget, setRejetTarget] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const charger = useCallback(async (targetPage = 1, enseignant = filterEnseignant, annee = filterAnnee) => {
    setLoading(true);
    setError(null);
    try {
      const params = { page: targetPage, limit: PAGE_SIZE };
      if (enseignant) params.enseignant = enseignant;
      if (annee) params.annee = annee;

      const [enAttenteRes, syntheseRes] = await Promise.all([
        validationsApi.getEnAttente(params),
        validationsApi.getSynthese(annee ? { annee } : {}),
      ]);

      setHeures(enAttenteRes.data.data || []);
      setTotal(enAttenteRes.data.pagination?.total || 0);
      setSynthese(syntheseRes.data.synthese || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filterAnnee, filterEnseignant]);

  useEffect(() => {
    charger(1);
  }, [charger]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const traiter = async (id, statut, motif_rejet = null) => {
    setActionLoading(id);
    try {
      await validationsApi.validerOuRejeter(id, { statut, motif_rejet });
      showToast(statut === 'validé' ? 'Séance validée.' : 'Séance rejetée.');
      await charger(page);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setActionLoading(0);
    }
  };

  const appliquerFiltres = () => {
    setPage(1);
    charger(1, filterEnseignant, filterAnnee);
  };

  const reinitialiser = () => {
    setFilterEnseignant('');
    setFilterAnnee('');
    setPage(1);
    charger(1, '', '');
  };

  const totaux = synthese.reduce((acc, row) => ({
    enAttente: acc.enAttente + (parseInt(row.nb_en_attente, 10) || 0),
    validees: acc.validees + (parseInt(row.nb_validees, 10) || 0),
    rejetees: acc.rejetees + (parseInt(row.nb_rejetees, 10) || 0),
  }), { enAttente: 0, validees: 0, rejetees: 0 });

  return (
    <div className="space-y-5 animate-fade-in">
      {toast && (
        <div className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-dropdown text-sm font-medium animate-fade-in ${
          toast.type === 'success'
            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
            : 'bg-red-50 text-red-800 border border-red-200'
        }`}>
          {toast.msg}
          <button onClick={() => setToast(null)}><X size={13} /></button>
        </div>
      )}

      <SectionHeader
        titre={`Validation des heures (${total})`}
        sous="Contrôle RH des séances réellement effectuées"
        action={(
          <button onClick={() => charger(page)} className="btn-secondary btn-sm">
            <RefreshCw size={14} /> Rafraîchir
          </button>
        )}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="card p-4 border-t-4 border-[#ff6a2b]">
          <p className="text-xs text-slate-500 uppercase font-semibold">En attente</p>
          <p className="text-2xl font-black text-amber-600 mt-1">{totaux.enAttente}</p>
        </div>
        <div className="card p-4 border-t-4 border-[#e3b341]">
          <p className="text-xs text-slate-500 uppercase font-semibold">Validées</p>
          <p className="text-2xl font-black text-emerald-600 mt-1">{totaux.validees}</p>
        </div>
        <div className="card p-4 border-t-4 border-[#2f9e77]">
          <p className="text-xs text-slate-500 uppercase font-semibold">Rejetées</p>
          <p className="text-2xl font-black text-red-600 mt-1">{totaux.rejetees}</p>
        </div>
      </div>

      {synthese.length > 0 && (
        <div className="card overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100">
            <p className="text-sm font-semibold text-slate-700">Avancement validation / paiement</p>
          </div>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Enseignant</th>
                  <th className="text-center">Validation RH</th>
                  <th className="text-center">Statut paiement</th>
                  <th className="text-center">Avancement paiement</th>
                </tr>
              </thead>
              <tbody>
                {synthese.slice(0, 8).map((row) => (
                  <tr key={row.id_enseignant}>
                    <td>{row.enseignant_nom}</td>
                    <td className="text-center">{Number(row.taux_validation || 0)}%</td>
                    <td className="text-center">{row.paiement_statut || 'en_attente'}</td>
                    <td className="text-center">
                      <div className="w-28 mx-auto bg-slate-200 rounded-full h-2">
                        <div className="h-2 rounded-full bg-[#185FA5]" style={{ width: `${Number(row.paiement_avancement_pct || 0)}%` }} />
                      </div>
                      <span className="text-xs text-slate-500">{Number(row.paiement_avancement_pct || 0)}%</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="label">ID enseignant</label>
            <input
              className="input bg-[#2b2d31] text-white placeholder:text-slate-400 border-[#2b2d31] focus:border-[#ff6a2b] focus:ring-[#ff6a2b]/30"
              placeholder="Ex: 12"
              value={filterEnseignant}
              onChange={(e) => setFilterEnseignant(e.target.value)}
            />
          </div>
          <div>
            <label className="label">ID année académique</label>
            <input
              className="input bg-[#2b2d31] text-white placeholder:text-slate-400 border-[#2b2d31] focus:border-[#ff6a2b] focus:ring-[#ff6a2b]/30"
              placeholder="Ex: 3"
              value={filterAnnee}
              onChange={(e) => setFilterAnnee(e.target.value)}
            />
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={appliquerFiltres} className="btn btn-sm text-white bg-[#ff6a2b] hover:bg-[#e75a21]"><Filter size={13} />Appliquer</button>
          {(filterEnseignant || filterAnnee) && (
            <button onClick={reinitialiser} className="btn-ghost btn-sm"><X size={13} />Réinitialiser</button>
          )}
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? <LoadingSpinner message="Chargement des validations..." />
          : error ? <ErrorState message={error} onRetry={() => charger(page)} />
          : heures.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">Aucune séance en attente de validation.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Enseignant</th>
                    <th>Matière</th>
                    <th className="text-center">Début</th>
                    <th className="text-center">Fin</th>
                    <th className="text-center">Type</th>
                    <th className="text-center">Durée</th>
                    <th className="text-center">Statut</th>
                    <th className="text-center">Actions RH</th>
                  </tr>
                </thead>
                <tbody>
                  {heures.map((h) => (
                    <tr key={h.id}>
                      <td className="whitespace-nowrap">{new Date(h.date_cours).toLocaleDateString('fr-FR')}</td>
                      <td>
                        <p className="font-semibold text-slate-800">{h.enseignant_nom}</p>
                        <p className="text-xs text-slate-400">{h.grade}</p>
                      </td>
                      <td className="max-w-[220px] truncate" title={h.intitule_cours}>{h.intitule_cours}</td>
                      <td className="text-center">{h.heure_debut || '—'}</td>
                      <td className="text-center">{h.heure_fin || '—'}</td>
                      <td className="text-center">{h.type_heure}</td>
                      <td className="text-center">{Number(h.duree)}h</td>
                      <td className="text-center"><StatutBadge statut={h.statut_validation} /></td>
                      <td>
                        <div className="flex items-center justify-center gap-2">
                          <button
                            className="btn btn-sm bg-emerald-600 text-white hover:bg-emerald-700"
                            onClick={() => traiter(h.id, 'validé')}
                            disabled={actionLoading === h.id}
                          >
                            {actionLoading === h.id ? <span className="spinner" /> : <><CheckCircle2 size={14} />Valider</>}
                          </button>
                          <button
                            className="btn btn-sm bg-red-500 text-white hover:bg-red-600"
                            onClick={() => setRejetTarget(h)}
                            disabled={actionLoading === h.id}
                          >
                            <XCircle size={14} />Rejeter
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

        {totalPages > 1 && !loading && !error && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
            <p className="text-xs text-slate-500">Page {page} / {totalPages} - {total} séance(s)</p>
            <div className="flex gap-1">
              <button
                onClick={() => { const p = page - 1; setPage(p); charger(p); }}
                disabled={page === 1}
                className="btn-secondary btn-sm disabled:opacity-40"
              >
                ‹ Préc.
              </button>
              <button
                onClick={() => { const p = page + 1; setPage(p); charger(p); }}
                disabled={page === totalPages}
                className="btn-secondary btn-sm disabled:opacity-40"
              >
                Suiv. ›
              </button>
            </div>
          </div>
        )}
      </div>

      <MotifModal
        open={!!rejetTarget}
        loading={actionLoading === rejetTarget?.id}
        onClose={() => setRejetTarget(null)}
        onConfirm={async (motif) => {
          const id = rejetTarget.id;
          await traiter(id, 'rejeté', motif);
          setRejetTarget(null);
        }}
      />
    </div>
  );
};

export default ValidationsPage;
