// frontend/src/components/Enseignants/EnseignantModal.jsx

import { useState, useEffect } from 'react';
import { X, Save, AlertCircle } from 'lucide-react';
import { enseignants as enseignantsApi, getErrorMessage } from '../../services/api';

const GRADES = [
  'Assistant',
  'Attaché de Recherche',
  'Maître-Assistant',
  'Maître de Conférences',
  'Professeur',
];

const CHAMPS_VIDES = {
  nom:            '',
  prenom:         '',
  grade:          'Assistant',
  statut:         'permanent',
  taux_horaire:   '',
  heures_contrat: '192',
  telephone:      '',
  id_departement: '',
};

const EnseignantModal = ({ enseignant, departements, onSuccess, onClose }) => {
  const isEdit = Boolean(enseignant);

  const [form,    setForm]    = useState(CHAMPS_VIDES);
  const [errors,  setErrors]  = useState({});
  const [loading, setLoading] = useState(false);
  const [apiError,setApiError]= useState('');

  // Pré-remplissage en mode édition
  useEffect(() => {
    if (enseignant) {
      setForm({
        nom:            enseignant.nom            || '',
        prenom:         enseignant.prenom         || '',
        grade:          enseignant.grade          || 'Assistant',
        statut:         enseignant.statut         || 'permanent',
        taux_horaire:   String(enseignant.taux_horaire   ?? ''),
        heures_contrat: String(enseignant.heures_contrat ?? '192'),
        telephone:      enseignant.telephone      || '',
        id_departement: String(enseignant.id_departement ?? ''),
      });
    }
  }, [enseignant]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
    if (apiError) setApiError('');
  };

  // ── Validation ─────────────────────────────────────────────────────────────
  const valider = () => {
    const errs = {};
    if (!form.nom.trim())           errs.nom            = 'Le nom est obligatoire.';
    if (!form.prenom.trim())        errs.prenom         = 'Le prénom est obligatoire.';
    if (!form.id_departement)       errs.id_departement = 'Sélectionnez un département.';
    if (form.taux_horaire !== '' && isNaN(Number(form.taux_horaire)))
                                    errs.taux_horaire   = 'Valeur numérique attendue.';
    if (Number(form.taux_horaire) < 0)
                                    errs.taux_horaire   = 'Le taux doit être positif ou nul.';
    if (form.heures_contrat !== '' && isNaN(Number(form.heures_contrat)))
                                    errs.heures_contrat = 'Valeur numérique attendue.';
    if (Number(form.heures_contrat) < 0)
                                    errs.heures_contrat = 'Les heures doivent être positives ou nulles.';
    return errs;
  };

  // ── Soumission ─────────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = valider();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    setLoading(true); setApiError('');
    const payload = {
      nom:            form.nom.trim(),
      prenom:         form.prenom.trim(),
      grade:          form.grade,
      statut:         form.statut,
      taux_horaire:   Number(form.taux_horaire || 0),
      heures_contrat: Number(form.heures_contrat || 0),
      telephone:      form.telephone.trim() || null,
      id_departement: Number(form.id_departement),
    };

    try {
      let res;
      if (isEdit) {
        res = await enseignantsApi.update(enseignant.id, payload);
      } else {
        res = await enseignantsApi.create(payload);
      }
      onSuccess(res.data.data, isEdit);
    } catch (err) {
      setApiError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // ── Field helper ───────────────────────────────────────────────────────────
  const Field = ({ name, label, required, children }) => (
    <div>
      <label className="label">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {errors[name] && (
        <p className="flex items-center gap-1 text-xs text-red-500 mt-1">
          <AlertCircle size={11} /> {errors[name]}
        </p>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />

      <div className="relative bg-white rounded-2xl shadow-dropdown w-full max-w-lg
        max-h-[90vh] flex flex-col animate-fade-in">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-800">
            {isEdit ? 'Modifier l\'enseignant' : 'Ajouter un enseignant'}
          </h2>
          <button onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors">
            <X size={16} />
          </button>
        </div>

        {/* Body scrollable */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">

          {/* Erreur API */}
          {apiError && (
            <div className="alert-error">
              <AlertCircle size={15} className="shrink-0" />
              <span>{apiError}</span>
            </div>
          )}

          {/* Nom / Prénom */}
          <div className="grid grid-cols-2 gap-3">
            <Field name="nom" label="Nom" required>
              <input name="nom" type="text" value={form.nom}
                onChange={handleChange} placeholder="Ex : YAO"
                className={`input ${errors.nom ? 'input-error' : ''}`} />
            </Field>
            <Field name="prenom" label="Prénom" required>
              <input name="prenom" type="text" value={form.prenom}
                onChange={handleChange} placeholder="Ex : Kouamé"
                className={`input ${errors.prenom ? 'input-error' : ''}`} />
            </Field>
          </div>

          {/* Grade */}
          <Field name="grade" label="Grade">
            <select name="grade" value={form.grade} onChange={handleChange} className="input">
              {GRADES.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </Field>

          {/* Statut */}
          <div>
            <label className="label">Statut</label>
            <div className="flex gap-3">
              {[
                { val: 'permanent',  label: 'Permanent',  color: 'emerald' },
                { val: 'vacataire',  label: 'Vacataire',  color: 'amber'   },
              ].map(({ val, label, color }) => (
                <label key={val}
                  className={`flex-1 flex items-center gap-2.5 px-4 py-2.5 rounded-xl border-2
                    cursor-pointer transition-all text-sm font-medium
                    ${form.statut === val
                      ? color === 'emerald'
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                        : 'border-amber-500 bg-amber-50 text-amber-700'
                      : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}>
                  <input type="radio" name="statut" value={val}
                    checked={form.statut === val} onChange={handleChange}
                    className="hidden" />
                  <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center
                    ${form.statut === val
                      ? color === 'emerald' ? 'border-emerald-500 bg-emerald-500' : 'border-amber-500 bg-amber-500'
                      : 'border-slate-300'}`}>
                    {form.statut === val && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </span>
                  {label}
                </label>
              ))}
            </div>
          </div>

          {/* Département */}
          <Field name="id_departement" label="Département" required>
            <select name="id_departement" value={form.id_departement}
              onChange={handleChange}
              className={`input ${errors.id_departement ? 'input-error' : ''}`}>
              <option value="">Sélectionner un département…</option>
              {departements.map(d => (
                <option key={d.id} value={String(d.id)}>
                  [{d.code_departement}] {d.nom_departement}
                </option>
              ))}
            </select>
          </Field>

          {/* Taux / Heures */}
          <div className="grid grid-cols-2 gap-3">
            <Field name="taux_horaire" label="Taux horaire (FCFA/h)">
              <input name="taux_horaire" type="number" min="0" step="100"
                value={form.taux_horaire} onChange={handleChange}
                placeholder="Ex : 7500"
                className={`input ${errors.taux_horaire ? 'input-error' : ''}`} />
            </Field>
            <Field name="heures_contrat" label="Heures contrat">
              <input name="heures_contrat" type="number" min="0" step="0.5"
                value={form.heures_contrat} onChange={handleChange}
                placeholder="Ex : 192"
                className={`input ${errors.heures_contrat ? 'input-error' : ''}`} />
              <p className="text-[10px] text-slate-400 mt-0.5">
                0 = vacataire (tout est complémentaire)
              </p>
            </Field>
          </div>

          {/* Téléphone */}
          <Field name="telephone" label="Téléphone">
            <input name="telephone" type="tel" value={form.telephone}
              onChange={handleChange} placeholder="+225 07 XX XX XX"
              className="input" />
          </Field>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100">
          <button onClick={onClose} className="btn-secondary" disabled={loading}>
            Annuler
          </button>
          <button onClick={handleSubmit} disabled={loading}
            className="btn-primary">
            {loading
              ? <><span className="spinner" /><span>Enregistrement…</span></>
              : <><Save size={14} /><span>{isEdit ? 'Mettre à jour' : 'Enregistrer'}</span></>
            }
          </button>
        </div>
      </div>
    </div>
  );
};

export default EnseignantModal;
