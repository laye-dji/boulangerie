// import React, { useContext } from 'react';
// import { Link, useNavigate, useLocation } from 'react-router-dom';
// import { AuthContext } from '../App';

// export default function Navbar() {
//   const { user, setUser } = useContext(AuthContext);
//   const navigate = useNavigate();
//   const location = useLocation();

//   if (!user) return null;

//   const logout = () => {
//     localStorage.removeItem('token');
//     localStorage.removeItem('user');
//     setUser(null);
//     navigate('/login');
//   };

//   const isSuperAdmin = user.role === 'super_admin';

//   const links = [
//     ...(isSuperAdmin
//       ? [{ to: '/admin', label: 'Vue globale', icon: '🌐' }]
//       : [{ to: '/boutique', label: 'Ma boutique', icon: '🏪' }]),
//     { to: '/stock', label: 'Stock', icon: '📦' },
//     { to: '/recettes', label: 'Recettes', icon: '📖' },
//     { to: '/ventes', label: 'Ventes', icon: '💰' },
//     ...(isSuperAdmin
//       ? [
//           { to: '/boutiques', label: 'Boutiques', icon: '🏬' },
//           { to: '/utilisateurs', label: 'Utilisateurs', icon: '👥' },
//         ]
//       : []),
//   ];

//   const initial = user.nom.charAt(0).toUpperCase();
//   const roleLabel =
//     user.role === 'super_admin' ? 'Super Admin'
//     : user.role === 'admin' ? 'Admin'
//     : 'Employé';

//   return (
//     <nav className="navbar">
//       <Link to="/" className="navbar-brand">
//          BoulangerieApp
//       </Link>

//       <div className="navbar-links">
//         {links.map(l => (
//           <Link
//             key={l.to}
//             to={l.to}
//             className={`navbar-link ${location.pathname === l.to ? 'active' : ''}`}
//           >
//             <span>{l.icon}</span>
//             {l.label}
//           </Link>
//         ))}
//       </div>

//       <div className="navbar-user">
//         <div className="navbar-avatar">{initial}</div>
//         <div className="navbar-user-info">
//           <div className="navbar-user-name">{user.nom}</div>
//           <div className="navbar-user-role">{roleLabel}</div>
//         </div>
//         <button onClick={logout} className="btn-logout">Déconnexion</button>
//       </div>
//     </nav>
//   );
// }

import React, { useContext, useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AuthContext } from '../App';

export default function Navbar() {
  const { user, setUser } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  // Ferme le menu à chaque changement de page
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  // Bloque le scroll du body quand le menu mobile est ouvert
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  if (!user) return null;

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setOpen(false);
    navigate('/login');
  };

  const isSuperAdmin = user.role === 'super_admin';

 const links = [
  ...(isSuperAdmin
    ? [
        { to: '/admin', label: 'Vue globale',  },
        { to: '/suivi', label: 'Suivi',},
        { to: '/carte', label: 'Carte',  },
        { to: '/boutiques', label: 'Boutiques', },
        { to: '/utilisateurs', label: 'Utilisateurs',  },
        { to: '/demandes-suivi', label: 'Demandes', icon: '📬' },
      ]
    : [
        { to: '/boutique', label: 'Ma boutique', },
        { to: '/production', label: 'Production',  },
        { to: '/ventes', label: 'Ventes',  },
        { to: '/bilan', label: 'Bilan', }, 
        { to: '/employes', label: 'Équipe', },
        { to: '/parametres', label: 'Paramètres', icon: '⚙️' },
        { to: '/rendements', label: 'Rendements', icon: '📈' },
      ]),
];

  const initial = user.nom.charAt(0).toUpperCase();
  const roleLabel =
    user.role === 'super_admin' ? 'Super Admin'
    : user.role === 'admin' ? 'Admin'
    : 'Employé';

  return (
    <>
      <nav className="navbar">
        <Link to="/" className="navbar-brand">
           BoulangerieApp
        </Link>

        {/* Liens horizontaux (desktop uniquement) */}
        <div className="navbar-links">
          {links.map(l => (
            <Link
              key={l.to}
              to={l.to}
              className={`navbar-link ${location.pathname === l.to ? 'active' : ''}`}
            >
              {/* <span>{l.icon}</span> */}
              {l.label}
            </Link>
          ))}
        </div>

        {/* Zone user (desktop uniquement) */}
        <div className="navbar-user">
          <div className="navbar-avatar">{initial}</div>
          <div className="navbar-user-info">
            <div className="navbar-user-name">{user.nom}</div>
            <div className="navbar-user-role">{roleLabel}</div>
          </div>
          <button onClick={logout} className="btn-logout">Déconnexion</button>
        </div>

        {/* Burger (mobile uniquement) */}
        <button
          className={`navbar-burger ${open ? 'open' : ''}`}
          onClick={() => setOpen(o => !o)}
          aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'}
          aria-expanded={open}
        >
          <span />
          <span />
          <span />
        </button>
      </nav>

      {/* Menu mobile déroulant */}
      <div className={`navbar-mobile ${open ? 'open' : ''}`}>
        <div className="navbar-mobile-user">
          <div className="navbar-avatar">{initial}</div>
          <div>
            <div className="navbar-user-name">{user.nom}</div>
            <div className="navbar-user-role">{roleLabel}</div>
          </div>
        </div>

        <div className="navbar-mobile-links">
          {links.map(l => (
            <Link
              key={l.to}
              to={l.to}
              className={`navbar-mobile-link ${location.pathname === l.to ? 'active' : ''}`}
            >
              {/* <span style={{ fontSize: 18 }}>{l.icon}</span> */}
              {l.label}
            </Link>
          ))}
        </div>

        <button onClick={logout} className="navbar-mobile-logout">
          🚪 Déconnexion
        </button>
      </div>

      {/* Overlay sombre derrière le menu mobile */}
      {open && (
        <div
          className="navbar-mobile-overlay"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}
    </>
  );
}