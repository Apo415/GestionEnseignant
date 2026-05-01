// frontend/src/App.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Routeur principal — routes publiques, protégées et layout global
// ─────────────────────────────────────────────────────────────────────────────

import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import AppLayout   from './components/Layout/AppLayout';

// ── Pages (imports lazy pour le code splitting) ───────────────────────────────
import { lazy, Suspense } from 'react';

const LoginPage          = lazy(() => import('./pages/LoginPage'));
const DashboardPage      = lazy(() => import('./pages/DashboardPage'));
const EnseignantsPage    = lazy(() => import('./pages/EnseignantsPage'));
const EnseignantDetailPage = lazy(() => import('./pages/EnseignantDetailPage'));
const HeuresPage         = lazy(() => import('./pages/HeuresPage'));
const SaisiePage         = lazy(() => import('./pages/SaisiePage'));
const MatieresPage       = lazy(() => import('./pages/MatieresPage'));
const DepartementsPage   = lazy(() => import('./pages/DepartementsPage'));
const MonProfilPage      = lazy(() => import('./pages/MonProfilPage'));
const MesHeuresPage      = lazy(() => import('./pages/MesHeuresPage'));
const ParametresPage     = lazy(() => import('./pages/ParametresPage'));
const UtilisateursPage   = lazy(() => import('./pages/UtilisateursPage'));
const ExportsPage        = lazy(() => import('./pages/ExportsPage'));
const ValidationsPage    = lazy(() => import('./pages/ValidationsPage'));

// =============================================================================
// SPINNER DE CHARGEMENT (Suspense fallback)
// =============================================================================
const PageLoader = () => (
  <div className="flex items-center justify-center h-full min-h-[300px]">
    <div className="flex flex-col items-center gap-3">
      <div
        className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-primary animate-spin"
        style={{ borderTopColor: '#185FA5' }}
      />
      <p className="text-sm text-slate-400 font-medium">Chargement...</p>
    </div>
  </div>
);

// =============================================================================
// ÉCRAN DE CHARGEMENT INITIAL (pendant la restauration de session)
// =============================================================================
const AppLoader = () => (
  <div
    className="fixed inset-0 flex items-center justify-center"
    style={{ background: 'linear-gradient(135deg, #0f2d52 0%, #185FA5 100%)' }}
  >
    <div className="flex flex-col items-center gap-4 text-white">
      <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center">
        <span className="text-2xl font-black">GH</span>
      </div>
      <div className="w-8 h-8 rounded-full border-3 border-white/30 border-t-white animate-spin" />
      <p className="text-sm text-white/70">Restauration de la session...</p>
    </div>
  </div>
);

// =============================================================================
// PROTECTED ROUTE — vérifie auth + rôle
// =============================================================================
/**
 * @param {string[]} roles  Rôles autorisés. Vide = tous les rôles authentifiés.
 * @param {string}   redirectTo  Page de redirection si non autorisé
 */
const ProtectedRoute = ({ roles = [], redirectTo = '/login' }) => {
  const { isAuthenticated, isLoading, user } = useAuth();

  // Pendant la vérification du token
  if (isLoading) return <AppLoader />;

  // Non authentifié
  if (!isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  // Rôle non autorisé
  if (roles.length > 0 && !roles.includes(user?.role)) {
    // Redirection intelligente selon le rôle
    const fallback = user?.role === 'enseignant' ? '/mon-profil' : '/dashboard';
    return <Navigate to={fallback} replace />;
  }

  return <Outlet />;
};

// =============================================================================
// PUBLIC ROUTE — redirige les utilisateurs déjà connectés
// =============================================================================
const PublicRoute = () => {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) return <AppLoader />;

  if (isAuthenticated) {
    const dest = user?.role === 'enseignant' ? '/mon-profil' : '/dashboard';
    return <Navigate to={dest} replace />;
  }

  return <Outlet />;
};

// =============================================================================
// LAYOUT ROUTE — entoure les pages protégées avec AppLayout
// =============================================================================
const LayoutRoute = () => (
  <AppLayout>
    <Suspense fallback={<PageLoader />}>
      <Outlet />
    </Suspense>
  </AppLayout>
);

// =============================================================================
// APP
// =============================================================================
const App = () => {
  return (
    <Routes>

      {/* ── Routes publiques ───────────────────────────────────────────── */}
      <Route element={<PublicRoute />}>
        <Route
          path="/login"
          element={
            <Suspense fallback={<AppLoader />}>
              <LoginPage />
            </Suspense>
          }
        />
      </Route>

      {/* ── Racine → redirection intelligente ────────────────────────── */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />

      {/* ── Routes protégées avec layout ─────────────────────────────── */}

      {/* Admin + RH */}
      <Route element={<ProtectedRoute roles={['admin', 'rh']} />}>
        <Route element={<LayoutRoute />}>
          <Route path="/dashboard"    element={<DashboardPage />} />
          <Route path="/heures"       element={<HeuresPage />} />
          <Route path="/validations"  element={<ValidationsPage />} />
          <Route path="/heures/saisie"element={<SaisiePage />} />
          <Route path="/exports"      element={<ExportsPage />} />
        </Route>
      </Route>

      {/* Admin + RH — Enseignants et Matières */}
      <Route element={<ProtectedRoute roles={['admin', 'rh']} />}>
        <Route element={<LayoutRoute />}>
          <Route path="/enseignants"        element={<EnseignantsPage />} />
          <Route path="/enseignants/:id"    element={<EnseignantDetailPage />} />
          <Route path="/matieres"           element={<MatieresPage />} />
          <Route path="/departements"       element={<DepartementsPage />} />
        </Route>
      </Route>

      {/* Admin uniquement */}
      <Route element={<ProtectedRoute roles={['admin']} />}>
        <Route element={<LayoutRoute />}>
          <Route path="/utilisateurs" element={<UtilisateursPage />} />
          <Route path="/parametres"   element={<ParametresPage />} />
        </Route>
      </Route>

      {/* Enseignant — son espace personnel */}
      <Route element={<ProtectedRoute roles={['enseignant']} />}>
        <Route element={<LayoutRoute />}>
          <Route path="/mon-profil"  element={<MonProfilPage />} />
          <Route path="/mes-heures"  element={<MesHeuresPage />} />
        </Route>
      </Route>

      {/* ── 404 ──────────────────────────────────────────────────────── */}
      <Route
        path="*"
        element={
          <div className="flex items-center justify-center h-screen bg-slate-50">
            <div className="text-center">
              <p className="text-8xl font-black text-slate-200">404</p>
              <p className="text-xl font-semibold text-slate-600 mt-2">Page introuvable</p>
              <a
                href="/dashboard"
                className="mt-4 inline-block text-sm font-medium text-primary hover:underline"
                style={{ color: '#185FA5' }}
              >
                Retour au tableau de bord
              </a>
            </div>
          </div>
        }
      />

    </Routes>
  );
};

export default App;
