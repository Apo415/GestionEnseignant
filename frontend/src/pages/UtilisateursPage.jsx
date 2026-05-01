// frontend/src/pages/UtilisateursPage.jsx

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus, RefreshCw, UserX, UserCheck, Copy, Check,
  Eye, EyeOff, AlertCircle, Save, X,
} from 'lucide-react';
import {
  utilisateurs as usersApi,
  enseignants as enseignantsApi,
  getErrorMessage,
} from '../services/api';
import Modal         from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { SearchInput, Badge, DataTable, LoadingSpinner, ErrorMessage } from '../components/common';
import { useToast } from '../hooks/useApi';
import { matchesCreationDateRange } from '../utils/dateCreationFilter';

// ─── Badges ───────────────────────────────────────────────────────────────────
const ROLE_LABELS  = { admin: 'Admin', rh: 'RH', enseignant: 'Enseignant' };
const ROLE_PRESETS = { admin: 'admin', rh: 'rh', enseignant: 'enseignant' };

const RoleBadge   = ({ role })  => <Badge texte={ROLE_LABELS[role] || role} preset={ROLE_PRESETS[role] || 'default'} />;
const StatutBadge = ({ actif }) => <Badge texte={actif ? 'Actif' : 'Inactif'} preset={actif ? 'actif' : 'inactif'} />;

// ─── Formulaire création ──────────────────────────────────────────────────────
const FORM_VIDE = { login:'', mot_de_passe:'', role:'enseignant', nom_complet:'', email:'', id_enseignant:'' };

