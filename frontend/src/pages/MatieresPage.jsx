import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import { matieres as matieresApi, departements as deptApi, annees as anneesApi, getErrorMessage } from '../services/api';
import { LoadingSpinner, ErrorState, SectionHeader } from '../components/UI';

const FORM_INIT = {
  intitule_cours: '',
  filiere: '',
  niveau: 'L1',
  volume_horaire_prevu: '',
  id_departement: '',
  id_annee: '',
};

const MatieresPage = () => {
  const [matieres, setMatieres] = useState([]);
  const [departements, setDepartements] = useState([]);
  const [annees, setAnnees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(FORM_INIT);
  const [saving, setSaving] = useState(false);
  const [niveauOptions, setNiveauOptions] = useState(['L1', 'L2', 'L3', 'M1', 'M2']);
  const [filiereOptions, setFiliereOptions] = useState([]);
  const [promptConfig, setPromptConfig] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [m, d, a] = await Promise.all([
        matieresApi.getAll(),
        deptApi.getAll(),
        anneesApi.getAll(),
      ]);
      setMatieres(m.data.data || []);
      const fetched = m.data.data || [];
      const niveauxDyn = Array.from(new Set(['L1', 'L2', 'L3', 'M1', 'M2', ...fetched.map((x) => x.niveau).filter(Boolean)]));
      const filieresDyn = Array.from(new Set(fetched.map((x) => x.filiere).filter(Boolean)));
      setNiveauOptions(niveauxDyn);
      setFiliereOptions(filieresDyn);
      setDepartements(d.data.data || []);
      setAnnees(a.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => {
    const active = annees.find((a) => a.active);
    setEditing(null);
    setForm({ ...FORM_INIT, id_annee: active ? String(active.id) : '' });
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      intitule_cours: row.intitule_cours || '',
      filiere: row.filiere || '',
      niveau: row.niveau || 'L1',
      volume_horaire_prevu: String(row.volume_horaire_prevu ?? ''),
      id_departement: String(row.id_departement ?? ''),
      id_annee: String(row.id_annee ?? ''),
    });
    setModalOpen(true);
  };

  const filtered = useMemo(() => {
    if (!search.trim()) return matieres;
    const q = search.toLowerCase();
    return matieres.filter((m) =>
      m.intitule_cours?.toLowerCase().includes(q) ||
      m.filiere?.toLowerCase().includes(q) ||
      m.nom_departement?.toLowerCase().includes(q)
    );
  }, [matieres, search]);

  const handleSave = async () => {
    if (!form.intitule_cours || !form.filiere || !form.id_departement || !form.id_annee || !form.volume_horaire_prevu) return;
    setSaving(true);
    try {
      const payload = {
        intitule_cours: form.intitule_cours.trim(),
        filiere: form.filiere.trim(),
        niveau: form.niveau,
        volume_horaire_prevu: Number(form.volume_horaire_prevu),
        id_departement: Number(form.id_departement),
        id_annee: Number(form.id_annee),
      };
      if (editing) {
        const res = await matieresApi.update(editing.id, payload);
        setMatieres((prev) => prev.map((r) => (r.id === editing.id ? { ...r, ...res.data.data } : r)));
      } else {
        const res = await matieresApi.create(payload);
        setMatieres((prev) => [res.data.data, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer cette matière ?')) return;
    try {
      await matieresApi.delete(id);
      setMatieres((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const ajouterNiveau = () => {
    setPromptConfig({
      title: 'Nouveau niveau',
      placeholder: 'Ex: L4, M3, Doctorat...',
      onSubmit: (value) => {
        if (!value) return;
        setNiveauOptions((prev) => (prev.includes(value) ? prev : [...prev, value]));
        setForm((p) => ({ ...p, niveau: value }));
        setPromptConfig(null);
      }
    });
  };

  const ajouterFiliere = () => {
    setPromptConfig({
      title: 'Nouvelle filière',
      placeholder: 'Ex: Informatique, Droit...',
      onSubmit: (value) => {
        if (!value) return;
        setFiliereOptions((prev) => (prev.includes(value) ? prev : [...prev, value]));
        setForm((p) => ({ ...p, filiere: value }));
        setPromptConfig(null);
      }
    });
  };

  if (loading) return <LoadingSpinner message="Chargement des matières..." className="py-24" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <SectionHeader
        titre={`Matières (${filtered.length})`}
        sous="Gestion du catalogue d'enseignement"
        action={<button onClick={openCreate} className="btn-primary btn-sm"><Plus size={14} /> Ajouter</button>}
      />

      <div className="card p-4">
        <input
          className="input"
          placeholder="Rechercher matière, filière ou département..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Intitulé</th>
              <th>Filière</th>
              <th>Niveau</th>
              <th>Volume</th>
              <th>Département</th>
              <th>Année</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((m) => (
              <tr key={m.id}>
                <td>{m.intitule_cours}</td>
                <td>{m.filiere}</td>
                <td>{m.niveau}</td>
                <td>{Number(m.volume_horaire_prevu).toFixed(1)}h</td>
                <td>{m.nom_departement}</td>
                <td>{m.annee_libelle}</td>
                <td className="text-center">
                  <button onClick={() => openEdit(m)} className="p-1.5 rounded-lg hover:bg-amber-50 text-slate-500"><Pencil size={14} /></button>
                  <button onClick={() => handleDelete(m.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-slate-500"><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModalOpen(false)} />
          <div className="relative bg-white rounded-2xl shadow-dropdown p-5 w-full max-w-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold">{editing ? 'Modifier la matière' : 'Créer une matière'}</h3>
              <button onClick={() => setModalOpen(false)}><X size={16} /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input className="input col-span-2" placeholder="Intitulé du cours" value={form.intitule_cours} onChange={(e) => setForm((p) => ({ ...p, intitule_cours: e.target.value }))} />
              <div className="flex gap-2">
                <input
                  className="input"
                  placeholder="Filière"
                  list="filieres-list"
                  value={form.filiere}
                  onChange={(e) => setForm((p) => ({ ...p, filiere: e.target.value }))}
                />
                <button type="button" className="btn-secondary shrink-0 px-3" onClick={ajouterFiliere} title="Ajouter une filière rapidement">
                  <Plus size={16} />
                </button>
                <datalist id="filieres-list">
                  {filiereOptions.map((f) => <option key={f} value={f} />)}
                </datalist>
              </div>
              <div className="flex gap-2">
                <select className="input" value={form.niveau} onChange={(e) => setForm((p) => ({ ...p, niveau: e.target.value }))}>
                  {niveauOptions.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
                <button type="button" className="btn-secondary shrink-0 px-3" onClick={ajouterNiveau} title="Ajouter un niveau rapidement">
                  <Plus size={16} />
                </button>
              </div>
              <input className="input" type="number" min="0.5" step="0.5" placeholder="Volume horaire prévu" value={form.volume_horaire_prevu} onChange={(e) => setForm((p) => ({ ...p, volume_horaire_prevu: e.target.value }))} />
              <select className="input" value={form.id_departement} onChange={(e) => setForm((p) => ({ ...p, id_departement: e.target.value }))}>
                <option value="">Département...</option>
                {departements.map((d) => <option key={d.id} value={d.id}>{d.nom_departement}</option>)}
              </select>
              <select className="input col-span-2" value={form.id_annee} onChange={(e) => setForm((p) => ({ ...p, id_annee: e.target.value }))}>
                <option value="">Année académique...</option>
                {annees.map((a) => <option key={a.id} value={a.id}>{a.libelle}{a.active ? ' (active)' : ''}</option>)}
              </select>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn-secondary" onClick={() => setModalOpen(false)} disabled={saving}>Annuler</button>
              <button className="btn-primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Enregistrement...' : editing ? 'Mettre à jour' : 'Créer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal personnalisé pour remplacer window.prompt */}
      {promptConfig && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setPromptConfig(null)} />
          <div className="relative bg-white rounded-2xl shadow-xl p-5 w-full max-w-sm">
            <h3 className="text-base font-bold mb-4">{promptConfig.title}</h3>
            <form onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.target);
              promptConfig.onSubmit(formData.get('promptValue').trim());
            }}>
              <input 
                name="promptValue"
                autoFocus
                className="input mb-4" 
                placeholder={promptConfig.placeholder}
                autoComplete="off"
              />
              <div className="flex justify-end gap-2">
                <button type="button" className="btn-secondary" onClick={() => setPromptConfig(null)}>Annuler</button>
                <button type="submit" className="btn-primary">Ajouter</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MatieresPage;
