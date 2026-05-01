// frontend/src/pages/LoginPage.jsx

import { useState, useEffect } from 'react';
import { Eye, EyeOff, GraduationCap, AlertCircle, Lock, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const LoginPage = () => {
  const { login, isLoading, error, clearError } = useAuth();

  const [form, setForm]               = useState({ login: '', mot_de_passe: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError]   = useState('');

  useEffect(() => { clearError(); }, []);

  const erreurAffichee = localError || error;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    if (localError) setLocalError('');
    if (error) clearError();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    if (!form.login.trim())    { setLocalError('Veuillez saisir votre identifiant.'); return; }
    if (!form.mot_de_passe)    { setLocalError('Veuillez saisir votre mot de passe.'); return; }
    await login(form);
  };

  const remplirDemo = (l, mdp) => {
    setForm({ login: l, mot_de_passe: mdp });
    setLocalError('');
    clearError();
  };

  return (
    <div className="min-h-screen flex" style={{ background: '#f0f4f8' }}>

      {/* ── Panneau gauche décoratif ──────────────────────────────────── */}
      <div
        className="hidden lg:flex flex-col justify-between w-[45%] p-12 relative overflow-hidden"
        style={{ background: 'linear-gradient(145deg, #0f2d52 0%, #185FA5 55%, #1e74c8 100%)' }}
      >
        {/* Cercles décoratifs */}
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full opacity-10"
          style={{ background: 'radial-gradient(circle, #fff 0%, transparent 70%)' }} />
        <div className="absolute -bottom-32 -right-16 w-80 h-80 rounded-full opacity-10"
          style={{ background: 'radial-gradient(circle, #fff 0%, transparent 70%)' }} />

        {/* Logo */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
            <GraduationCap size={22} className="text-white" />
          </div>
          <span className="text-white font-bold text-lg tracking-tight">GestionHeures</span>
        </div>

        {/* Texte central */}
        <div className="relative z-10 space-y-4">
          <div className="w-12 h-1 bg-white/30 rounded-full" />
          <h1 className="text-4xl font-bold text-white leading-snug">
            Gestion des heures<br />
            <span className="text-white/70">d'enseignement</span>
          </h1>
          <p className="text-white/60 text-base leading-relaxed max-w-xs">
            Suivi des séances, calcul des heures complémentaires
            et états de paiement pour l'enseignement supérieur.
          </p>
        </div>

        {/* Stats décoratifs */}
        <div className="relative z-10 grid grid-cols-3 gap-4">
          {[
            { val: '3',    label: 'Rôles'   },
            { val: 'PDF',  label: 'Exports' },
            { val: 'XLSX', label: 'Excel'   },
          ].map(({ val, label }) => (
            <div key={label} className="bg-white/10 rounded-xl p-3 text-center">
              <p className="text-white font-bold text-lg">{val}</p>
              <p className="text-white/50 text-xs mt-0.5">{label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Panneau droit — formulaire ────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-sm animate-fade-in">

          {/* Logo mobile uniquement */}
          <div className="lg:hidden flex items-center gap-2 justify-center mb-8">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: '#185FA5' }}>
              <GraduationCap size={20} className="text-white" />
            </div>
            <span className="font-bold text-slate-800 text-lg">GestionHeures</span>
          </div>

          {/* Card formulaire */}
          <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-8">
            <div className="mb-7">
              <h2 className="text-xl font-bold text-slate-800">Connexion</h2>
              <p className="text-sm text-slate-400 mt-1">Accédez à votre espace de gestion</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>

              {/* Login */}
              <div>
                <label htmlFor="login" className="label">Identifiant</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                    <User size={15} />
                  </span>
                  <input
                    id="login" name="login" type="text"
                    autoComplete="username" autoFocus
                    value={form.login} onChange={handleChange}
                    placeholder="Votre identifiant"
                    className={`input pl-9 ${erreurAffichee ? 'input-error' : ''}`}
                    disabled={isLoading}
                  />
                </div>
              </div>

              {/* Mot de passe */}
              <div>
                <label htmlFor="mot_de_passe" className="label">Mot de passe</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                    <Lock size={15} />
                  </span>
                  <input
                    id="mot_de_passe" name="mot_de_passe"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={form.mot_de_passe} onChange={handleChange}
                    placeholder="••••••••"
                    className={`input pl-9 pr-10 ${erreurAffichee ? 'input-error' : ''}`}
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400
                               hover:text-slate-600 transition-colors"
                    tabIndex={-1}
                    aria-label={showPassword ? 'Masquer' : 'Afficher'}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {/* Erreur */}
              {erreurAffichee && (
                <div className="alert-error animate-fade-in">
                  <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  <span>{erreurAffichee}</span>
                </div>
              )}

              {/* Submit */}
              <button
                type="submit" disabled={isLoading}
                className="btn-primary w-full py-2.5 mt-2 justify-center"
              >
                {isLoading
                  ? <><span className="spinner w-3.5 h-3.5" /><span>Connexion…</span></>
                  : 'Se connecter'
                }
              </button>
            </form>

            {/* Comptes démo */}
            <div className="mt-6 pt-5 border-t border-slate-100">
              <p className="text-xs text-slate-400 mb-3 font-medium text-center uppercase tracking-wide">
                Comptes de démonstration
              </p>
              <div className="space-y-1.5">
                {[
                  { login: 'admin',    mdp: 'password123', role: 'Admin',      color: 'bg-amber-400'   },
                  { login: 'rh.konan', mdp: 'password123', role: 'RH',         color: 'bg-emerald-500' },
                  { login: 'ens.yao',  mdp: 'password123', role: 'Enseignant', color: 'bg-sky-500'     },
                ].map(({ login: l, mdp, role, color }) => (
                  <button
                    key={l} type="button" disabled={isLoading}
                    onClick={() => remplirDemo(l, mdp)}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg
                               hover:bg-slate-50 text-left transition-colors
                               border border-slate-100 disabled:opacity-50"
                  >
                    <span className={`w-6 h-6 rounded-md flex items-center justify-center
                                     text-[10px] font-bold shrink-0 text-white ${color}`}>
                      {role[0]}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-700">{l}</p>
                      <p className="text-[10px] text-slate-400">{role} · {mdp}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="text-center text-xs text-slate-400 mt-5">
            © {new Date().getFullYear()} GestionHeures · Enseignement Supérieur
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
