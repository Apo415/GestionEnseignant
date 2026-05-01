// frontend/src/pages/SaisiePage.jsx

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate }  from 'react-router-dom';
import {
  Save, Plus, Trash2, Clock, Calculator,
  CheckCircle, AlertCircle, ChevronDown,
} from 'lucide-react';
import {
  enseignants as enseignantsApi,
  heures as heuresApi,
  annees as anneesApi,
  getErrorMessage,
} from '../services/api';
import { useAuth }     from '../context/AuthContext';
import { LoadingSpinner, ProgressBar, DatePickerInput } from '../components/UI';

// ─── Coefficients par défaut (remplacés par ceux de l'API) ───────────────────
const COEFFS_DEFAULT = { CM: 1.5, TD: 1.0, TP: 0.75 };

// ─── Durées disponibles (0.5h à 8h par pas de 0.5) ───────────────────────────
const DUREES = Array.from({ length: 16 }, (_, i) => ((i + 1) * 0.5));

const calculerDureeDepuisCreneau = (heureDebut, heureFin) => {
  if (!heureDebut || !heureFin) return 0;
  const [h1, m1] = heureDebut.split(':').map(Number);
  const [h2, m2] = heureFin.split(':').map(Number);
  if ([h1, m1, h2, m2].some(Number.isNaN)) return 0;
  const diff = ((h2 * 60) + m2) - ((h1 * 60) + m1);
  if (diff <= 0) return 0;
  return Number((diff / 60).toFixed(2));
};

