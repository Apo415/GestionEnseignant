// frontend/src/pages/ExportsPage.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Exports PDF/Excel + statistiques graphiques + journal des actions
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
  LineChart, Line,
} from 'recharts';
import {
  FileDown, Eye, BarChart2, PieChart as PieIcon,
  TrendingUp, Clock, AlertCircle, Filter, X, BookOpen,
} from 'lucide-react';
import {
  enseignants  as enseignantsApi,
  annees       as anneesApi,
  departements as deptApi,
  stats        as statsApi,
  heures       as heuresApi,
  utilisateurs as usersApi,
  exports_,
  getErrorMessage,
} from '../services/api';
import { useAuth }  from '../context/AuthContext';
import { LoadingSpinner, SectionHeader } from '../components/UI';

// ─── Palette graphiques ───────────────────────────────────────────────────────
const COLORS = ['#185FA5', '#27ae60', '#f39c12', '#e74c3c', '#8e44ad', '#16a085', '#2980b9'];
const TYPE_COLORS = { CM: '#185FA5', TD: '#27ae60', TP: '#f39c12' };

// ─── Tooltip personnalisé ─────────────────────────────────────────────────────
const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-dropdown text-sm">
      <p className="font-semibold text-slate-700 mb-1">{label}</p>
      {payload.map((entry, i) => (
        <p key={i} style={{ color: entry.color }} className="text-xs">
          {entry.name} : <span className="font-bold">{Number(entry.value).toFixed(1)}h</span>
        </p>
      ))}
    </div>
  );
};

