// frontend/src/pages/ParametresPage.jsx

import { useState, useEffect, useCallback } from 'react';
import {
  Plus, Save, Check, AlertCircle, X, Pencil, Trash2,
  Calendar, Settings, Building2, Star,
} from 'lucide-react';
import {
  annees as anneesApi,
  parametres as paramsApi,
  departements as deptApi,
  getErrorMessage,
} from '../services/api';
import { LoadingSpinner, ErrorState, SectionHeader } from '../components/UI';

// ─── Toast global ─────────────────────────────────────────────────────────────
const Toast = ({ toast, onClose }) => !toast ? null : (
  <div className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl
    shadow-dropdown text-sm font-medium animate-fade-in
    ${toast.type==='success'?'bg-emerald-50 text-emerald-800 border border-emerald-200'
      :'bg-red-50 text-red-800 border border-red-200'}`}>
    {toast.type==='success' ? <Check size={14}/> : <AlertCircle size={14}/>}
    {toast.msg}
    <button onClick={onClose}><X size={12}/></button>
  </div>
);

// ─── Section Années Académiques ───────────────────────────────────────────────
const SectionAnnees = ({ showToast }) => {
  const [annees,   setAnnees]   = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [creating, setCreating] = useState(false);
  const [form,     setForm]     = useState({ libelle:'', date_debut:'', date_fin:'' });
  const [formOpen, setFormOpen] = useState(false);
  const [formErr,  setFormErr]  = useState('');

  const charger = useCallback(async () => {
    setLoading(true);
    try {
      const res = await anneesApi.getAll();
      setAnnees(res.data.data || []);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.libelle || !form.date_debut || !form.date_fin) {
      setFormErr('Tous les champs sont obligatoires.'); return;
    }
    setCreating(true); setFormErr('');
    try {
      await anneesApi.create(form);
      showToast('Année académique créée.');
      setForm({ libelle:'', date_debut:'', date_fin:'' });
      setFormOpen(false);
      charger();
    } catch (err) { setFormErr(getErrorMessage(err)); }
    finally { setCreating(false); }
  };

  const handleSetActive = async (id) => {
    try {
      await anneesApi.setActive(id);
      showToast('Année académique activée.');
      charger();
    } catch (err) { showToast(getErrorMessage(err), 'error'); }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="card p-5 space-y-4">
      <SectionHeader
        titre="Années académiques"
        sous="Gérez les périodes académiques et l'année active"
        action={
          <button onClick={() => setFormOpen(p => !p)} className="btn-primary btn-sm">
            <Plus size={14}/>{formOpen ? 'Annuler' : 'Nouvelle année'}
          </button>
        }
      />

      {/* Formulaire création */}
      {formOpen && (
        <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 animate-fade-in">
          <h4 className="text-sm font-bold text-slate-700 mb-3">Nouvelle année académique</h4>
          {formErr && <div className="alert-error mb-3 text-xs"><AlertCircle size={13}/>{formErr}</div>}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label">Libellé <span className="text-red-500">*</span></label>
              <input type="text" placeholder="2026-2027" value={form.libelle}
                onChange={e => setForm(p => ({ ...p, libelle: e.target.value }))} className="input" />
            </div>
            <div>
              <label className="label">Date début</label>
              <input type="date" value={form.date_debut}
                onChange={e => setForm(p => ({ ...p, date_debut: e.target.value }))} className="input" />
            </div>
            <div>
              <label className="label">Date fin</label>
              <input type="date" value={form.date_fin}
                onChange={e => setForm(p => ({ ...p, date_fin: e.target.value }))} className="input" />
            </div>
          </div>
          <div className="flex gap-2 mt-3">
            <button onClick={handleCreate} disabled={creating} className="btn-primary btn-sm">
              {creating ? <span className="spinner"/> : <Save size={13}/>}Créer
            </button>
            <button onClick={() => setFormOpen(false)} className="btn-ghost btn-sm">Annuler</button>
          </div>
        </div>
      )}

      {/* Liste années */}
      <div className="space-y-2">
        {annees.map(a => (
          <div key={a.id}
            className={`flex items-center justify-between p-4 rounded-xl border-2 transition-all
              ${a.active
                ? 'border-emerald-400 bg-emerald-50'
                : 'border-slate-200 bg-white hover:border-slate-300'
              }`}>
            <div className="flex items-center gap-3">
              <Calendar size={18} className={a.active ? 'text-emerald-600' : 'text-slate-400'} />
              <div>
                <p className={`text-sm font-bold ${a.active ? 'text-emerald-800' : 'text-slate-800'}`}>
                  {a.libelle}
                </p>
                <p className="text-xs text-slate-500">
                  {new Date(a.date_debut).toLocaleDateString('fr-FR')} → {new Date(a.date_fin).toLocaleDateString('fr-FR')}
                </p>
              </div>
              {a.active && (
                <span className="badge bg-emerald-500 text-white font-bold text-[10px]">
                  <Star size={9} className="mr-0.5"/> Année active
                </span>
              )}
            </div>
            {!a.active && (
              <button onClick={() => handleSetActive(a.id)}
                className="btn-secondary btn-sm text-xs">
                <Check size={13}/> Activer
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

// ─── Section Coefficients ─────────────────────────────────────────────────────
const SectionCoefficients = ({ showToast }) => {
  const [annees,   setAnnees]   = useState([]);
  const [anneeId,  setAnneeId]  = useState('');
  const [coeffs,   setCoeffs]   = useState({ CM: '1.5', TD: '1.0', TP: '0.75' });
  const [loading,  setLoading]  = useState(true);
  const [saving,   setSaving]   = useState(false);
  const [modified, setModified] = useState(false);

  useEffect(() => {
    anneesApi.getAll().then(r => {
      const list = r.data.data || [];
      setAnnees(list);
      const active = list.find(a => a.active);
      if (active) setAnneeId(String(active.id));
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!anneeId) return;
    paramsApi.getByAnnee(anneeId).then(r => {
      const map = r.data.data?.map || {};
      setCoeffs({
        CM: String(map.CM || '1.5'),
        TD: String(map.TD || '1.0'),
        TP: String(map.TP || '0.75'),
      });
      setModified(false);
    }).catch(() => {});
  }, [anneeId]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await paramsApi.upsert(anneeId, [
        { type_heure: 'CM', coefficient: Number(coeffs.CM) },
        { type_heure: 'TD', coefficient: Number(coeffs.TD) },
        { type_heure: 'TP', coefficient: Number(coeffs.TP) },
      ]);
      showToast('Coefficients mis à jour.');
      setModified(false);
    } catch (err) { showToast(getErrorMessage(err), 'error'); }
    finally { setSaving(false); }
  };

  const updateCoeff = (type, val) => {
    setCoeffs(p => ({ ...p, [type]: val }));
    setModified(true);
  };

  if (loading) return <LoadingSpinner />;

  const typeInfo = [
    { key: 'CM', label: 'Cours Magistraux',  color: '#185FA5', desc: 'Pondération la plus élevée' },
    { key: 'TD', label: 'Travaux Dirigés',   color: '#27ae60', desc: 'Pondération standard' },
    { key: 'TP', label: 'Travaux Pratiques', color: '#f39c12', desc: 'Pondération réduite' },
  ];

  return (
    <div className="card p-5 space-y-5">
      <SectionHeader
        titre="Coefficients d'équivalence"
        sous="Multiplicateurs appliqués au calcul des heures équivalentes"
      />

      {/* Sélecteur année */}
      <div className="flex items-center gap-3">
        <label className="label mb-0 whitespace-nowrap">Année :</label>
        <select value={anneeId} onChange={e => setAnneeId(e.target.value)} className="input w-auto min-w-[150px]">
          {annees.map(a => (
            <option key={a.id} value={String(a.id)}>{a.libelle}{a.active ? ' ✓' : ''}</option>
          ))}
        </select>
      </div>

      {/* Champs coefficients */}
      <div className="grid grid-cols-3 gap-4">
        {typeInfo.map(({ key, label, color, desc }) => (
          <div key={key}
            className="p-4 rounded-xl border-2 border-slate-200 hover:border-slate-300 transition-colors">
            <div className="flex items-center gap-2 mb-3">
              <span className="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-black text-white"
                style={{ background: color }}>{key}</span>
              <div>
                <p className="text-xs font-bold text-slate-700">{label}</p>
                <p className="text-[10px] text-slate-400">{desc}</p>
              </div>
            </div>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-bold">×</span>
              <input type="number" min="0.1" max="5" step="0.05"
                value={coeffs[key]}
                onChange={e => updateCoeff(key, e.target.value)}
                className="input pl-7 text-center font-bold text-lg"
                style={{ color }}
              />
            </div>
            <p className="text-[10px] text-slate-400 text-center mt-1">
              Ex : 2h × {coeffs[key]} = {(2 * Number(coeffs[key])).toFixed(2)}h équiv.
            </p>
          </div>
        ))}
      </div>

      {/* Bouton sauvegarder */}
      <div className="flex items-center justify-between">
        {modified && (
          <p className="text-xs text-amber-600 font-medium flex items-center gap-1">
            <AlertCircle size={12}/> Modifications non sauvegardées
          </p>
        )}
        <button onClick={handleSave} disabled={saving || !modified || !anneeId}
          className="btn-primary ml-auto">
          {saving ? <><span className="spinner"/>Sauvegarde…</> : <><Save size={14}/>Sauvegarder</>}
        </button>
      </div>
    </div>
  );
};

// ─── Section Départements ─────────────────────────────────────────────────────
const SectionDepartements = ({ showToast }) => {
  const [depts,   setDepts]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [formOpen,setFormOpen]= useState(false);
  const [editDept,setEditDept]= useState(null);
  const [form,    setForm]    = useState({ nom_departement:'', code_departement:'', responsable:'' });
  const [saving,  setSaving]  = useState(false);
  const [formErr, setFormErr] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  const charger = useCallback(async () => {
    setLoading(true);
    try {
      const res = await deptApi.getAll();
      setDepts(res.data.data || []);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  const openCreate = () => {
    setEditDept(null);
    setForm({ nom_departement:'', code_departement:'', responsable:'' });
    setFormErr('');
    setFormOpen(true);
  };

  const openEdit = (d) => {
    setEditDept(d);
    setForm({ nom_departement: d.nom_departement, code_departement: d.code_departement, responsable: d.responsable||'' });
    setFormErr('');
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nom_departement || !form.code_departement) {
      setFormErr('Nom et code sont obligatoires.'); return;
    }
    setSaving(true); setFormErr('');
    try {
      if (editDept) {
        await deptApi.update(editDept.id, form);
        showToast('Département mis à jour.');
      } else {
        await deptApi.create(form);
        showToast('Département créé.');
      }
      setFormOpen(false);
      charger();
    } catch (err) { setFormErr(getErrorMessage(err)); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    setDeletingId(id);
    try {
      await deptApi.delete(id);
      setDepts(prev => prev.filter(d => d.id !== id));
      showToast('Département supprimé.');
    } catch (err) { showToast(getErrorMessage(err), 'error'); }
    finally { setDeletingId(null); }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="card p-5 space-y-4">
      <SectionHeader
        titre="Départements"
        sous="Structure pédagogique de l'établissement"
        action={
          <button onClick={openCreate} className="btn-primary btn-sm">
            <Plus size={14}/> Ajouter
          </button>
        }
      />

      {/* Formulaire */}
      {formOpen && (
        <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 animate-fade-in">
          <h4 className="text-sm font-bold text-slate-700 mb-3">
            {editDept ? 'Modifier le département' : 'Nouveau département'}
          </h4>
          {formErr && <div className="alert-error mb-3 text-xs"><AlertCircle size={13}/>{formErr}</div>}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="label">Nom <span className="text-red-500">*</span></label>
              <input type="text" placeholder="Ex : Informatique"
                value={form.nom_departement}
                onChange={e => setForm(p => ({ ...p, nom_departement: e.target.value }))}
                className="input" />
            </div>
            <div>
              <label className="label">Code <span className="text-red-500">*</span></label>
              <input type="text" placeholder="Ex : INFO" maxLength={10}
                value={form.code_departement}
                onChange={e => setForm(p => ({ ...p, code_departement: e.target.value.toUpperCase() }))}
                className="input font-mono" />
            </div>
          </div>
          <div className="mt-3">
            <label className="label">Responsable</label>
            <input type="text" placeholder="Nom du responsable…"
              value={form.responsable}
              onChange={e => setForm(p => ({ ...p, responsable: e.target.value }))}
              className="input" />
          </div>
          <div className="flex gap-2 mt-3">
            <button onClick={handleSubmit} disabled={saving} className="btn-primary btn-sm">
              {saving ? <span className="spinner"/> : <Save size={13}/>}
              {editDept ? 'Mettre à jour' : 'Créer'}
            </button>
            <button onClick={() => setFormOpen(false)} className="btn-ghost btn-sm">Annuler</button>
          </div>
        </div>
      )}

      {/* Liste */}
      <div className="table-wrapper">
        <table className="table">
          <thead>
            <tr>
              <th>Code</th><th>Département</th><th>Responsable</th>
              <th className="text-center">Enseignants</th><th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {depts.map(d => (
              <tr key={d.id}>
                <td>
                  <span className="font-mono text-xs font-bold px-2 py-1 bg-slate-100 rounded text-slate-600">
                    {d.code_departement}
                  </span>
                </td>
                <td>
                  <div className="flex items-center gap-2">
                    <Building2 size={14} className="text-slate-400 shrink-0" />
                    <span className="text-sm font-semibold text-slate-800">{d.nom_departement}</span>
                  </div>
                </td>
                <td className="text-sm text-slate-500">{d.responsable || '—'}</td>
                <td className="text-center">
                  <span className="badge-blue">{d.nb_enseignants || 0}</span>
                </td>
                <td>
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => openEdit(d)}
                      className="p-1.5 rounded-lg hover:bg-amber-50 text-slate-400 hover:text-amber-600 transition-colors">
                      <Pencil size={14}/>
                    </button>
                    <button
                      onClick={() => window.confirm(`Supprimer "${d.nom_departement}" ?`) && handleDelete(d.id)}
                      disabled={deletingId === d.id}
                      className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors">
                      {deletingId === d.id ? <span className="spinner w-3.5 h-3.5"/> : <Trash2 size={14}/>}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
const ParametresPage = () => {
  const [toast, setToast] = useState(null);
  const showToast = (msg, type='success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div>
        <h1 className="text-xl font-bold text-slate-800">Paramètres</h1>
        <p className="text-sm text-slate-400 mt-0.5">Configuration générale du système</p>
      </div>

      <SectionAnnees showToast={showToast} />
      <SectionCoefficients showToast={showToast} />
      <SectionDepartements showToast={showToast} />
    </div>
  );
};

export default ParametresPage;
