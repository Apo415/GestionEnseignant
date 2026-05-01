import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { enseignants as enseignantsApi, getErrorMessage } from '../services/api';
import { LoadingSpinner, ErrorState, SectionHeader } from '../components/UI';

const EnseignantDetailPage = () => {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [resume, setResume] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [enseignantRes, resumeRes] = await Promise.all([
        enseignantsApi.getById(id),
        enseignantsApi.getHeuresResume(id),
      ]);
      setData(enseignantRes.data.data);
      setResume(resumeRes.data.data?.resume || null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingSpinner message="Chargement du profil enseignant..." className="py-24" />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return <ErrorState message="Enseignant introuvable." onRetry={load} />;

  return (
    <div className="space-y-5">
      <SectionHeader
        titre={`${data.prenom} ${data.nom}`}
        sous={`${data.grade} | ${data.statut === 'permanent' ? 'Permanent' : 'Vacataire'} | ${data.nom_departement}`}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="card p-4">
          <p className="text-xs text-slate-400 uppercase">Taux horaire</p>
          <p className="text-xl font-bold text-slate-800">{Number(data.taux_horaire).toLocaleString('fr-FR')} FCFA</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-slate-400 uppercase">Heures contrat</p>
          <p className="text-xl font-bold text-slate-800">{Number(data.heures_contrat).toFixed(1)}h</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-slate-400 uppercase">Téléphone</p>
          <p className="text-xl font-bold text-slate-800">{data.telephone || '—'}</p>
        </div>
      </div>

      {resume && (
        <div className="card p-5">
          <h3 className="text-base font-bold text-slate-800 mb-3">Résumé des heures</h3>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div><p className="text-xs text-slate-400">Brut</p><p className="font-bold">{Number(resume.total_heures_brut).toFixed(1)}h</p></div>
            <div><p className="text-xs text-slate-400">Équiv.</p><p className="font-bold">{Number(resume.total_heures_equiv).toFixed(1)}h</p></div>
            <div><p className="text-xs text-slate-400">Normales</p><p className="font-bold">{Number(resume.heures_normales).toFixed(1)}h</p></div>
            <div><p className="text-xs text-slate-400">Complémentaires</p><p className="font-bold">{Number(resume.heures_complementaires).toFixed(1)}h</p></div>
            <div><p className="text-xs text-slate-400">Montant</p><p className="font-bold">{Number(resume.montant_complementaires).toLocaleString('fr-FR')} FCFA</p></div>
          </div>
        </div>
      )}

      <div className="card p-5">
        <h3 className="text-base font-bold text-slate-800 mb-3">Matières affectées ({data.matieres?.length || 0})</h3>
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>Intitulé</th>
                <th>Niveau</th>
                <th>Filière</th>
                <th>Année</th>
              </tr>
            </thead>
            <tbody>
              {(data.matieres || []).map((m) => (
                <tr key={m.id}>
                  <td>{m.intitule_cours}</td>
                  <td>{m.niveau}</td>
                  <td>{m.filiere}</td>
                  <td>{m.annee_libelle}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default EnseignantDetailPage;