// ─── Toast compact ────────────────────────────────────────────────────────────
const Toast = ({ toast }) => !toast ? null : (
  <div className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl
    shadow-dropdown text-sm font-medium animate-fade-in
    ${toast.type === 'success'
      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
      : 'bg-red-50 text-red-800 border border-red-200'}`}>
    {toast.type === 'success'
      ? <CheckCircle size={15} className="text-emerald-600 shrink-0" />
      : <AlertCircle size={15} className="text-red-500 shrink-0" />
    }
    {toast.message}
  </div>
);

// ─── Panneau aperçu calcul temps réel ────────────────────────────────────────
const ApercuPanel = ({ form, coefficients, resume }) => {
  const coeff = coefficients[form.type_heure] || 1;
  const dureeUtilisee = calculerDureeDepuisCreneau(form.heure_debut, form.heure_fin) || Number(form.duree || 0);
  const equiv = dureeUtilisee ? (Number(dureeUtilisee) * coeff).toFixed(2) : 0;

  const heuresEquiv   = Number(resume?.total_heures_equiv || 0);
  const heuresContrat = Number(resume?.heures_contrat     || 0);
  const heuresComp    = Number(resume?.heures_complementaires || 0);
  const montant       = Number(resume?.montant_complementaires || 0);

  const nouvelEquiv   = heuresEquiv + Number(equiv);
  const nouvComp      = Math.max(0, nouvelEquiv - heuresContrat);

  return (
    <div className="space-y-4 sticky top-4">

      {/* Calcul de la séance */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Calculator size={16} className="text-slate-500" />
          <h3 className="text-sm font-bold text-slate-700">Aperçu de la séance</h3>
        </div>

        {form.duree && form.type_heure ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500">Durée saisie</span>
              <span className="font-bold text-slate-800">{dureeUtilisee}h</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500">Coefficient {form.type_heure}</span>
              <span className="font-semibold text-slate-600">× {coeff}</span>
            </div>
            <div className="h-px bg-slate-100" />
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-700">= Heures équivalentes</span>
              <span className="text-xl font-black" style={{ color: '#185FA5' }}>
                {equiv}h
              </span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-400 text-center py-4">
            Sélectionnez un type et une durée pour voir le calcul
          </p>
        )}
      </div>

      {/* Cumul enseignant */}
      {resume && (
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Clock size={16} className="text-slate-500" />
            <h3 className="text-sm font-bold text-slate-700">Cumul enseignant</h3>
          </div>

          <div className="space-y-3">
            {/* Barre actuelle */}
            <div>
              <p className="text-xs text-slate-400 mb-1.5">Situation actuelle</p>
              <ProgressBar
                valeur={heuresEquiv}
                max={heuresContrat}
                hauteur={8}
                showLabel={false}
              />
              <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                <span>{heuresEquiv.toFixed(1)}h réalisées</span>
                <span>{heuresContrat}h contrat</span>
              </div>
            </div>

            {/* Après ajout de cette séance */}
            {dureeUtilisee && form.type_heure && (
              <div>
                <p className="text-xs text-slate-400 mb-1.5">Après cette séance</p>
                <ProgressBar
                  valeur={nouvelEquiv}
                  max={heuresContrat}
                  hauteur={8}
                  couleur={nouvelEquiv > heuresContrat ? '#e74c3c' : '#27ae60'}
                  showLabel={false}
                />
                <div className="flex justify-between text-[11px] mt-1"
                  style={{ color: nouvelEquiv > heuresContrat ? '#e74c3c' : '#27ae60' }}>
                  <span className="font-semibold">{nouvelEquiv.toFixed(1)}h</span>
                  {nouvComp > 0 && (
                    <span className="font-semibold">+{nouvComp.toFixed(1)}h comp.</span>
                  )}
                </div>
              </div>
            )}

            {/* Stats actuelles */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="text-center p-2 bg-slate-50 rounded-lg">
                <p className="text-xs font-bold text-slate-700">{heuresComp.toFixed(1)}h</p>
                <p className="text-[10px] text-slate-400">H. comp. actuelles</p>
              </div>
              <div className="text-center p-2 bg-slate-50 rounded-lg">
                <p className="text-xs font-bold text-amber-600">
                  {montant.toLocaleString('fr-FR')} F
                </p>
                <p className="text-[10px] text-slate-400">Montant actuel</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// PAGE PRINCIPALE
// ─────────────────────────────────────────────────────────────────────────────
const FORM_VIDE = {
  id_enseignant: '',
  id_matiere:    '',
  date_cours:    new Date().toISOString().split('T')[0], // aujourd'hui
  heure_debut:   '',
  heure_fin:     '',
  type_heure:    'CM',
  duree:         0,
  salle:         '',
  observations:  '',
};

const SaisiePage = () => {
  const navigate     = useNavigate();
  const { isAdmin }  = useAuth();

  // Données de référence
  const [enseignants,  setEnseignants]  = useState([]);
  const [anneeActive,  setAnneeActive]  = useState(null);
  const [coefficients, setCoefficients] = useState(COEFFS_DEFAULT);
  const [initLoading,  setInitLoading]  = useState(true);
  const [initError,    setInitError]    = useState(null);

  // Formulaire
  const [form,    setForm]    = useState(FORM_VIDE);
  const [errors,  setErrors]  = useState({});
  const [loading, setLoading] = useState(false);
  const [apiError,setApiError]= useState('');
  const [toast,   setToast]   = useState(null);

  // Données dynamiques selon l'enseignant sélectionné
  const [matieres,     setMatieres]     = useState([]);
  const [matLoading,   setMatLoading]   = useState(false);
  const [resume,       setResume]       = useState(null);

  // Session de saisie (historique de la session courante)
  const [sessionSaisies, setSessionSaisies] = useState([]);

  // Recherche enseignant
  const [searchEns, setSearchEns]  = useState('');
  const [showDropdown, setShowDropdown] = useState(false);

  // ── Chargement initial ────────────────────────────────────────────────────
  useEffect(() => {
    const init = async () => {
      try {
        const [ensRes, anneeRes] = await Promise.all([
          enseignantsApi.getAll(),
          anneesApi.getActive(),
        ]);
        setEnseignants(ensRes.data.data || []);
        const annee = anneeRes.data.data;
        setAnneeActive(annee);
        if (annee?.coefficients) setCoefficients(annee.coefficients);
      } catch (err) {
        setInitError(getErrorMessage(err));
      } finally {
        setInitLoading(false);
      }
    };
    init();
  }, []);

  // ── Chargement matières + résumé quand enseignant change ─────────────────
  useEffect(() => {
    if (!form.id_enseignant) {
      setMatieres([]); setResume(null); return;
    }
    const chargerEnseignant = async () => {
      setMatLoading(true);
      try {
        const [detailRes, resumeRes] = await Promise.all([
          enseignantsApi.getById(form.id_enseignant),
          enseignantsApi.getHeuresResume(form.id_enseignant),
        ]);
        setMatieres(detailRes.data.data?.matieres?.filter(m => m.annee_active) || []);
        setResume(resumeRes.data.data?.resume || null);
      } catch {
        setMatieres([]);
      } finally {
        setMatLoading(false);
      }
    };
    chargerEnseignant();
    setForm(prev => ({ ...prev, id_matiere: '' }));
  }, [form.id_enseignant]);

  // ── Filtrage enseignants par recherche ────────────────────────────────────
  const enseignantsFiltres = useMemo(() => {
    if (!searchEns.trim()) return enseignants.slice(0, 20);
    const q = searchEns.toLowerCase();
    return enseignants.filter(e =>
      e.nom?.toLowerCase().includes(q) ||
      e.prenom?.toLowerCase().includes(q)
    ).slice(0, 15);
  }, [enseignants, searchEns]);

  const enseignantSelectionne = enseignants.find(
    e => String(e.id) === String(form.id_enseignant)
  );

  // ── Handlers form ─────────────────────────────────────────────────────────
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
    if (apiError) setApiError('');
  };

  const selectionnerEnseignant = (ens) => {
    setForm(prev => ({ ...prev, id_enseignant: String(ens.id) }));
    setSearchEns(`${ens.prenom} ${ens.nom}`);
    setShowDropdown(false);
  };

  // ── Validation ────────────────────────────────────────────────────────────
  const dureeAuto = useMemo(
    () => calculerDureeDepuisCreneau(form.heure_debut, form.heure_fin),
    [form.heure_debut, form.heure_fin]
  );

  const valider = () => {
    const errs = {};
    if (!form.id_enseignant) errs.id_enseignant = 'Sélectionnez un enseignant.';
    if (!form.id_matiere)    errs.id_matiere    = 'Sélectionnez une matière.';
    if (!form.date_cours)    errs.date_cours    = 'La date est obligatoire.';
    if (!form.heure_debut || !form.heure_fin) errs.duree = 'Renseignez l\'heure de début et l\'heure de fin.';
    if (form.heure_debut && form.heure_fin && dureeAuto <= 0) errs.duree = 'Créneau invalide (fin doit être après début).';
    if (form.date_cours > new Date().toISOString().split('T')[0])
                             errs.date_cours    = 'La date ne peut pas être dans le futur.';
    return errs;
  };

  const showToast = (message, type='success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // ── Soumission ────────────────────────────────────────────────────────────
  const soumettre = async (eAddOther = false) => {
    const errs = valider();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    setLoading(true); setApiError('');
    const payload = {
      date_cours:    form.date_cours,
      type_heure:    form.type_heure,
      heure_debut:   form.heure_debut || undefined,
      heure_fin:     form.heure_fin || undefined,
      duree:         Number(dureeAuto || form.duree),
      salle:         form.salle.trim() || undefined,
      observations:  form.observations.trim() || undefined,
      id_enseignant: Number(form.id_enseignant),
      id_matiere:    Number(form.id_matiere),
    };

    try {
      const res = await heuresApi.create(payload);
      const seance = res.data.data;

      // Ajouter à la session
      setSessionSaisies(prev => [seance, ...prev]);

      // Mettre à jour le résumé
      if (res.data.resume_enseignant) {
        setResume(res.data.resume_enseignant);
      }

      showToast('Séance enregistrée avec succès !');

      if (eAddOther) {
        // Conserver enseignant + matière, réinitialiser le reste
        setForm(prev => ({
          ...FORM_VIDE,
          id_enseignant: prev.id_enseignant,
          id_matiere:    prev.id_matiere,
          date_cours:    prev.date_cours,
          type_heure:    prev.type_heure,
        }));
      } else {
        setForm(FORM_VIDE);
        setSearchEns('');
        setResume(null);
      }
      setErrors({});
    } catch (err) {
      setApiError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // ── Supprimer une séance de la session ────────────────────────────────────
  const supprimerSession = async (seanceId) => {
    try {
      await heuresApi.delete(seanceId);
      setSessionSaisies(prev => prev.filter(s => s.id !== seanceId));
      showToast('Séance supprimée.');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  if (initLoading) return <LoadingSpinner message="Chargement du formulaire…" className="py-24" />;
  if (initError)   return (
    <div className="card p-8 text-center">
      <AlertCircle className="mx-auto text-red-400 mb-3" size={32} />
      <p className="text-slate-600">{initError}</p>
    </div>
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <Toast toast={toast} />

      {/* En-tête */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Saisie d'une séance</h1>
          {anneeActive && (
            <p className="text-sm text-slate-400 mt-0.5">
              Année active : <span className="font-semibold text-slate-600">{anneeActive.libelle}</span>
            </p>
          )}
        </div>
      </div>

      {/* Layout 2 colonnes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── FORMULAIRE (2/3) ─────────────────────────────────────────── */}
        <div className="lg:col-span-2 card p-6 space-y-5">

          {apiError && (
            <div className="alert-error">
              <AlertCircle size={15} className="shrink-0" />
              <span>{apiError}</span>
            </div>
          )}

          {/* ── Enseignant — autocomplete ─────────────────────────────── */}
          <div>
            <label className="label">
              Enseignant <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="Rechercher un enseignant…"
                value={searchEns}
                onChange={e => { setSearchEns(e.target.value); setShowDropdown(true); }}
                onFocus={() => setShowDropdown(true)}
                className={`input ${errors.id_enseignant ? 'input-error' : ''}`}
              />
              <ChevronDown size={14}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />

              {/* Dropdown */}
              {showDropdown && enseignantsFiltres.length > 0 && (
                <div className="absolute top-full left-0 right-0 z-20 mt-1 bg-white
                  rounded-xl border border-slate-200 shadow-dropdown max-h-52 overflow-y-auto">
                  {enseignantsFiltres.map(ens => (
                    <button key={ens.id} type="button"
                      onClick={() => selectionnerEnseignant(ens)}
                      className="w-full flex items-center gap-3 px-3 py-2.5
                        hover:bg-slate-50 text-left transition-colors">
                      <div className="w-7 h-7 rounded-md flex items-center justify-center
                        text-[11px] font-bold text-white shrink-0"
                        style={{ background: '#185FA5' }}>
                        {ens.prenom?.[0]}{ens.nom?.[0]}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-800">
                          {ens.prenom} {ens.nom}
                        </p>
                        <p className="text-xs text-slate-400">
                          {ens.grade} · {ens.nom_departement}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* Fermer dropdown au clic extérieur */}
              {showDropdown && (
                <div className="fixed inset-0 z-10" onClick={() => setShowDropdown(false)} />
              )}
            </div>
            {errors.id_enseignant && (
              <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                <AlertCircle size={11} /> {errors.id_enseignant}
              </p>
            )}
          </div>

          {/* ── Matière ─────────────────────────────────────────────────── */}
          <div>
            <label className="label">
              Matière <span className="text-red-500">*</span>
            </label>
            {matLoading ? (
              <div className="input flex items-center gap-2 text-slate-400">
                <span className="spinner w-3.5 h-3.5" />
                <span className="text-sm">Chargement des matières…</span>
              </div>
            ) : (
              <select name="id_matiere" value={form.id_matiere}
                onChange={handleChange} disabled={!form.id_enseignant}
                className={`input ${errors.id_matiere ? 'input-error' : ''}
                  ${!form.id_enseignant ? 'opacity-50 cursor-not-allowed' : ''}`}>
                <option value="">
                  {!form.id_enseignant
                    ? 'Sélectionnez d\'abord un enseignant'
                    : matieres.length === 0
                      ? 'Aucune matière affectée (année active)'
                      : 'Sélectionner une matière…'
                  }
                </option>
                {matieres.map(m => (
                  <option key={m.id} value={String(m.id)}>
                    {m.intitule_cours} — {m.niveau} ({m.filiere})
                  </option>
                ))}
              </select>
            )}
            {errors.id_matiere && (
              <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                <AlertCircle size={11} /> {errors.id_matiere}
              </p>
            )}
          </div>

          {/* ── Date + Salle ─────────────────────────────────────────────── */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Date du cours <span className="text-red-500">*</span></label>
              <DatePickerInput
                value={form.date_cours}
                onChange={handleChange}
                error={!!errors.date_cours}
                placeholder="Cliquez pour sélectionner…"
              />
              {errors.date_cours && (
                <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                  <AlertCircle size={11} /> {errors.date_cours}
                </p>
              )}
            </div>
            <div>
              <label className="label">Salle</label>
              <input name="salle" type="text" placeholder="Ex : Amphi A, Labo Info…"
                value={form.salle} onChange={handleChange} className="input" />
            </div>
          </div>

          {/* ── Créneau horaire + durée auto ─────────────────────────────── */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="label">Heure de début <span className="text-red-500">*</span></label>
              <input
                type="time"
                name="heure_debut"
                value={form.heure_debut}
                onChange={handleChange}
                className="input"
              />
            </div>
            <div>
              <label className="label">Heure de fin <span className="text-red-500">*</span></label>
              <input
                type="time"
                name="heure_fin"
                value={form.heure_fin}
                onChange={handleChange}
                className="input"
              />
            </div>
            <div>
              <label className="label">Durée calculée</label>
              <div className={`input flex items-center ${dureeAuto > 0 ? 'text-slate-800' : 'text-slate-400'}`}>
                {dureeAuto > 0 ? `${dureeAuto}h` : '—'}
              </div>
            </div>
          </div>

          {/* ── Type d'heure — boutons radio visuels ─────────────────────── */}
          <div>
            <label className="label">Type d'heure <span className="text-red-500">*</span></label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { val: 'CM', label: 'Cours Magistral', coeff: coefficients.CM, color: '#185FA5' },
                { val: 'TD', label: 'Trav. Dirigés',   coeff: coefficients.TD, color: '#27ae60' },
                { val: 'TP', label: 'Trav. Pratiques', coeff: coefficients.TP, color: '#f39c12' },
              ].map(({ val, label, coeff, color }) => {
                const selected = form.type_heure === val;
                return (
                  <button key={val} type="button"
                    onClick={() => setForm(prev => ({ ...prev, type_heure: val }))}
                    className={`flex flex-col items-center gap-1 p-4 rounded-xl border-2
                      transition-all cursor-pointer
                      ${selected
                        ? 'shadow-sm'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    style={selected
                      ? { borderColor: color, background: `${color}10` }
                      : {}
                    }>
                    <span className="text-xl font-black" style={{ color: selected ? color : '#64748b' }}>
                      {val}
                    </span>
                    <span className="text-[10px] text-slate-500 text-center leading-tight">{label}</span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                      style={{
                        background: selected ? `${color}20` : '#f1f5f9',
                        color: selected ? color : '#94a3b8',
                      }}>
                      ×{coeff}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {errors.duree && (
            <p className="text-xs text-red-500 -mt-1 flex items-center gap-1">
              <AlertCircle size={11} /> {errors.duree}
            </p>
          )}

          {/* ── Observations ─────────────────────────────────────────────── */}
          <div>
            <label className="label">Observations</label>
            <textarea name="observations" rows={2}
              placeholder="Notes optionnelles sur la séance…"
              value={form.observations} onChange={handleChange}
              className="input resize-none" />
          </div>

          {/* ── Boutons ──────────────────────────────────────────────────── */}
          <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => soumettre(false)}
              disabled={loading}
              className="btn-primary flex-1 justify-center">
              {loading
                ? <><span className="spinner" /><span>Enregistrement…</span></>
                : <><Save size={14} /><span>Enregistrer</span></>
              }
            </button>
            <button type="button" onClick={() => soumettre(true)}
              disabled={loading}
              className="btn-secondary flex-1 justify-center">
              <Plus size={14} />
              <span>Enregistrer et ajouter</span>
            </button>
          </div>
        </div>

        {/* ── APERÇU (1/3) ─────────────────────────────────────────────── */}
        <div>
          <ApercuPanel
            form={form}
            coefficients={coefficients}
            resume={resume}
          />
        </div>
      </div>

      {/* ── Tableau séances de la session ─────────────────────────────── */}
      {sessionSaisies.length > 0 && (
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                Séances saisies cette session
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {sessionSaisies.length} séance(s) enregistrée(s)
              </p>
            </div>
            <span className="badge-blue">Session en cours</span>
          </div>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Enseignant</th>
                  <th>Matière</th>
                  <th className="text-center">Type</th>
                    <th className="text-center">Début</th>
                    <th className="text-center">Fin</th>
                    <th className="text-center">Durée</th>
                  <th>Salle</th>
                  <th className="text-center">Supprimer</th>
                </tr>
              </thead>
              <tbody>
                {sessionSaisies.map(s => (
                  <tr key={s.id}>
                    <td className="whitespace-nowrap">
                      {new Date(s.date_cours).toLocaleDateString('fr-FR')}
                    </td>
                    <td className="font-medium text-slate-800">{s.enseignant_nom}</td>
                    <td>
                      <span className="truncate block max-w-[180px]" title={s.intitule_cours}>
                        {s.intitule_cours}
                      </span>
                    </td>
                    <td className="text-center">
                      <span className={`badge font-bold text-white
                        ${s.type_heure==='CM'?'bg-blue-600'
                          :s.type_heure==='TD'?'bg-emerald-600'
                          :'bg-amber-500'}`}>
                        {s.type_heure}
                      </span>
                    </td>
                    <td className="text-center">{s.heure_debut || '—'}</td>
                    <td className="text-center">{s.heure_fin || '—'}</td>
                    <td className="text-center font-semibold">{Number(s.duree)}h</td>
                    <td className="text-slate-500">{s.salle || '—'}</td>
                    <td className="text-center">
                      <button onClick={() => supprimerSession(s.id)}
                        className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400
                          hover:text-red-600 transition-colors">
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default SaisiePage;
