// frontend/src/pages/MonProfilPage.jsx

import { useState, useEffect, useCallback } from 'react';
import { FileDown, GraduationCap, Clock, Award, TrendingUp, Calendar } from 'lucide-react';
import {
  enseignants as enseignantsApi,
  heures as heuresApi,
  annees as anneesApi,
  exports_,
  getErrorMessage,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import { LoadingSpinner, ErrorState, SectionHeader } from '../components/UI';

// ─── Barre de progression avec couleur dynamique ──────────────────────────────
const BarreProgression = ({ valeur, max, hauteur = 12 }) => {
  if (max <= 0) return (
    <div className="text-center py-2 bg-slate-50 rounded-xl">
      <p className="text-sm text-slate-500">Vacataire — quota non défini</p>
    </div>
  );
  const pct          = Math.min((valeur / max) * 100, 100);
  const depassement  = valeur > max;
  const proche       = pct >= 80 && pct < 100;
  const couleur      = depassement ? '#e74c3c' : proche ? '#f39c12' : '#27ae60';
  const fondCouleur  = depassement ? 'bg-red-50 border-red-100'
                     : proche      ? 'bg-amber-50 border-amber-100'
                     :               'bg-emerald-50 border-emerald-100';
  const textCouleur  = depassement ? 'text-red-700' : proche ? 'text-amber-700' : 'text-emerald-700';

  return (
    <div className={`p-4 rounded-xl border ${fondCouleur}`}>
      <div className="flex justify-between text-sm font-semibold mb-2">
        <span className={textCouleur}>
          {depassement ? '⚠️ Dépassement du contrat' : proche ? '⏳ Proche du quota' : '✅ Dans le quota'}
        </span>
        <span className={`font-bold ${textCouleur}`}>{pct.toFixed(1)}%</span>
      </div>
      <div className="w-full bg-white/60 rounded-full overflow-hidden" style={{ height: hauteur }}>
        <div className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, background: couleur }} />
      </div>
      <div className="flex justify-between text-xs mt-1.5 text-slate-500">
        <span>{valeur.toFixed(1)}h réalisées</span>
        <span>{max}h contrat</span>
      </div>
    </div>
  );
};

