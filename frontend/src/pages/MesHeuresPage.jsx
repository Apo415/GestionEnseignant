import { useCallback, useEffect, useMemo, useState } from 'react';
import { heures as heuresApi, getErrorMessage } from '../services/api';
import { LoadingSpinner, ErrorState, SectionHeader } from '../components/UI';

const MesHeuresPage = () => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [type, setType] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page: 1, limit: 200 };
      if (type) params.type = type;
      if (fromDate) params.dateDebut = fromDate;
      if (toDate) params.dateFin = toDate;
      const res = await heuresApi.getAll(params);
      setRows(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [type, fromDate, toDate]);

  useEffect(() => { load(); }, [load]);

  const totalBrut = useMemo(() => rows.reduce((s, r) => s + Number(r.duree || 0), 0), [rows]);
  const totalEquiv = useMemo(
    () => rows.reduce((s, r) => s + Number(r.duree || 0) * ({ CM: 1.5, TD: 1, TP: 0.75 }[r.type_heure] || 1), 0),
    [rows]
  );

  if (loading) return <LoadingSpinner message="Chargement de vos heures..." className="py-24" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <SectionHeader
        titre={`Mes heures (${rows.length} séance${rows.length > 1 ? 's' : ''})`}
        sous={`Total brut: ${totalBrut.toFixed(1)}h | Total équivalent: ${totalEquiv.toFixed(2)}h`}
      />

      <div className="card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">Tous types</option>
          <option value="CM">CM</option>
          <option value="TD">TD</option>
          <option value="TP">TP</option>
        </select>
        <input className="input" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        <input className="input" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
      </div>

      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Matière</th>
              <th>Filière</th>
              <th>Classe</th>
              <th>Début</th>
              <th>Fin</th>
              <th>Type</th>
              <th className="text-right">Durée</th>
              <th className="text-right">Équivalent</th>
              <th>Salle</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{new Date(r.date_cours).toLocaleDateString('fr-FR')}</td>
                <td>{r.matiere_intitule}</td>
                <td>{r.filiere || '—'}</td>
                <td>{r.niveau || '—'}</td>
                <td>{r.heure_debut || '—'}</td>
                <td>{r.heure_fin || '—'}</td>
                <td>{r.type_heure}</td>
                <td className="text-right">{Number(r.duree).toFixed(1)}h</td>
                <td className="text-right">
                  {(Number(r.duree) * ({ CM: 1.5, TD: 1, TP: 0.75 }[r.type_heure] || 1)).toFixed(2)}h
                </td>
                <td>{r.salle || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default MesHeuresPage;
