// frontend/src/pages/DashboardPage.jsx

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from 'recharts';
import {
  Users, GraduationCap, Clock, TrendingUp, FileDown,
  Plus, AlertTriangle, ArrowRight, Award, BookOpen,
} from 'lucide-react';

import { useAuth } from '../context/AuthContext';
import { stats, heures as heuresApi, exports_, getErrorMessage } from '../services/api';
import {
  MetricCard, DataTable, LoadingSpinner, ErrorState,
  ProgressBar, SectionHeader,
} from '../components/UI';

// ─────────────────────────────────────────────────────────────────────────────
const CHART_COLORS = ['#185FA5', '#27ae60', '#f39c12', '#e74c3c', '#8e44ad', '#16a085'];

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-dropdown text-sm">
      <p className="font-semibold text-slate-700 mb-1">{label}</p>
      {payload.map((entry, i) => (
        <p key={i} style={{ color: entry.color }} className="text-xs">
          {entry.name} : <span className="font-bold">{entry.value}h</span>
        </p>
      ))}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// DASHBOARD ADMIN / RH
// ─────────────────────────────────────────────────────────────────────────────
const DashboardAdminRH = () => {
  const navigate = useNavigate();
  const [data,          setData]          = useState(null);
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState(null);
  const [exportLoading, setExportLoading] = useState('');

  const charger = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await stats.getDashboard();
      setData(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  const exporter = async (type, fn) => {
    setExportLoading(type);
    try { await fn(); } catch { /* silencieux */ }
    finally { setExportLoading(''); }
  };

  if (loading) return <LoadingSpinner message="Chargement du tableau de bord…" className="py-24" />;
  if (error)   return <ErrorState message={error} onRetry={charger} />;
  if (!data)   return null;

  const {
    kpi, annee_active,
    enseignants_en_depassement,
    evolution_mensuelle,
    repartition_filiere,
    dernieres_saisies,
    synthese_financiere,
  } = data;

  const pieData = repartition_filiere.map(f => ({
    name: f.filiere, value: Number(f.total_heures),
  }));

  const colsDepassement = [
    { key: 'nom_complet',             label: 'Enseignant' },
    { key: 'nom_departement',         label: 'Dépt.',
      render: (v) => <span className="badge-slate">{v}</span> },
    { key: 'heures_complementaires',  label: 'H.Comp.', align: 'center',
      render: (v) => <span className="font-bold text-red-600">{Number(v).toFixed(1)}h</span> },
    { key: 'montant_complementaires', label: 'Montant', align: 'right',
      render: (v) => (
        <span className="font-bold text-slate-800">
          {Number(v).toLocaleString('fr-FR')} FCFA
        </span>
      )},
  ];

  const colsSaisies = [
    { key: 'date_cours',    label: 'Date',
      render: (v) => new Date(v).toLocaleDateString('fr-FR') },
    { key: 'enseignant_nom',label: 'Enseignant' },
    { key: 'intitule_cours',label: 'Matière',
      render: (v) => <span className="truncate block max-w-[160px]" title={v}>{v}</span> },
    { key: 'type_heure',    label: 'Type', align: 'center',
      render: (v) => (
        <span className={`badge font-bold text-white
          ${v==='CM'?'bg-blue-600':v==='TD'?'bg-emerald-600':'bg-amber-500'}`}>{v}</span>
      )},
    { key: 'duree', label: 'Durée', align: 'center',
      render: (v) => `${Number(v)}h` },
  ];

  return (
    <div className="space-y-6 animate-fade-in">

      {/* En-tête + actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Tableau de bord</h1>
          {annee_active && (
            <p className="text-sm text-slate-400 mt-0.5">
              Année active :
              <span className="font-semibold text-slate-600 ml-1">{annee_active.libelle}</span>
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => navigate('/heures/saisie')} className="btn-primary btn-sm">
            <Plus size={14} /> Saisir des heures
          </button>
          <button
            onClick={() => exporter('excel', exports_.etatExcel)}
            disabled={!!exportLoading}
            className="btn-secondary btn-sm"
          >
            {exportLoading==='excel' ? <span className="spinner"/> : <FileDown size={14}/>}
            Excel
          </button>
          <button
            onClick={() => exporter('pdf', exports_.comptabilitePDF)}
            disabled={!!exportLoading}
            className="btn-secondary btn-sm"
          >
            {exportLoading==='pdf' ? <span className="spinner"/> : <FileDown size={14}/>}
            PDF
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard titre="Total enseignants" valeur={kpi.total_enseignants}
          icon={Users} couleur="blue"
          sous={`${kpi.total_permanents} perm. · ${kpi.total_vacataires} vac.`}
          className="delay-100" />
        <MetricCard titre="Matières" valeur={kpi.total_matieres}
          icon={BookOpen} couleur="green" className="delay-150" />
        <MetricCard titre="Heures ce mois" valeur={`${kpi.heures_ce_mois}h`}
          icon={Clock} couleur="amber"
          sous={`${kpi.seances_ce_mois} séance(s)`} className="delay-200" />
        <MetricCard titre="Montant complémentaires"
          valeur={`${Number(synthese_financiere.total_montant_brut).toLocaleString('fr-FR')} F`}
          icon={TrendingUp}
          couleur={kpi.enseignants_en_depassement > 0 ? 'red' : 'green'}
          sous={`${kpi.enseignants_en_depassement} bénéficiaire(s)`}
          className="delay-300" />
      </div>

      {/* Graphiques */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Barres évolution mensuelle */}
        <div className="card p-5 lg:col-span-2">
          <SectionHeader titre="Évolution mensuelle" sous="12 derniers mois — CM / TD / TP" />
          {evolution_mensuelle.length === 0
            ? <p className="text-sm text-slate-400 text-center py-8">Pas encore de données</p>
            : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={evolution_mensuelle}
                  margin={{ top: 4, right: 8, left: -20, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="periode_libelle"
                    tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 9, fill: '#94a3b8' }}
                    tickLine={false} axisLine={false} tickFormatter={v => `${v}h`} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="cm" name="CM" stackId="a" fill="#185FA5" />
                  <Bar dataKey="td" name="TD" stackId="a" fill="#27ae60" />
                  <Bar dataKey="tp" name="TP" stackId="a" fill="#f39c12" radius={[3,3,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            )
          }
          <div className="flex gap-4 mt-2 justify-center">
            {[['CM','#185FA5'],['TD','#27ae60'],['TP','#f39c12']].map(([l,c]) => (
              <span key={l} className="flex items-center gap-1.5 text-xs text-slate-500">
                <span className="w-3 h-3 rounded-sm" style={{ background: c }} />{l}
              </span>
            ))}
          </div>
        </div>

        {/* Camembert filières */}
        <div className="card p-5">
          <SectionHeader titre="Par filière" />
          {pieData.length === 0
            ? <p className="text-sm text-slate-400 text-center py-8">Pas encore de données</p>
            : (
              <>
                <ResponsiveContainer width="100%" height={170}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%"
                      innerRadius={48} outerRadius={72}
                      paddingAngle={3} dataKey="value">
                      {pieData.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => [`${v}h`, 'Heures']} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-1 mt-1">
                  {pieData.slice(0,5).map((f, i) => (
                    <div key={f.name}
                      className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 text-slate-600 truncate">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                        {f.name}
                      </span>
                      <span className="font-semibold text-slate-700 ml-2 shrink-0">{f.value}h</span>
                    </div>
                  ))}
                </div>
              </>
            )
          }
        </div>
      </div>

      {/* Enseignants en dépassement */}
      {enseignants_en_depassement.length > 0 && (
        <div className="card p-5">
          <SectionHeader
            titre="Enseignants en dépassement"
            sous={`${enseignants_en_depassement.length} enseignant(s) avec heures complémentaires`}
            action={
              <button onClick={() => navigate('/enseignants')}
                className="btn-ghost btn-sm" style={{ color: '#185FA5' }}>
                Voir tout <ArrowRight size={13} />
              </button>
            }
          />
          <div className="flex items-center gap-2 mb-3 p-3 bg-red-50 rounded-xl border border-red-100">
            <AlertTriangle size={14} className="text-red-500 shrink-0" />
            <p className="text-xs text-red-700">
              Total à payer :
              <span className="font-bold ml-1">
                {Number(synthese_financiere.total_montant_brut).toLocaleString('fr-FR')} FCFA
              </span>
            </p>
          </div>
          <DataTable
            colonnes={colsDepassement}
            lignes={enseignants_en_depassement}
            onRowClick={(row) => navigate(`/enseignants/${row.id_enseignant}`)}
          />
        </div>
      )}

      {/* Dernières saisies */}
      <div className="card p-5">
        <SectionHeader
          titre="Dernières saisies"
          sous="5 séances les plus récentes"
          action={
            <button onClick={() => navigate('/heures')}
              className="btn-ghost btn-sm" style={{ color: '#185FA5' }}>
              Voir tout <ArrowRight size={13} />
            </button>
          }
        />
        <DataTable colonnes={colsSaisies} lignes={dernieres_saisies} />
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// DASHBOARD ENSEIGNANT
// ─────────────────────────────────────────────────────────────────────────────
const DashboardEnseignant = () => {
  const { user }  = useAuth();
  const navigate  = useNavigate();

  const [resume,        setResume]        = useState(null);
  const [seances,       setSeances]       = useState([]);
  const [enseignantId,  setEnseignantId]  = useState(null);
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState(null);
  const [exportLoading, setExportLoading] = useState(false);

  const charger = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [statsRes, seancesRes] = await Promise.all([
        heuresApi.getStatsByEnseignant(),
        heuresApi.getAll({ limit: 10, page: 1 }),
      ]);
      setResume(statsRes.data.data?.[0] || null);
      setSeances(seancesRes.data.data || []);

      // Extraire l'id enseignant depuis les séances si disponible
      const premiereid = seancesRes.data.data?.[0]?.id_enseignant;
      if (premiereid) setEnseignantId(premiereid);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  const handlePDF = async () => {
    if (!enseignantId) return;
    setExportLoading(true);
    try { await exports_.fichePDF(enseignantId); } catch { /**/ }
    finally { setExportLoading(false); }
  };

  if (loading) return <LoadingSpinner message="Chargement de votre espace…" className="py-24" />;
  if (error)   return <ErrorState message={error} onRetry={charger} />;

  const heuresContrat = Number(resume?.heures_contrat || 0);
  const heuresEquiv   = Number(resume?.total_heures_equiv || 0);
  const heuresComp    = Number(resume?.heures_complementaires || 0);
  const montant       = Number(resume?.montant_complementaires || 0);

  const colsSeances = [
    { key: 'date_cours',      label: 'Date',
      render: (v) => new Date(v).toLocaleDateString('fr-FR') },
    { key: 'matiere_intitule',label: 'Matière',
      render: (v) => <span className="block truncate max-w-[180px]" title={v}>{v}</span> },
    { key: 'type_heure',      label: 'Type', align: 'center',
      render: (v) => (
        <span className={`badge font-bold text-white
          ${v==='CM'?'bg-blue-600':v==='TD'?'bg-emerald-600':'bg-amber-500'}`}>{v}</span>
      )},
    { key: 'duree', label: 'Durée', align: 'center',
      render: (v) => `${Number(v)}h` },
    { key: 'salle', label: 'Salle', render: (v) => v || '—' },
  ];

  return (
    <div className="space-y-6 animate-fade-in">

      {/* En-tête */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-800">
            Bonjour, {user?.nom_complet?.split(' ')[0]} 👋
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Votre récapitulatif d'heures pour l'année en cours
          </p>
        </div>
        <button
          onClick={handlePDF}
          disabled={exportLoading || !enseignantId}
          className="btn-primary btn-sm shrink-0"
        >
          {exportLoading ? <span className="spinner"/> : <FileDown size={14}/>}
          Ma fiche PDF
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard titre="H. Brutes" valeur={`${Number(resume?.total_heures_brut||0).toFixed(1)}h`}
          icon={Clock} couleur="blue" className="delay-100" />
        <MetricCard titre="H. Équivalentes" valeur={`${heuresEquiv.toFixed(1)}h`}
          icon={TrendingUp} couleur="green"
          sous="CM×1.5 · TD×1.0 · TP×0.75" className="delay-150" />
        <MetricCard titre="H. Contrat" valeur={`${heuresContrat}h`}
          icon={Award} couleur="slate" className="delay-200" />
        <MetricCard titre="H. Complémentaires" valeur={`${heuresComp.toFixed(1)}h`}
          icon={TrendingUp} couleur={heuresComp > 0 ? 'amber' : 'slate'}
          sous={heuresComp > 0 ? `${montant.toLocaleString('fr-FR')} FCFA` : 'Pas de dépassement'}
          className="delay-300" />
      </div>

      {/* Barre de progression */}
      <div className="card p-6">
        <SectionHeader
          titre="Progression du contrat"
          sous="Heures équivalentes réalisées vs quota contractuel"
        />
        {heuresContrat > 0 ? (
          <div className="space-y-4">
            <ProgressBar valeur={heuresEquiv} max={heuresContrat} hauteur={12} />
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'Heures normales',        val: `${Number(resume?.heures_normales||0).toFixed(1)}h`, color: 'text-emerald-600' },
                { label: 'Complémentaires',         val: `${heuresComp.toFixed(1)}h`,                        color: heuresComp>0?'text-red-600':'text-slate-500' },
                { label: 'Montant estimé',          val: `${montant.toLocaleString('fr-FR')} FCFA`,           color: montant>0?'text-amber-600 font-bold':'text-slate-500' },
              ].map(({ label, val, color }) => (
                <div key={label} className="text-center p-3 bg-slate-50 rounded-xl">
                  <p className={`text-base font-bold ${color}`}>{val}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{label}</p>
                </div>
              ))}
            </div>
            {/* Détail par type */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { type:'CM', val:resume?.heures_cm, coeff:1.5,  bg:'#185FA5' },
                { type:'TD', val:resume?.heures_td, coeff:1.0,  bg:'#27ae60' },
                { type:'TP', val:resume?.heures_tp, coeff:0.75, bg:'#f39c12' },
              ].map(({ type, val, coeff, bg }) => (
                <div key={type}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="w-7 h-7 rounded-md flex items-center justify-center text-xs font-bold text-white shrink-0"
                    style={{ background: bg }}>{type}</span>
                  <div>
                    <p className="text-xs font-bold text-slate-700">{Number(val||0).toFixed(1)}h</p>
                    <p className="text-[10px] text-slate-400">×{coeff}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="p-4 bg-slate-50 rounded-xl text-center">
            <p className="text-sm text-slate-500">Vacataire — toutes les heures sont complémentaires.</p>
            <p className="text-xl font-bold mt-1" style={{ color: '#185FA5' }}>
              {heuresEquiv.toFixed(1)}h équivalentes
            </p>
          </div>
        )}
      </div>

      {/* Dernières séances */}
      <div className="card p-5">
        <SectionHeader
          titre="Mes dernières séances"
          sous="10 séances les plus récentes"
          action={
            <button onClick={() => navigate('/mes-heures')}
              className="btn-ghost btn-sm" style={{ color: '#185FA5' }}>
              Voir tout <ArrowRight size={13} />
            </button>
          }
        />
        <DataTable
          colonnes={colsSeances} lignes={seances}
          emptyMessage="Aucune séance enregistrée pour cette année."
        />
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// EXPORT PRINCIPAL
// ─────────────────────────────────────────────────────────────────────────────
const DashboardPage = () => {
  const { user } = useAuth();
  return user?.role === 'enseignant' ? <DashboardEnseignant /> : <DashboardAdminRH />;
};

export default DashboardPage;