// ─── Tableau récapitulatif CM/TD/TP ──────────────────────────────────────────
const TableauRecap = ({ resume, coefficients }) => {
  if (!resume) return null;
  const rows = [
    { type: 'CM', brut: Number(resume.heures_cm||0), coeff: coefficients.CM||1.5, equiv: Number(resume.heures_equivalentes?.cm||0) },
    { type: 'TD', brut: Number(resume.heures_td||0), coeff: coefficients.TD||1.0, equiv: Number(resume.heures_equivalentes?.td||0) },
    { type: 'TP', brut: Number(resume.heures_tp||0), coeff: coefficients.TP||0.75,equiv: Number(resume.heures_equivalentes?.tp||0) },
  ];
  const totalBrut  = rows.reduce((s, r) => s + r.brut, 0);
  const totalEquiv = rows.reduce((s, r) => s + r.equiv, 0);

  const TYPE_COLORS = { CM: '#185FA5', TD: '#27ae60', TP: '#f39c12' };

  return (
    <div className="table-wrapper">
      <table className="table">
        <thead>
          <tr>
            <th>Type</th>
            <th className="text-right">Heures brutes</th>
            <th className="text-center">Coefficient</th>
            <th className="text-right">H. équivalentes</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.type}>
              <td>
                <span className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-md flex items-center justify-center text-xs font-bold text-white"
                    style={{ background: TYPE_COLORS[r.type] }}>{r.type}</span>
                  <span className="text-sm font-medium text-slate-700">
                    {r.type === 'CM' ? 'Cours Magistraux'
                      : r.type === 'TD' ? 'Travaux Dirigés'
                      : 'Travaux Pratiques'}
                  </span>
                </span>
              </td>
              <td className="text-right font-semibold text-slate-700">{r.brut.toFixed(1)}h</td>
              <td className="text-center">
                <span className="badge-slate font-mono">× {r.coeff}</span>
              </td>
              <td className="text-right">
                <span className="font-bold" style={{ color: TYPE_COLORS[r.type] }}>
                  {r.equiv.toFixed(2)}h
                </span>
              </td>
            </tr>
          ))}
          {/* Ligne total */}
          <tr style={{ background: '#f8fafc' }}>
            <td className="font-bold text-slate-800">TOTAL</td>
            <td className="text-right font-bold text-slate-800">{totalBrut.toFixed(1)}h</td>
            <td className="text-center text-slate-400">—</td>
            <td className="text-right font-black text-lg" style={{ color: '#185FA5' }}>
              {totalEquiv.toFixed(2)}h
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
const MonProfilPage = () => {
  const { user } = useAuth();

  const [profil,        setProfil]        = useState(null);
  const [annees,        setAnnees]        = useState([]);
  const [anneeId,       setAnneeId]       = useState('');
  const [resume,        setResume]        = useState(null);
  const [seances,       setSeances]       = useState([]);
  const [seancePage,    setSeancePage]    = useState(1);
  const [seanceTotal,   setSeanceTotal]   = useState(0);
  const [filterMois,    setFilterMois]    = useState('');
  const [loading,       setLoading]       = useState(true);
  const [resumeLoading, setResumeLoading] = useState(false);
  const [seancesLoading,setSeancesLoading]= useState(false);
  const [error,         setError]         = useState(null);
  const [enseignantId,  setEnseignantId]  = useState(null);
  const [exportLoading, setExportLoading] = useState(false);

  // Coefficients de l'année active
  const coefficients = resume ? { CM: 1.5, TD: 1.0, TP: 0.75 } : { CM: 1.5, TD: 1.0, TP: 0.75 };

  // ── Init ───────────────────────────────────────────────────────────────────
  useEffect(() => {
    const init = async () => {
      setLoading(true);
      try {
        const [meRes, anneesRes] = await Promise.all([
          import('../services/api').then(m => m.auth.getMe()),
          anneesApi.getAll(),
        ]);
        const ens = meRes.data.enseignant;
        setProfil({ user: meRes.data.user, enseignant: ens });
        if (ens?.id) setEnseignantId(ens.id);

        const listeAnnees = anneesRes.data.data || [];
        setAnnees(listeAnnees);

        const active = listeAnnees.find(a => a.active);
        if (active) setAnneeId(String(active.id));
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  // ── Charger résumé quand enseignantId + anneeId sont prêts ────────────────
  const chargerResume = useCallback(async () => {
    if (!enseignantId || !anneeId) return;
    setResumeLoading(true);
    try {
      const res = await enseignantsApi.getHeuresResume(enseignantId, { annee: anneeId });
      setResume(res.data.data?.resume || null);
    } catch { setResume(null); }
    finally { setResumeLoading(false); }
  }, [enseignantId, anneeId]);

  useEffect(() => { chargerResume(); }, [chargerResume]);

  // ── Charger séances ────────────────────────────────────────────────────────
  const chargerSeances = useCallback(async (pg=1) => {
    if (!anneeId) return;
    setSeancesLoading(true);
    try {
      const params = { page: pg, limit: 15, annee: anneeId };
      if (filterMois) {
        const [y, m] = filterMois.split('-');
        params.dateDebut = `${y}-${m}-01`;
        const dernier = new Date(Number(y), Number(m), 0).getDate();
        params.dateFin = `${y}-${m}-${dernier}`;
      }
      const res = await heuresApi.getAll(params);
      setSeances(res.data.data || []);
      setSeanceTotal(res.data.pagination?.total || 0);
    } catch { setSeances([]); }
    finally { setSeancesLoading(false); }
  }, [anneeId, filterMois]);

  useEffect(() => { setSeancePage(1); chargerSeances(1); }, [anneeId, filterMois]);

  const handleExportPDF = async () => {
    if (!enseignantId) return;
    setExportLoading(true);
    try { await exports_.fichePDF(enseignantId, anneeId ? { annee: anneeId } : {}); }
    catch { /**/ }
    finally { setExportLoading(false); }
  };

  if (loading) return <LoadingSpinner message="Chargement de votre profil…" className="py-24" />;
  if (error)   return <ErrorState message={error} />;

  const ens           = profil?.enseignant;
  const heuresEquiv   = Number(resume?.total_heures_equiv   || 0);
  const heuresContrat = Number(resume?.heures_contrat       || 0);
  const heuresComp    = Number(resume?.heures_complementaires|| 0);
  const montant       = Number(resume?.montant_complementaires||0);

  const TYPE_BADGE = {
    CM: 'bg-violet-100 text-violet-700',
    TD: 'bg-blue-100 text-blue-700',
    TP: 'bg-emerald-100 text-emerald-700',
  };

  return (
    <div className="space-y-6 animate-fade-in">

      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-white text-xl font-black shadow"
            style={{ background: '#185FA5' }}>
            {ens?.prenom?.[0]}{ens?.nom?.[0]}
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800">
              {ens ? `${ens.prenom} ${ens.nom}` : user?.nom_complet}
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              {ens?.grade} · {ens?.nom_departement}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {/* Sélecteur année */}
          <select value={anneeId} onChange={e => setAnneeId(e.target.value)}
            className="input w-auto min-w-[140px] text-sm">
            {annees.map(a => (
              <option key={a.id} value={String(a.id)}>
                {a.libelle}{a.active ? ' ✓' : ''}
              </option>
            ))}
          </select>
          <button onClick={handleExportPDF} disabled={exportLoading || !enseignantId}
            className="btn-primary btn-sm">
            {exportLoading ? <span className="spinner"/> : <FileDown size={14}/>}
            Fiche PDF
          </button>
        </div>
      </div>

      {/* Infos enseignant */}
      {ens && (
        <div className="card p-5">
          <SectionHeader titre="Informations" />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {[
              { icon: GraduationCap, label: 'Grade',       val: ens.grade },
              { icon: Award,         label: 'Statut',      val: ens.statut === 'permanent' ? 'Permanent' : 'Vacataire' },
              { icon: Clock,         label: 'H. Contrat',  val: `${ens.heures_contrat}h` },
              { icon: TrendingUp,    label: 'Taux horaire',val: `${Number(ens.taux_horaire).toLocaleString('fr-FR')} FCFA/h` },
            ].map(({ icon: Icon, label, val }) => (
              <div key={label} className="flex items-start gap-3 p-3 bg-slate-50 rounded-xl">
                <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center shrink-0 shadow-sm">
                  <Icon size={15} style={{ color: '#185FA5' }} />
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">{label}</p>
                  <p className="text-sm font-bold text-slate-700 mt-0.5">{val}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tableau récapitulatif CM/TD/TP */}
      <div className="card p-5">
        <SectionHeader titre="Récapitulatif par type d'heure"
          sous={annees.find(a => String(a.id)===anneeId)?.libelle} />
        {resumeLoading ? <LoadingSpinner /> : (
          resume ? <TableauRecap resume={resume} coefficients={coefficients} />
            : <p className="text-sm text-slate-400 text-center py-8">Aucune donnée pour cette année.</p>
        )}
      </div>

      {/* Bloc calcul final */}
      {resume && (
        <div className="card p-5 space-y-4">
          <SectionHeader titre="Calcul des heures complémentaires" />

          <BarreProgression valeur={heuresEquiv} max={heuresContrat} />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'H. Contrat',          val: `${heuresContrat}h`,            color: 'text-slate-700'   },
              { label: 'H. Équivalentes',      val: `${heuresEquiv.toFixed(1)}h`,   color: 'text-blue-700'    },
              { label: 'H. Complémentaires',  val: `${heuresComp.toFixed(1)}h`,    color: heuresComp>0?'text-red-600':'text-slate-500' },
              { label: 'Heures normales',      val: `${Number(resume.heures_normales||0).toFixed(1)}h`, color:'text-emerald-700' },
            ].map(({ label, val, color }) => (
              <div key={label} className="text-center p-3 bg-slate-50 rounded-xl">
                <p className={`text-base font-bold ${color}`}>{val}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{label}</p>
              </div>
            ))}
          </div>

          {/* Montant en grand */}
          <div className={`rounded-xl p-5 text-center border-2 ${
            montant > 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-50 border-slate-200'
          }`}>
            <p className="text-xs font-semibold uppercase tracking-widest mb-1"
              style={{ color: montant > 0 ? '#27ae60' : '#94a3b8' }}>
              Montant à recevoir
            </p>
            <p className="text-4xl font-black"
              style={{ color: montant > 0 ? '#27ae60' : '#94a3b8' }}>
              {montant.toLocaleString('fr-FR')} FCFA
            </p>
            {montant > 0 && (
              <p className="text-xs text-emerald-600 mt-1">
                {heuresComp.toFixed(1)}h × {Number(ens?.taux_horaire||0).toLocaleString('fr-FR')} FCFA/h
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 p-4 bg-slate-50">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Avancement paiement</p>
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="text-slate-600">Statut</span>
              <span className="font-bold text-slate-800">{resume.paiement_statut || 'en_attente'}</span>
            </div>
            <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
              <div
                className="h-2 rounded-full"
                style={{ width: `${Number(resume.validation_taux_pct || 0)}%`, background: '#185FA5' }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Validation RH: {Number(resume.validation_nb_validees || 0)} / {Number(resume.validation_nb_total_seances || 0)} séance(s) ({Number(resume.validation_taux_pct || 0)}%)
            </p>
          </div>
        </div>
      )}

      {/* Mes séances */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-800">Mes séances</h2>
            <p className="text-xs text-slate-400 mt-0.5">{seanceTotal} séance(s) au total</p>
          </div>
          <div className="flex items-center gap-2">
            <Calendar size={14} className="text-slate-400" />
            <input type="month" value={filterMois} onChange={e => setFilterMois(e.target.value)}
              className="input w-auto text-sm" />
            {filterMois && (
              <button onClick={() => setFilterMois('')}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors">
                <svg width="13" height="13" viewBox="0 0 14 14" fill="none"><path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
              </button>
            )}
          </div>
        </div>

        {seancesLoading ? <LoadingSpinner message="Chargement des séances…" /> : seances.length === 0 ? (
          <div className="flex flex-col items-center py-12 gap-2">
            <Clock size={28} className="text-slate-300"/>
            <p className="text-sm text-slate-400">Aucune séance pour cette période</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th><th>Matière</th>
                  <th>Filière</th><th>Classe</th>
                  <th>Début</th><th>Fin</th>
                  <th className="text-center">Type</th><th className="text-center">Durée</th>
                  <th>Salle</th><th className="text-right">Équivalent</th>
                </tr>
              </thead>
              <tbody>
                {seances.map(s => (
                  <tr key={s.id}>
                    <td className="whitespace-nowrap text-sm font-medium text-slate-700">
                      {new Date(s.date_cours).toLocaleDateString('fr-FR')}
                    </td>
                    <td>
                      <p className="text-sm text-slate-700 truncate max-w-[180px]" title={s.matiere_intitule}>
                        {s.matiere_intitule}
                      </p>
                    </td>
                    <td className="text-xs text-slate-500">{s.filiere || '—'}</td>
                    <td className="text-xs text-slate-500">{s.niveau || '—'}</td>
                    <td className="text-xs">{s.heure_debut || '—'}</td>
                    <td className="text-xs">{s.heure_fin || '—'}</td>
                    <td className="text-center">
                      <span className={`badge font-bold ${TYPE_BADGE[s.type_heure]||'bg-slate-100 text-slate-600'}`}>
                        {s.type_heure}
                      </span>
                    </td>
                    <td className="text-center font-bold text-slate-700">{Number(s.duree)}h</td>
                    <td className="text-slate-500 text-sm">{s.salle || '—'}</td>
                    <td className="text-right">
                      <span className="font-bold text-sm" style={{ color: '#185FA5' }}>
                        {(Number(s.duree) * ({ CM:1.5, TD:1.0, TP:0.75 }[s.type_heure]||1)).toFixed(2)}h
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination séances */}
        {seanceTotal > 15 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
            <p className="text-xs text-slate-500">Page {seancePage}</p>
            <div className="flex gap-1">
              <button onClick={() => { setSeancePage(p => p-1); chargerSeances(seancePage-1); }}
                disabled={seancePage===1} className="btn-secondary btn-sm disabled:opacity-40">‹</button>
              <button onClick={() => { setSeancePage(p => p+1); chargerSeances(seancePage+1); }}
                disabled={seances.length < 15} className="btn-secondary btn-sm disabled:opacity-40">›</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MonProfilPage;
