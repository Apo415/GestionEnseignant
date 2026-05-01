import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import { departements as deptApi, getErrorMessage } from '../services/api';
import { LoadingSpinner, ErrorState, SectionHeader } from '../components/UI';

const EMPTY_FORM = { nom_departement: '', code_departement: '', responsable: '' };

const DepartementsPage = () => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await deptApi.getAll();
      setRows(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase();
    return rows.filter((d) =>
      d.nom_departement?.toLowerCase().includes(q) ||
      d.code_departement?.toLowerCase().includes(q) ||
      d.responsable?.toLowerCase().includes(q)
    );
  }, [rows, search]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      nom_departement: row.nom_departement || '',
      code_departement: row.code_departement || '',
      responsable: row.responsable || '',
    });
    setOpen(true);
  };

  const save = async () => {
    if (!form.nom_departement || !form.code_departement) return;
    setSaving(true);
    try {
      const payload = {
        nom_departement: form.nom_departement.trim(),
        code_departement: form.code_departement.trim().toUpperCase(),
        responsable: form.responsable.trim() || null,
      };
      if (editing) {
        const res = await deptApi.update(editing.id, payload);
        setRows((prev) => prev.map((r) => (r.id === editing.id ? { ...r, ...res.data.data } : r)));
      } else {
        const res = await deptApi.create(payload);
        setRows((prev) => [res.data.data, ...prev]);
      }
      setOpen(false);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm('Supprimer ce département ?')) return;
    try {
      await deptApi.delete(id);
      setRows((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner message="Chargement des départements..." className="py-24" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <SectionHeader
        titre={`Départements (${filtered.length})`}
        sous="Organisation académique"
        action={<button onClick={openCreate} className="btn-primary btn-sm"><Plus size={14} /> Ajouter</button>}
      />

      <div className="card p-4">
        <input className="input" placeholder="Rechercher nom, code ou responsable..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Nom</th>
              <th>Code</th>
              <th>Responsable</th>
              <th>Enseignants</th>
              <th>Matières</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((d) => (
              <tr key={d.id}>
                <td>{d.nom_departement}</td>
                <td><span className="badge-slate font-mono">{d.code_departement}</span></td>
                <td>{d.responsable || '—'}</td>
                <td>{d.nb_enseignants}</td>
                <td>{d.nb_matieres}</td>
                <td className="text-center">
                  <button onClick={() => openEdit(d)} className="p-1.5 rounded-lg hover:bg-amber-50 text-slate-500"><Pencil size={14} /></button>
                  <button onClick={() => remove(d.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-slate-500"><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="relative bg-white rounded-2xl shadow-dropdown p-5 w-full max-w-lg">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold">{editing ? 'Modifier département' : 'Créer département'}</h3>
              <button onClick={() => setOpen(false)}><X size={16} /></button>
            </div>
            <div className="space-y-3">
              <input className="input" placeholder="Nom du département" value={form.nom_departement} onChange={(e) => setForm((p) => ({ ...p, nom_departement: e.target.value }))} />
              <input className="input" placeholder="Code (ex: INFO)" value={form.code_departement} onChange={(e) => setForm((p) => ({ ...p, code_departement: e.target.value.toUpperCase() }))} />
              <input className="input" placeholder="Responsable (optionnel)" value={form.responsable} onChange={(e) => setForm((p) => ({ ...p, responsable: e.target.value }))} />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn-secondary" onClick={() => setOpen(false)} disabled={saving}>Annuler</button>
              <button className="btn-primary" onClick={save} disabled={saving}>
                {saving ? 'Enregistrement...' : editing ? 'Mettre à jour' : 'Créer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DepartementsPage;
