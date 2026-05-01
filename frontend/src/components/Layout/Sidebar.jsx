// frontend/src/components/Layout/Sidebar.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Navigation latérale fixe — menu selon le rôle utilisateur
// ─────────────────────────────────────────────────────────────────────────────

import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Users, BookOpen, Clock, Settings,
  UserCircle, FileText, BarChart2, LogOut, GraduationCap,
  Building2, CalendarDays, ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

// =============================================================================
// CONFIGURATION DES MENUS PAR RÔLE
// =============================================================================
const MENU_ADMIN = [
  {
    label:   'Principal',
    items: [
      { to: '/dashboard',    icon: LayoutDashboard, label: 'Tableau de bord' },
    ],
  },
  {
    label:   'Gestion',
    items: [
      { to: '/enseignants',  icon: GraduationCap,   label: 'Enseignants'    },
      { to: '/matieres',     icon: BookOpen,         label: 'Matières'       },
      { to: '/heures',       icon: Clock,            label: 'Heures', exact: true },
      { to: '/validations',  icon: FileText,         label: 'Validation RH'  },
      { to: '/departements', icon: Building2,        label: 'Départements'   },
    ],
  },
  {
    label:   'Administration',
    items: [
      { to: '/utilisateurs', icon: Users,            label: 'Utilisateurs'   },
      { to: '/parametres',   icon: Settings,         label: 'Paramètres'     },
    ],
  },
];

const MENU_RH = [
  {
    label:   'Principal',
    items: [
      { to: '/dashboard',    icon: LayoutDashboard,  label: 'Tableau de bord' },
    ],
  },
  {
    label:   'Activité',
    items: [
      { to: '/heures',       icon: Clock,            label: 'Heures', exact: true },
      { to: '/validations',  icon: CalendarDays,     label: 'Validation RH'    },
      { to: '/heures/saisie',icon: FileText,         label: 'Saisie de séance' },
      { to: '/enseignants',  icon: GraduationCap,    label: 'Enseignants'      },
      { to: '/matieres',     icon: BookOpen,         label: 'Matières'         },
    ],
  },
  {
    label:   'Rapports',
    items: [
      { to: '/exports',      icon: BarChart2,        label: 'Exports & Rapports'},
    ],
  },
];

const MENU_ENSEIGNANT = [
  {
    label:   'Mon espace',
    items: [
      { to: '/mon-profil',   icon: UserCircle,       label: 'Mon profil'       },
      { to: '/mes-heures',   icon: Clock,            label: 'Mes heures'       },
    ],
  },
];

const MENUS_PAR_ROLE = {
  admin:      MENU_ADMIN,
  rh:         MENU_RH,
  enseignant: MENU_ENSEIGNANT,
};

const LABELS_ROLE = {
  admin:      'Administrateur',
  rh:         'Responsable RH',
  enseignant: 'Enseignant(e)',
};

const COULEURS_ROLE = {
  admin:      'bg-orange-500/20 text-orange-200',
  rh:         'bg-emerald-500/20 text-emerald-200',
  enseignant: 'bg-sky-500/20 text-sky-200',
};

// =============================================================================
// COMPOSANT NavItem
// =============================================================================
const NavItem = ({ to, icon: Icon, label, exact, onClick }) => {
  const location = useLocation();
  // Actif si exact ou si sous-route (ex: /heures/saisie → /heures actif aussi, sauf si exact: true)
  const isActive = exact
    ? location.pathname === to
    : location.pathname === to || (to !== '/dashboard' && location.pathname.startsWith(to + '/'));

  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={`
        group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium
        transition-all duration-200 relative
        ${isActive
          ? 'bg-[#2a1a24] text-white shadow-inner'
          : 'text-slate-300 hover:text-white hover:bg-white/5'
        }
      `}
    >
      {/* Indicateur actif */}
      {isActive && (
        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-[#ff6a2b] rounded-r-full" />
      )}

      <Icon
        size={17}
        className={`shrink-0 transition-colors ${
          isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'
        }`}
      />
      <span className="flex-1 truncate">{label}</span>

      {isActive && (
        <ChevronRight size={13} className="text-white/40 shrink-0" />
      )}
    </NavLink>
  );
};

// =============================================================================
// COMPOSANT PRINCIPAL Sidebar
// =============================================================================
const Sidebar = ({ isOpen, onClose }) => {
  const { user, logout } = useAuth();
  const menu             = MENUS_PAR_ROLE[user?.role] || [];

  // Initiales de l'utilisateur pour l'avatar
  const initiales = user?.nom_complet
    ?.split(' ')
    .map(w => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || '?';

  return (
    <>
      {/* Overlay mobile */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-20 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 h-full z-30
          flex flex-col
          w-64 shrink-0
          transition-transform duration-300 ease-in-out
          lg:translate-x-0 lg:static lg:z-auto
          ${isOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
        style={{ background: 'linear-gradient(180deg, #0c1028 0%, #141a3a 60%, #1c2348 100%)' }}
      >
        {/* ── Logo / En-tête sidebar ──────────────────────────────────────── */}
        <div className="flex items-center gap-3 px-5 py-5 border-b border-white/10">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-lg"
            style={{ background: 'rgba(255,255,255,0.15)' }}
          >
            <GraduationCap size={20} className="text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-white text-sm font-bold leading-tight truncate">
              GestionHeures
            </p>
            <p className="text-slate-300 text-[11px] leading-tight truncate">
              Enseignement Supérieur
            </p>
          </div>
        </div>

        {/* ── Navigation ─────────────────────────────────────────────────── */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5 scrollbar-hide">
          {menu.map((section) => (
            <div key={section.label}>
              {/* Titre de section */}
              <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                {section.label}
              </p>

              <div className="space-y-0.5">
                {section.items.map((item) => (
                  <NavItem
                    key={item.to}
                    {...item}
                    onClick={() => { if (window.innerWidth < 1024) onClose?.(); }}
                  />
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* ── Utilisateur connecté ────────────────────────────────────────── */}
        <div className="border-t border-white/10 p-3 space-y-2">
          {/* Bloc utilisateur */}
          <div className="flex items-center gap-3 px-2 py-2 rounded-xl bg-white/5">
            {/* Avatar initiales */}
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold text-white shrink-0 shadow"
              style={{ background: 'rgba(255,255,255,0.2)' }}
            >
              {initiales}
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-white text-sm font-medium truncate leading-tight">
                {user?.nom_complet}
              </p>
              {/* Badge rôle */}
              <span className={`
                inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded-md mt-0.5
                ${COULEURS_ROLE[user?.role] || 'bg-slate-400/20 text-slate-300'}
              `}>
                {LABELS_ROLE[user?.role] || user?.role}
              </span>
            </div>
          </div>

          {/* Bouton déconnexion */}
          <button
            onClick={logout}
            className="
              w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl
              text-slate-300 hover:text-white hover:bg-red-500/20
              text-sm font-medium transition-all duration-200 group
            "
          >
            <LogOut size={16} className="group-hover:text-red-400 transition-colors" />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