const CreateUserModal = ({ open, onClose, enseignants, onSuccess }) => {
  const [form, setForm]           = useState(FORM_VIDE);
  const [showPwd, setShowPwd]     = useState(false);
  const [errors, setErrors]       = useState({});
  const [loading, setLoading]     = useState(false);
  const [apiError, setApiError]   = useState('');

  useEffect(() => { if (open) { setForm(FORM_VIDE); setErrors({}); setApiError(''); } }, [open]);

  const ch = (e) => {
    const { name, value } = e.target;
    setForm(p => ({ ...p, [name]: value }));
    if (errors[name]) setErrors(p => ({ ...p, [name]: '' }));
    if (apiError) setApiError('');
  };

  const valider = () => {
    const e = {};
    if (!form.login.trim() || form.login.length < 3) e.login = 'Login : 3 caractères minimum.';
    if (!form.mot_de_passe || form.mot_de_passe.length < 8) e.mot_de_passe = 'Mot de passe : 8 caractères minimum.';
    if (!form.nom_complet.trim()) e.nom_complet = 'Le nom complet est obligatoire.';
    if (!form.email.includes('@'))  e.email = 'Email invalide.';
    if (form.role === 'enseignant' && !form.id_enseignant) e.id_enseignant = 'Sélectionnez l\'enseignant à lier.';
    return e;
  };

  const handleSubmit = async () => {
    const errs = valider();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    setLoading(true); setApiError('');
    try {
      const payload = { login: form.login.trim(), mot_de_passe: form.mot_de_passe, role: form.role, nom_complet: form.nom_complet.trim(), email: form.email.trim() };
      if (form.role === 'enseignant' && form.id_enseignant) payload.id_enseignant = Number(form.id_enseignant);
      const res = await usersApi.create(payload);
      onSuccess(res.data.data);
    } catch (err) { setApiError(getErrorMessage(err)); }
    finally { setLoading(false); }
  };

  const sansCpte = useMemo(() => enseignants.filter(e => !e.id_utilisateur), [enseignants]);

  const Err = ({ name }) => errors[name]
    ? <p className="flex items-center gap-1 text-xs text-red-500 mt-1"><AlertCircle size={10}/>{errors[name]}</p>
    : null;

  return (
    <Modal open={open} onClose={onClose} titre="Créer un compte utilisateur" taille="md"
      footer={
        <>
          <button onClick={onClose} className="btn-secondary" disabled={loading}>Annuler</button>
          <button onClick={handleSubmit} disabled={loading} className="btn-primary">
            {loading ? <><span className="spinner"/>Création…</> : <><Save size={14}/>Créer</>}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {apiError && <ErrorMessage message={apiError} />}

        <div>
          <label className="label">Login <span className="text-red-500">*</span></label>
          <input name="login" type="text" value={form.login} onChange={ch}
            placeholder="prenom.nom" autoComplete="off"
            className={`input ${errors.login ? 'input-error' : ''}`} />
          <Err name="login" />
        </div>

        <div>
          <label className="label">Mot de passe temporaire <span className="text-red-500">*</span></label>
          <div className="relative">
            <input name="mot_de_passe" type={showPwd ? 'text' : 'password'}
              value={form.mot_de_passe} onChange={ch} placeholder="8 caractères minimum"
              className={`input pr-10 ${errors.mot_de_passe ? 'input-error' : ''}`} />
            <button type="button" tabIndex={-1}
              onClick={() => setShowPwd(p => !p)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              {showPwd ? <EyeOff size={14}/> : <Eye size={14}/>}
            </button>
          </div>
          <Err name="mot_de_passe" />
        </div>

        <div>
          <label className="label">Nom complet <span className="text-red-500">*</span></label>
          <input name="nom_complet" type="text" value={form.nom_complet} onChange={ch}
            placeholder="Prénom NOM" className={`input ${errors.nom_complet ? 'input-error' : ''}`} />
          <Err name="nom_complet" />
        </div>

        <div>
          <label className="label">Email <span className="text-red-500">*</span></label>
          <input name="email" type="email" value={form.email} onChange={ch}
            placeholder="adresse@etablissement.ci" className={`input ${errors.email ? 'input-error' : ''}`} />
          <Err name="email" />
        </div>

        <div>
          <label className="label">Rôle <span className="text-red-500">*</span></label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { val:'admin',      label:'Admin',      color:'#ef4444' },
              { val:'rh',         label:'RH',         color:'#f97316' },
              { val:'enseignant', label:'Enseignant', color:'#185FA5' },
            ].map(({ val, label, color }) => {
              const sel = form.role === val;
              return (
                <button key={val} type="button"
                  onClick={() => setForm(p => ({ ...p, role: val, id_enseignant: '' }))}
                  className={`px-3 py-2.5 rounded-xl border-2 text-sm font-semibold transition-all
                    ${sel ? '' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}
                  style={sel ? { borderColor: color, background: `${color}12`, color } : {}}>
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {form.role === 'enseignant' && (
          <div>
            <label className="label">Enseignant à lier <span className="text-red-500">*</span></label>
            <select name="id_enseignant" value={form.id_enseignant} onChange={ch}
              className={`input ${errors.id_enseignant ? 'input-error' : ''}`}>
              <option value="">Sélectionner un enseignant…</option>
              {sansCpte.map(e => (
                <option key={e.id} value={String(e.id)}>{e.prenom} {e.nom} — {e.nom_departement}</option>
              ))}
              {sansCpte.length === 0 && <option disabled>Tous ont déjà un compte</option>}
            </select>
            <Err name="id_enseignant" />
            <p className="text-[10px] text-slate-400 mt-1">Seuls les enseignants sans compte sont listés.</p>
          </div>
        )}
      </div>
    </Modal>
  );
};

// ─── Modal affichage mdp réinitialisé ─────────────────────────────────────────
const MdpResetModal = ({ open, data, onClose }) => {
  const [copied, setCopied] = useState(false);

  const copier = async () => {
    try { await navigator.clipboard.writeText(data?.mot_de_passe_temp || ''); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { /**/ }
  };

  return (
    <Modal open={open} onClose={onClose} titre="Mot de passe réinitialisé" taille="sm"
      footer={<button onClick={onClose} className="btn-primary w-full justify-center">J'ai noté le mot de passe</button>}>
      <div className="space-y-4 text-center">
        <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center mx-auto">
          <RefreshCw size={20} className="text-emerald-500" />
        </div>
        <p className="text-sm text-slate-600">
          Mot de passe pour <strong>{data?.nom_complet}</strong>{' '}
          (<code className="text-xs bg-slate-100 px-1 rounded">{data?.login}</code>)
        </p>
        <div className="relative bg-slate-50 rounded-xl p-4 border-2 border-dashed border-slate-200">
          <p className="text-xl font-mono font-bold text-slate-800 tracking-widest">{data?.mot_de_passe_temp}</p>
          <button onClick={copier}
            className={`absolute top-2 right-2 p-1.5 rounded-lg transition-all text-xs font-semibold flex items-center gap-1
              ${copied ? 'bg-emerald-100 text-emerald-700' : 'bg-white text-slate-500 hover:bg-slate-100 border border-slate-200'}`}>
            {copied ? <><Check size={12}/>Copié</> : <><Copy size={12}/>Copier</>}
          </button>
        </div>
        <div className="alert-warning text-left text-xs">
          <AlertCircle size={13} className="shrink-0 mt-0.5"/>
          <span>Ce mot de passe ne sera plus affiché. Communiquez-le de façon sécurisée.</span>
        </div>
      </div>
    </Modal>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
const UtilisateursPage = () => {
  const [utilisateurs,   setUtilisateurs]   = useState([]);
  const [enseignants,    setEnseignants]    = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [error,          setError]          = useState(null);
  const [search,         setSearch]         = useState('');
  const [filterRole,     setFilterRole]     = useState('');
  const [dateCreationDe, setDateCreationDe] = useState('');
  const [dateCreationA,  setDateCreationA]  = useState('');
  const [createOpen,     setCreateOpen]     = useState(false);
  const [resetData,      setResetData]      = useState(null);
  const [confirmToggle,  setConfirmToggle]  = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const { toast, showToast, hideToast }     = useToast();

  const charger = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [u, e] = await Promise.all([usersApi.getAll(), enseignantsApi.getAll()]);
      setUtilisateurs(u.data.data || []);
      setEnseignants(e.data.data || []);
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  const filtered = useMemo(() => {
    let list = utilisateurs;
    if (filterRole) list = list.filter(u => u.role === filterRole);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(u =>
        u.login?.toLowerCase().includes(q) ||
        u.nom_complet?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q)
      );
    }
    if (dateCreationDe || dateCreationA) {
      list = list.filter(u => matchesCreationDateRange(u.created_at, dateCreationDe, dateCreationA));
    }
    return list;
  }, [utilisateurs, filterRole, search, dateCreationDe, dateCreationA]);

  const handleReset = async (user) => {
    try { const res = await usersApi.resetPassword(user.id); setResetData(res.data.data); }
    catch (err) { showToast(getErrorMessage(err), 'error'); }
  };

  const handleToggle = async () => {
    if (!confirmToggle) return;
    setConfirmLoading(true);
    try {
      const isActif = confirmToggle.actif;
      if (isActif) await usersApi.delete(confirmToggle.id);
      else await usersApi.update(confirmToggle.id, { actif: true });
      setUtilisateurs(prev => prev.map(u => u.id === confirmToggle.id ? { ...u, actif: !isActif } : u));
      showToast(`Compte ${isActif ? 'désactivé' : 'réactivé'} avec succès.`);
    } catch (err) { showToast(getErrorMessage(err), 'error'); }
    finally { setConfirmLoading(false); setConfirmToggle(null); }
  };

  const colonnes = [
    {
      key: 'login', label: 'Login',
      render: (v, row) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
            style={{ background: row.role==='admin'?'#ef4444':row.role==='rh'?'#f97316':'#185FA5' }}>
            {row.nom_complet?.split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase()||'?'}
          </div>
          <code className="text-sm font-mono font-semibold text-slate-700">{v}</code>
        </div>
      ),
    },
    {
      key: 'nom_complet', label: 'Nom complet',
      render: (v, row) => (
        <div>
          <p className="text-sm font-semibold text-slate-800">{v}</p>
          <p className="text-xs text-slate-400">{row.email}</p>
        </div>
      ),
    },
    { key:'role',  label:'Rôle',   align:'center', render:(v) => <RoleBadge role={v}/> },
    { key:'actif', label:'Statut', align:'center', render:(v) => <StatutBadge actif={Boolean(v)}/> },
    {
      key:'created_at', label:'Créé le',
      render:(v) => v ? new Date(v).toLocaleDateString('fr-FR') : '—',
    },
    {
      key:'_actions', label:'Actions', align:'center',
      render:(_, row) => (
        <div className="flex items-center justify-center gap-1">
          <button onClick={e => { e.stopPropagation(); handleReset(row); }}
            title="Réinitialiser le mot de passe"
            className="p-1.5 rounded-lg hover:bg-blue-50 text-slate-400 hover:text-blue-600 transition-colors">
            <RefreshCw size={14}/>
          </button>
          <button onClick={e => { e.stopPropagation(); setConfirmToggle(row); }}
            title={row.actif ? 'Désactiver' : 'Réactiver'}
            className={`p-1.5 rounded-lg transition-colors text-slate-400
              ${row.actif?'hover:bg-red-50 hover:text-red-600':'hover:bg-emerald-50 hover:text-emerald-600'}`}>
            {row.actif ? <UserX size={14}/> : <UserCheck size={14}/>}
          </button>
        </div>
      ),
    },
  ];

  if (loading) return <LoadingSpinner message="Chargement des utilisateurs…" className="py-24" />;
  if (error)   return <ErrorMessage message={error} onRetry={charger} className="m-4" />;

  return (
    <div className="space-y-5 animate-fade-in">

      {toast && (
        <div className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl
          shadow-dropdown text-sm font-medium animate-fade-in
          ${toast.type==='success'?'bg-emerald-50 text-emerald-800 border border-emerald-200'
            :'bg-red-50 text-red-800 border border-red-200'}`}>
          {toast.message}<button onClick={hideToast}><X size={13}/></button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Utilisateurs ({filtered.length})</h1>
          <p className="text-sm text-slate-400 mt-0.5">Comptes d'accès à l'application</p>
        </div>
        <button onClick={() => setCreateOpen(true)} className="btn-primary btn-sm shrink-0">
          <Plus size={14}/> Créer un utilisateur
        </button>
      </div>

      {/* Filtres */}
      <div className="card p-4 flex flex-col gap-3">
        <div className="flex flex-col lg:flex-row flex-wrap gap-3 items-stretch lg:items-end">
          <SearchInput placeholder="Rechercher login, nom, email…" onChange={setSearch} className="flex-1 min-w-[200px]" />
          <select value={filterRole} onChange={e => setFilterRole(e.target.value)} className="input w-auto min-w-[140px]">
            <option value="">Tous les rôles</option>
            <option value="admin">Admin</option>
            <option value="rh">RH</option>
            <option value="enseignant">Enseignant</option>
          </select>
          <div className="flex flex-wrap gap-2 items-end">
            <div className="min-w-[140px]">
              <label className="label text-xs text-slate-500 mb-1 block">Créé du</label>
              <input
                type="date"
                value={dateCreationDe}
                onChange={e => setDateCreationDe(e.target.value)}
                className="input w-full"
              />
            </div>
            <div className="min-w-[140px]">
              <label className="label text-xs text-slate-500 mb-1 block">Créé au</label>
              <input
                type="date"
                value={dateCreationA}
                onChange={e => setDateCreationA(e.target.value)}
                className="input w-full"
              />
            </div>
          </div>
          {(search || filterRole || dateCreationDe || dateCreationA) && (
            <button
              onClick={() => { setSearch(''); setFilterRole(''); setDateCreationDe(''); setDateCreationA(''); }}
              className="btn-ghost btn-sm self-start lg:self-auto"
            >
              <X size={13}/> Réinitialiser
            </button>
          )}
        </div>
      </div>

      {/* Compteurs */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label:'Admins',      count:utilisateurs.filter(u=>u.role==='admin').length,      preset:'admin'      },
          { label:'RH',          count:utilisateurs.filter(u=>u.role==='rh').length,          preset:'rh'         },
          { label:'Enseignants', count:utilisateurs.filter(u=>u.role==='enseignant').length,  preset:'enseignant' },
        ].map(({ label, count, preset }) => (
          <div key={label} className="card p-4 flex items-center justify-between">
            <p className="text-sm text-slate-500">{label}</p>
            <Badge texte={String(count)} preset={preset} />
          </div>
        ))}
      </div>

      <DataTable
        colonnes={colonnes}
        lignes={filtered}
        emptyTitle="Aucun utilisateur trouvé"
        emptyDesc="Modifiez vos filtres ou créez un nouveau compte."
        pageSize={20}
      />

      {utilisateurs.filter(u => !u.actif).length > 0 && (
        <div className="alert-warning text-xs">
          <AlertCircle size={13} className="shrink-0"/>
          {utilisateurs.filter(u => !u.actif).length} compte(s) désactivé(s). Ces utilisateurs ne peuvent plus se connecter.
        </div>
      )}

      <CreateUserModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        enseignants={enseignants}
        onSuccess={(data) => {
          setUtilisateurs(prev => [data, ...prev]);
          setCreateOpen(false);
          showToast(`Compte créé pour ${data.nom_complet}.`);
        }}
      />

      <MdpResetModal open={Boolean(resetData)} data={resetData} onClose={() => setResetData(null)} />

      <ConfirmDialog
        open={Boolean(confirmToggle)}
        onConfirm={handleToggle}
        onCancel={() => setConfirmToggle(null)}
        loading={confirmLoading}
        titre={confirmToggle?.actif ? 'Désactiver le compte' : 'Réactiver le compte'}
        message={
          confirmToggle?.actif
            ? `Le compte de ${confirmToggle?.nom_complet} sera désactivé. L'utilisateur ne pourra plus se connecter.`
            : `Le compte de ${confirmToggle?.nom_complet} sera réactivé.`
        }
        variant={confirmToggle?.actif ? 'danger' : 'success'}
        labelOk={confirmToggle?.actif ? 'Désactiver' : 'Réactiver'}
      />
    </div>
  );
};

export default UtilisateursPage;