// ─── Toast ────────────────────────────────────────────────────────────────────
const Toast = ({ toast, onClose }) => !toast ? null : (
  <div className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl
    shadow-dropdown text-sm font-medium animate-fade-in
    ${toast.type === 'success'
      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
      : 'bg-red-50 text-red-800 border border-red-200'}`}>
    {toast.message}
    <button onClick={onClose}><X size={13} /></button>
  </div>
);

// ─── Bouton export avec spinner ───────────────────────────────────────────────
const ExportBtn = ({ onClick, loading, label, icon: Icon = FileDown, variant = 'secondary' }) => (
  <button
    onClick={onClick}
    disabled={loading}
    className={`btn-${variant} btn-sm`}
  >
    {loading ? <span className="spinner" /> : <Icon size={14} />}
    {label}
  </button>
);

// =============================================================================
// SECTION 1 — FICHE INDIVIDUELLE PDF
// =============================================================================
const SectionFicheIndividuelle = ({ enseignants, annees, showToast }) => {
  const [ensId,    setEnsId]    = useState('');
  const [anneeId,  setAnneeId]  = useState('');
  const [apercu,   setApercu]   = useState(null);
  const [apLoading,setApLoading]= useState(false);
  const [exLoading,setExLoading]= useState(false);

  // Initialiser avec l'année active
  useEffect(() => {
    const active = annees.find(a => a.active);
    if (active) setAnneeId(String(active.id));
  }, [annees]);

  // Charger l'aperçu quand les deux sélections sont faites
  useEffect(() => {
    if (!ensId || !anneeId) { setApercu(null); return; }
    const charger = async () => {
      setApLoading(true);
      try {
        const { data } = await enseignantsApi.getHeuresResume(ensId, { annee: anneeId });
        setApercu(data.data);
      } catch { setApercu(null); }
      finally { setApLoading(false); }
    };
    charger();
  }, [ensId, anneeId]);

  const handleExport = async () => {
    if (!ensId) return;
    setExLoading(true);
    try {
      await exports_.fichePDF(Number(ensId), anneeId ? { annee: Number(anneeId) } : {});
      showToast('Fiche PDF téléchargée.');
    } catch (err) { showToast(getErrorMessage(err), 'error'); }
    finally { setExLoading(false); }
  };

  const ens     = enseignants.find(e => String(e.id) === ensId);
  const resume  = apercu?.resume;
  const anneeL  = annees.find(a => String(a.id) === anneeId)?.libelle;

  return (
    <div className="card p-6 space-y-5">
      <SectionHeader
        titre="Fiche individuelle enseignant"
        sous="Générez le récapitulatif PDF personnel d'un enseignant"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="label">Enseignant</label>
          <select value={ensId} onChange={e => setEnsId(e.target.value)} className="input">
            <option value="">Sélectionner un enseignant…</option>
            {enseignants.map(e => (
              <option key={e.id} value={String(e.id)}>
                {e.prenom} {e.nom} — {e.nom_departement}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Année académique</label>
          <select value={anneeId} onChange={e => setAnneeId(e.target.value)} className="input">
            <option value="">Sélectionner une année…</option>
            {annees.map(a => (
              <option key={a.id} value={String(a.id)}>{a.libelle}{a.active ? ' ✓' : ''}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Aperçu */}
      {ensId && anneeId && (
        <div className="rounded-xl border-2 border-slate-100 overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-3 bg-slate-50 border-b border-slate-100">
            <Eye size={14} className="text-slate-500" />
            <span className="text-sm font-semibold text-slate-700">Aperçu — {ens?.prenom} {ens?.nom} — {anneeL}</span>
          </div>
          {apLoading ? (
            <LoadingSpinner message="Chargement de l'aperçu…" />
          ) : resume ? (
            <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label:'H. Brutes',           val: `${Number(resume.total_heures_brut||0).toFixed(1)}h`,  color:'text-slate-700'  },
                { label:'H. Équivalentes',      val: `${Number(resume.total_heures_equiv||0).toFixed(1)}h`, color:'text-blue-700'   },
                { label:'H. Complémentaires',  val: `${Number(resume.heures_complementaires||0).toFixed(1)}h`, color: Number(resume.heures_complementaires)>0?'text-red-600':'text-slate-500' },
                { label:'Montant',             val: `${Number(resume.montant_complementaires||0).toLocaleString('fr-FR')} FCFA`, color:Number(resume.montant_complementaires)>0?'text-emerald-700 font-bold':'text-slate-500' },
              ].map(({ label, val, color }) => (
                <div key={label} className="text-center p-3 bg-white rounded-xl border border-slate-100">
                  <p className={`text-sm font-bold ${color}`}>{val}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">{label}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 text-center text-sm text-slate-400">
              Aucune donnée pour cette combinaison.
            </div>
          )}
        </div>
      )}

      <div className="flex justify-end">
        <ExportBtn
          onClick={handleExport}
          loading={exLoading}
          label="Télécharger PDF"
          variant="primary"
        />
      </div>
    </div>
  );
};

// =============================================================================
// SECTION 2 — ÉTAT GLOBAL
// =============================================================================
const SectionEtatGlobal = ({ annees, departements, showToast }) => {
  const [anneeId,   setAnneeId]   = useState('');
  const [deptId,    setDeptId]    = useState('');
  const [lignes,    setLignes]    = useState([]);
  const [totaux,    setTotaux]    = useState(null);
  const [loading,   setLoading]   = useState(false);
  const [exLoading, setExLoading] = useState('');

  useEffect(() => {
    const active = annees.find(a => a.active);
    if (active) setAnneeId(String(active.id));
  }, [annees]);

  const charger = useCallback(async () => {
    if (!anneeId) return;
    setLoading(true);
    try {
      const params = { annee: anneeId };
      if (deptId) params.departement = deptId;
      const { data } = await statsApi.getEtatPaiement(params);
      setLignes(data.data?.lignes || []);
      setTotaux(data.data?.totaux || null);
    } catch { setLignes([]); }
    finally { setLoading(false); }
  }, [anneeId, deptId]);

  useEffect(() => { charger(); }, [charger]);

  const exporter = async (type) => {
    setExLoading(type);
    try {
      const params = {};
      if (anneeId) params.annee        = Number(anneeId);
      if (deptId)  params.departement  = Number(deptId);
      if (type === 'excel')   await exports_.etatExcel(params);
      if (type === 'pdf')     await exports_.comptabilitePDF(params);
      showToast(`Export ${type.toUpperCase()} téléchargé.`);
    } catch (err) { showToast(getErrorMessage(err), 'error'); }
    finally { setExLoading(''); }
  };

  const anneeL = annees.find(a => String(a.id) === anneeId)?.libelle;

  return (
    <div className="card p-6 space-y-5">
      <SectionHeader
        titre="État global des heures"
        sous="Récapitulatif de tous les enseignants par année et département"
      />

      {/* Filtres */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <label className="label">Année académique</label>
          <select value={anneeId} onChange={e => setAnneeId(e.target.value)} className="input">
            <option value="">Sélectionner…</option>
            {annees.map(a => (
              <option key={a.id} value={String(a.id)}>{a.libelle}{a.active?' ✓':''}</option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <label className="label">Département (optionnel)</label>
          <select value={deptId} onChange={e => setDeptId(e.target.value)} className="input">
            <option value="">Tous les départements</option>
            {departements.map(d => (
              <option key={d.id} value={String(d.id)}>{d.nom_departement}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Tableau de prévisualisation */}
      <div className="rounded-xl border border-slate-100 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Eye size={14} className="text-slate-500" />
            <span className="text-sm font-semibold text-slate-700">
              Prévisualisation {anneeL ? `— ${anneeL}` : ''} ({lignes.length} enseignant(s))
            </span>
          </div>
          <div className="flex gap-2">
            <ExportBtn onClick={() => exporter('excel')} loading={exLoading==='excel'} label="Excel" />
            <ExportBtn onClick={() => exporter('pdf')}   loading={exLoading==='pdf'}   label="PDF Comptabilité" variant="primary" />
          </div>
        </div>

        {loading ? <LoadingSpinner message="Chargement de l'état…" /> : lignes.length === 0 ? (
          <div className="text-center py-10 text-sm text-slate-400">
            Aucune donnée — sélectionnez une année.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Nom & Prénom</th><th>Grade</th><th>Dépt.</th>
                  <th className="text-right">H.CM</th><th className="text-right">H.TD</th><th className="text-right">H.TP</th>
                  <th className="text-right">H.Équiv</th><th className="text-right">H.Contrat</th>
                  <th className="text-right">H.Comp.</th><th className="text-right">Montant</th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((l, i) => (
                  <tr key={l.id_enseignant || i}>
                    <td>
                      <p className="text-sm font-semibold text-slate-800 whitespace-nowrap">{l.nom_complet}</p>
                      <p className="text-xs text-slate-400">{l.statut}</p>
                    </td>
                    <td className="text-xs text-slate-600">{l.grade?.replace('Maître de Conférences','MC').replace('Maître-Assistant','MA')}</td>
                    <td><span className="badge-slate text-[10px]">{l.code_departement}</span></td>
                    <td className="text-right text-sm">{Number(l.heures_cm||0).toFixed(1)}</td>
                    <td className="text-right text-sm">{Number(l.heures_td||0).toFixed(1)}</td>
                    <td className="text-right text-sm">{Number(l.heures_tp||0).toFixed(1)}</td>
                    <td className="text-right font-semibold" style={{ color:'#185FA5' }}>{Number(l.total_heures_equiv||0).toFixed(1)}h</td>
                    <td className="text-right text-sm text-slate-600">{l.heures_contrat}h</td>
                    <td className="text-right">
                      <span className={`font-bold text-sm ${Number(l.heures_complementaires)>0?'text-red-600':'text-slate-400'}`}>
                        {Number(l.heures_complementaires||0).toFixed(1)}h
                      </span>
                    </td>
                    <td className="text-right">
                      <span className={`font-bold text-sm ${Number(l.montant_arrondi)>0?'text-emerald-700':'text-slate-400'}`}>
                        {Number(l.montant_arrondi||0).toLocaleString('fr-FR')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              {/* Ligne totaux */}
              {totaux && (
                <tfoot>
                  <tr style={{ background:'#f39c1218' }}>
                    <td colSpan={6} className="font-bold text-slate-800 text-sm">
                      TOTAUX — {totaux.nb_enseignants} enseignant(s) / {totaux.nb_avec_complementaires} bénéficiaire(s)
                    </td>
                    <td className="text-right font-black" style={{ color:'#185FA5' }}>
                      {Number(totaux.total_heures_equiv||0).toFixed(1)}h
                    </td>
                    <td />
                    <td className="text-right font-bold text-red-600">
                      {Number(totaux.total_heures_complementaires||0).toFixed(1)}h
                    </td>
                    <td className="text-right font-black text-emerald-700">
                      {Number(totaux.total_montant_brut||0).toLocaleString('fr-FR')} FCFA
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

// =============================================================================
// SECTION 3 — STATISTIQUES ET GRAPHIQUES
// =============================================================================
const SectionStats = ({ annees }) => {
  const [anneeId,    setAnneeId]    = useState('');
  const [dashboard,  setDashboard]  = useState(null);
  const [loading,    setLoading]    = useState(false);

  useEffect(() => {
    const active = annees.find(a => a.active);
    if (active) setAnneeId(String(active.id));
  }, [annees]);

  const charger = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await statsApi.getDashboard();
      setDashboard(data.data);
    } catch { setDashboard(null); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  // Données pour les graphiques
  const dataBarDept = useMemo(() =>
    (dashboard?.repartition_departement || []).map(d => ({
      name:   d.code_departement || d.nom_departement?.substring(0,10),
      full:   d.nom_departement,
      heures: Number(d.total_heures || 0),
    })),
    [dashboard]
  );

  const dataPieType = useMemo(() => {
    const rep = dashboard?.repartition_type_heure || [];
    return ['CM', 'TD', 'TP'].map(type => {
      const found = rep.find(r => r.type_heure === type);
      return { name: type, value: Number(found?.total_heures || 0) };
    }).filter(d => d.value > 0);
  }, [dashboard]);

  const dataLine = useMemo(() =>
    (dashboard?.evolution_mensuelle || []).map(m => ({
      name:   m.periode_libelle,
      total:  Number(m.total_heures || 0),
      cm:     Number(m.cm || 0),
      td:     Number(m.td || 0),
      tp:     Number(m.tp || 0),
    })),
    [dashboard]
  );

  const anneeL = annees.find(a => String(a.id) === anneeId)?.libelle;

  return (
    <div className="card p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SectionHeader
          titre="Statistiques et graphiques"
          sous="Visualisation des données de l'année académique"
        />
        <select value={anneeId} onChange={e => { setAnneeId(e.target.value); charger(); }}
          className="input w-auto min-w-[150px] shrink-0">
          {annees.map(a => (
            <option key={a.id} value={String(a.id)}>{a.libelle}{a.active?' ✓':''}</option>
          ))}
        </select>
      </div>

      {loading ? <LoadingSpinner message="Chargement des statistiques…" /> : !dashboard ? (
        <div className="text-center py-10 text-sm text-slate-400">Aucune donnée disponible.</div>
      ) : (
        <div className="space-y-6">

          {/* Graphique 1 : Barres par département */}
          <div className="bg-slate-50 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <BarChart2 size={16} className="text-slate-500" />
              <h3 className="text-sm font-bold text-slate-700">Heures par département</h3>
            </div>
            {dataBarDept.length === 0
              ? <p className="text-sm text-slate-400 text-center py-6">Pas encore de données</p>
              : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={dataBarDept} margin={{ top: 4, right: 8, left: -20, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }}
                      tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }}
                      tickLine={false} axisLine={false}
                      tickFormatter={v => `${v}h`} />
                    <Tooltip
                      formatter={(val, name, props) => [`${val}h`, props.payload.full || 'Heures']}
                      contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                    />
                    <Bar dataKey="heures" name="Heures" radius={[6, 6, 0, 0]}>
                      {dataBarDept.map((_, idx) => (
                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )
            }
          </div>

          {/* Graphiques 2 et 3 côte à côte */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

            {/* Graphique 2 : Camembert CM/TD/TP */}
            <div className="bg-slate-50 rounded-xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <PieIcon size={16} className="text-slate-500" />
                <h3 className="text-sm font-bold text-slate-700">Répartition CM / TD / TP</h3>
              </div>
              {dataPieType.length === 0
                ? <p className="text-sm text-slate-400 text-center py-6">Pas encore de données</p>
                : (
                  <>
                    <ResponsiveContainer width="100%" height={190}>
                      <PieChart>
                        <Pie
                          data={dataPieType}
                          cx="50%" cy="50%"
                          innerRadius={52} outerRadius={78}
                          paddingAngle={4}
                          dataKey="value"
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                          labelLine={false}
                        >
                          {dataPieType.map(entry => (
                            <Cell key={entry.name} fill={TYPE_COLORS[entry.name] || '#94a3b8'} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v) => [`${v.toFixed(1)}h`, 'Heures']} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex justify-center gap-4 mt-1">
                      {dataPieType.map(d => (
                        <span key={d.name} className="flex items-center gap-1.5 text-xs text-slate-600">
                          <span className="w-3 h-3 rounded-sm" style={{ background: TYPE_COLORS[d.name] }} />
                          {d.name} — {d.value.toFixed(1)}h
                        </span>
                      ))}
                    </div>
                  </>
                )
              }
            </div>

            {/* Graphique 3 : LineChart évolution mensuelle */}
            <div className="bg-slate-50 rounded-xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp size={16} className="text-slate-500" />
                <h3 className="text-sm font-bold text-slate-700">Évolution sur 12 mois</h3>
              </div>
              {dataLine.length === 0
                ? <p className="text-sm text-slate-400 text-center py-6">Pas encore de données</p>
                : (
                  <>
                    <ResponsiveContainer width="100%" height={190}>
                      <LineChart data={dataLine} margin={{ top: 4, right: 8, left: -20, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name"
                          tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} axisLine={false}
                          interval="preserveStartEnd"
                        />
                        <YAxis tick={{ fontSize: 9, fill: '#94a3b8' }}
                          tickLine={false} axisLine={false} tickFormatter={v => `${v}h`} />
                        <Tooltip content={<CustomTooltip />} />
                        <Line type="monotone" dataKey="cm" name="CM" stroke="#185FA5" strokeWidth={2}
                          dot={false} activeDot={{ r: 4 }} />
                        <Line type="monotone" dataKey="td" name="TD" stroke="#27ae60" strokeWidth={2}
                          dot={false} activeDot={{ r: 4 }} />
                        <Line type="monotone" dataKey="tp" name="TP" stroke="#f39c12" strokeWidth={2}
                          dot={false} activeDot={{ r: 4 }} />
                      </LineChart>
                    </ResponsiveContainer>
                    <div className="flex justify-center gap-4 mt-1">
                      {[['CM','#185FA5'],['TD','#27ae60'],['TP','#f39c12']].map(([l, c]) => (
                        <span key={l} className="flex items-center gap-1 text-xs text-slate-500">
                          <span className="w-3 h-1.5 rounded-full" style={{ background: c }} />{l}
                        </span>
                      ))}
                    </div>
                  </>
                )
              }
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// =============================================================================
// SECTION 4 — JOURNAL DES ACTIONS (admin seulement)
// =============================================================================
const ACTION_LABELS = {
  CREATE_HEURE: 'Création heure',   UPDATE_HEURE: 'Modif. heure',
  DELETE_HEURE: 'Suppression heure',CREATE_USER:  'Création user',
  UPDATE_USER:  'Modif. user',      DEACTIVATE_USER:'Désactivation',
  RESET_PASSWORD:'Reset mdp',       LOGIN:         'Connexion',
  SET_ANNEE_ACTIVE:'Activation année', UPDATE_COEFFICIENTS:'Modif. coeffs',
  EXPORT_PDF:'Export PDF',          EXPORT_EXCEL:'Export Excel',
};
const ACTION_COLORS = {
  CREATE_HEURE:'bg-emerald-100 text-emerald-700', UPDATE_HEURE:'bg-blue-100 text-blue-700',
  DELETE_HEURE:'bg-red-100 text-red-700',          CREATE_USER:'bg-violet-100 text-violet-700',
  RESET_PASSWORD:'bg-amber-100 text-amber-700',    LOGIN:'bg-slate-100 text-slate-600',
  DEACTIVATE_USER:'bg-red-100 text-red-700',
};

const SectionJournal = ({ showToast }) => {
  const [logs,         setLogs]         = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [total,        setTotal]        = useState(0);
  const [page,         setPage]         = useState(1);
  const [filterAction, setFilterAction] = useState('');
  const [filterDebut,  setFilterDebut]  = useState('');
  const [filterFin,    setFilterFin]    = useState('');
  const [exLoading,    setExLoading]    = useState(false);

  const LIMIT = 20;

  const charger = useCallback(async (pg = 1) => {
    setLoading(true);
    try {
      const params = { page: pg, limit: LIMIT };
      if (filterAction) params.action = filterAction;
      const { data } = await usersApi.getLogs(params);
      setLogs(data.data || []);
      setTotal(data.pagination?.total || 0);
    } catch { setLogs([]); }
    finally { setLoading(false); }
  }, [filterAction]);

  useEffect(() => { setPage(1); charger(1); }, [filterAction]);

  const totalPages = Math.ceil(total / LIMIT);

  // Export logs en CSV (côté client — pas d'endpoint dédié)
  const exportLogsCSV = () => {
    if (logs.length === 0) return;
    const headers = ['Date', 'Utilisateur', 'Rôle', 'Action', 'Ressource', 'Ressource ID', 'IP'];
    const rows    = logs.map(l => [
      new Date(l.created_at).toLocaleString('fr-FR'),
      l.utilisateur_nom || 'Système',
      l.utilisateur_role || '',
      l.action,
      l.ressource,
      l.ressource_id || '',
      l.ip_address || '',
    ]);
    const csv  = [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `journal_actions_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Journal exporté en CSV.');
  };

  return (
    <div className="card p-6 space-y-5">
      <SectionHeader
        titre="Journal des actions"
        sous="Audit trail — toutes les actions importantes enregistrées"
        action={
          <button onClick={exportLogsCSV} disabled={exLoading || logs.length === 0}
            className="btn-secondary btn-sm">
            {exLoading ? <span className="spinner"/> : <FileDown size={14}/>}
            Export CSV
          </button>
        }
      />

      {/* Filtres */}
      <div className="flex flex-col sm:flex-row gap-3">
        <select value={filterAction} onChange={e => setFilterAction(e.target.value)}
          className="input flex-1 min-w-0">
          <option value="">Toutes les actions</option>
          {Object.entries(ACTION_LABELS).map(([val, label]) => (
            <option key={val} value={val}>{label}</option>
          ))}
        </select>
        <input type="date" value={filterDebut} onChange={e => setFilterDebut(e.target.value)}
          className="input w-auto" placeholder="Date début" />
        <input type="date" value={filterFin} onChange={e => setFilterFin(e.target.value)}
          className="input w-auto" placeholder="Date fin" />
        {(filterAction || filterDebut || filterFin) && (
          <button onClick={() => { setFilterAction(''); setFilterDebut(''); setFilterFin(''); }}
            className="btn-ghost btn-sm whitespace-nowrap">
            <X size={13}/> Réinitialiser
          </button>
        )}
      </div>

      {/* Tableau */}
      <div className="rounded-xl border border-slate-100 overflow-hidden">
        {loading ? <LoadingSpinner message="Chargement du journal…" /> : logs.length === 0 ? (
          <div className="flex flex-col items-center py-12 gap-2">
            <Clock size={28} className="text-slate-300"/>
            <p className="text-sm text-slate-400">Aucune entrée de journal</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Date & Heure</th><th>Utilisateur</th>
                  <th>Action</th><th>Ressource</th><th>Détails</th><th>IP</th>
                </tr>
              </thead>
              <tbody>
                {logs.map(l => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap text-xs text-slate-600">
                      {new Date(l.created_at).toLocaleString('fr-FR')}
                    </td>
                    <td>
                      <p className="text-sm font-semibold text-slate-800 whitespace-nowrap">
                        {l.utilisateur_nom || '—'}
                      </p>
                      <span className="badge-slate text-[10px]">{l.utilisateur_role || 'système'}</span>
                    </td>
                    <td>
                      <span className={`badge text-[11px] font-semibold
                        ${ACTION_COLORS[l.action] || 'bg-slate-100 text-slate-600'}`}>
                        {ACTION_LABELS[l.action] || l.action}
                      </span>
                    </td>
                    <td>
                      <span className="text-xs text-slate-600 font-mono">{l.ressource}</span>
                      {l.ressource_id && (
                        <span className="text-xs text-slate-400 ml-1">#{l.ressource_id}</span>
                      )}
                    </td>
                    <td className="max-w-[200px]">
                      {l.details ? (
                        <code className="text-[10px] text-slate-500 bg-slate-50 px-1.5 py-0.5 rounded
                          block truncate" title={
                            typeof l.details === 'string'
                              ? l.details
                              : JSON.stringify(l.details)
                          }>
                          {typeof l.details === 'string'
                            ? l.details.substring(0, 60)
                            : JSON.stringify(l.details).substring(0, 60)}
                          {(JSON.stringify(l.details||'').length > 60) ? '…' : ''}
                        </code>
                      ) : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="text-xs text-slate-400 font-mono whitespace-nowrap">
                      {l.ip_address || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination journal */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
            <p className="text-xs text-slate-500">Page {page} / {totalPages} — {total} entrée(s)</p>
            <div className="flex gap-1">
              <button onClick={() => { const p = page-1; setPage(p); charger(p); }}
                disabled={page===1} className="btn-secondary btn-sm disabled:opacity-40">‹</button>
              <button onClick={() => { const p = page+1; setPage(p); charger(p); }}
                disabled={page===totalPages} className="btn-secondary btn-sm disabled:opacity-40">›</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// =============================================================================
// PAGE PRINCIPALE
// =============================================================================
const ExportsPage = () => {
  const { isAdmin } = useAuth();

  const [enseignants,  setEnseignants]  = useState([]);
  const [annees,       setAnnees]       = useState([]);
  const [departements, setDepartements] = useState([]);
  const [initLoading,  setInitLoading]  = useState(true);
  const [toast,        setToast]        = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    const init = async () => {
      try {
        const [ensRes, annRes, deptRes] = await Promise.all([
          enseignantsApi.getAll(),
          anneesApi.getAll(),
          deptApi.getAll(),
        ]);
        setEnseignants(ensRes.data.data || []);
        setAnnees(annRes.data.data || []);
        setDepartements(deptRes.data.data || []);
      } catch { /* silencieux */ }
      finally { setInitLoading(false); }
    };
    init();
  }, []);

  if (initLoading) return <LoadingSpinner message="Chargement des exports…" className="py-24" />;

  return (
    <div className="space-y-6 animate-fade-in">
      <Toast toast={toast} onClose={() => setToast(null)} />

      {/* En-tête */}
      <div>
        <h1 className="text-xl font-bold text-slate-800">Exports & Rapports</h1>
        <p className="text-sm text-slate-400 mt-0.5">
          Génération des documents PDF, Excel et visualisation des statistiques
        </p>
      </div>

      {/* Section 1 */}
      <SectionFicheIndividuelle
        enseignants={enseignants}
        annees={annees}
        showToast={showToast}
      />

      {/* Section 2 */}
      <SectionEtatGlobal
        annees={annees}
        departements={departements}
        showToast={showToast}
      />

      {/* Section 3 */}
      <SectionStats annees={annees} />

      {/* Section 4 — admin uniquement */}
      {isAdmin && <SectionJournal showToast={showToast} />}
    </div>
  );
};

export default ExportsPage;