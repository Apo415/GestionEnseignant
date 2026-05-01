// frontend/src/components/Layout/Header.jsx

import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Menu, Bell, CheckCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { notifications as notificationsApi } from '../../services/api';

// Titres des pages selon la route active
const TITRES_PAGES = {
  '/dashboard':    { titre: 'Tableau de bord',     sous: 'Vue d\'ensemble et statistiques' },
  '/enseignants':  { titre: 'Enseignants',          sous: 'Gestion des profils enseignants' },
  '/matieres':     { titre: 'Matières',             sous: 'Gestion des cours et filières' },
  '/heures':       { titre: 'Heures effectuées',    sous: 'Suivi des séances de cours' },
  '/validations':  { titre: 'Validation RH',        sous: 'Contrôle et validation des séances' },
  '/heures/saisie':{ titre: 'Saisie de séance',     sous: 'Enregistrer une nouvelle séance' },
  '/departements': { titre: 'Départements',         sous: 'Structure pédagogique' },
  '/utilisateurs': { titre: 'Utilisateurs',         sous: 'Gestion des comptes d\'accès' },
  '/parametres':   { titre: 'Paramètres',           sous: 'Configuration du système' },
  '/mon-profil':   { titre: 'Mon profil',           sous: 'Vos informations et récapitulatif' },
  '/mes-heures':   { titre: 'Mes heures',           sous: 'Historique de vos séances' },
  '/exports':      { titre: 'Exports & Rapports',   sous: 'Génération des documents' },
};

const Header = ({ onToggleSidebar }) => {
  const { user }   = useAuth();
  const location   = useLocation();
  const [openNotif, setOpenNotif] = useState(false);
  const [notifItems, setNotifItems] = useState([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifRef = useRef(null);

  const STORAGE_KEY = useMemo(
    () => `gestion_heures_notif_last_seen_${user?.id || 'guest'}`,
    [user?.id]
  );

  const chargerNotifications = async () => {
    if (!user?.id) return;
    setNotifLoading(true);
    try {
      const unreadSince = localStorage.getItem(STORAGE_KEY);
      const { data } = await notificationsApi.getAll({ limit: 12, unread_since: unreadSince || undefined });
      setNotifItems(data.data || []);
      setUnreadCount(Number(data.unread_count || 0));
    } catch {
      // silencieux pour ne pas perturber le header
    } finally {
      setNotifLoading(false);
    }
  };

  useEffect(() => {
    chargerNotifications();
    const id = setInterval(chargerNotifications, 30000);
    return () => clearInterval(id);
  }, [user?.id]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setOpenNotif(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const marquerCommeLu = () => {
    localStorage.setItem(STORAGE_KEY, new Date().toISOString());
    setUnreadCount(0);
  };

  const pageInfo = TITRES_PAGES[location.pathname] || { titre: 'GestionHeures', sous: '' };

  return (
    <header className="
      sticky top-0 z-10 bg-white border-b border-slate-100
      flex items-center gap-4 px-4 lg:px-6 h-16
      shadow-sm
    ">
      {/* Bouton menu mobile */}
      <button
        onClick={onToggleSidebar}
        className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors"
      >
        <Menu size={20} />
      </button>

      {/* Titre de la page */}
      <div className="flex-1 min-w-0">
        <h1 className="text-base font-bold text-slate-800 leading-tight truncate">
          {pageInfo.titre}
        </h1>
        {pageInfo.sous && (
          <p className="text-xs text-slate-400 truncate hidden sm:block">
            {pageInfo.sous}
          </p>
        )}
      </div>

      {/* Actions droite */}
      <div className="flex items-center gap-2">
        {/* Cloche notifications */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => {
              const next = !openNotif;
              setOpenNotif(next);
              if (next) marquerCommeLu();
            }}
            className="
              relative p-2 rounded-lg text-slate-500
              hover:bg-slate-100 transition-colors
            "
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="
                absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1
                bg-red-500 text-white rounded-full text-[10px]
                flex items-center justify-center font-bold
              ">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {openNotif && (
            <div className="absolute right-0 mt-2 w-[360px] max-w-[90vw] bg-white border border-slate-200 rounded-xl shadow-dropdown z-40 overflow-hidden">
              <div className="px-3 py-2.5 border-b border-slate-100 flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-700">Notifications</p>
                <button
                  onClick={marquerCommeLu}
                  className="text-xs text-slate-500 hover:text-slate-700 inline-flex items-center gap-1"
                >
                  <CheckCheck size={12} />
                  Tout marquer lu
                </button>
              </div>

              <div className="max-h-80 overflow-y-auto">
                {notifLoading ? (
                  <div className="p-4 text-sm text-slate-500">Chargement...</div>
                ) : notifItems.length === 0 ? (
                  <div className="p-4 text-sm text-slate-400">Aucune notification récente.</div>
                ) : (
                  notifItems.map((n) => (
                    <div key={n.id} className="px-3 py-2.5 border-b border-slate-50 last:border-b-0 hover:bg-slate-50">
                      <p className="text-sm font-medium text-slate-700">{n.titre}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{n.message}</p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        {new Date(n.created_at).toLocaleString('fr-FR')} - {n.auteur}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Info utilisateur */}
        <div className="
          hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200
        ">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
            style={{ background: '#185FA5' }}
          >
            {user?.nom_complet?.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?'}
          </div>
          <div className="hidden md:block leading-tight">
            <p className="text-xs font-semibold text-slate-700 truncate max-w-[120px]">
              {user?.nom_complet}
            </p>
            <p className="text-[10px] text-slate-400 capitalize">{user?.role}</p>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
