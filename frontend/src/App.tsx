import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import DashboardAdmin from './pages/DashboardAdmin';
import DashboardBoutique from './pages/DashboardBoutique';
import Stock from './pages/Stock';
import Ventes from './pages/Ventes';
import Recettes from './pages/Recettes';
import Navbar from './components/Navbar';
import { User } from './api';
import Boutiques from './pages/Boutiques';
import Utilisateurs from './pages/Utilisateurs';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';

import Production from './pages/Production';
import Employes from './pages/Employes';
import Suivi from './pages/Suivi';
import Carte from './pages/Carte';

import Bilan from './pages/Bilan';

import Parametres from './pages/Parametres';
import DemandesSuivi from './pages/DemandesSuivi';

import Rendements from './pages/Rendements';

import PwaInstallButton from './components/PwaInstallButton';

import 'leaflet/dist/leaflet.css';

export const AuthContext = React.createContext<{
  user: User | null;
  setUser: (u: User | null) => void;
}>({ user: null, setUser: () => {} });

function RequireAuth({ children, role }: { children: JSX.Element; role?: string }) {
  const { user } = React.useContext(AuthContext);
  if (!user) return <Navigate to="/login" />;
  if (role && user.role !== role) return <Navigate to="/" />;
  return children;
}

// Dans le composant Layout :
function Layout({ children }: { children: JSX.Element }) {
  return (
    <>
      <Navbar />
      <main style={{ minHeight: 'calc(100vh - 60px)', background: '#faf7f4' }}>
        {children}
      </main>
      <PwaInstallButton />  {/* ✅ Bouton d'installation cross-browser */}
    </>
  );
}

function HomeRedirect() {
  const { user } = React.useContext(AuthContext);
  if (!user) return <Navigate to="/login" />;
  return user.role === 'super_admin'
    ? <Navigate to="/admin" />
    : <Navigate to="/boutique" />;
}

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  });

  return (
    <AuthContext.Provider value={{ user, setUser }}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
<Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/" element={<HomeRedirect />} />
            <Route path="/register" element={<Register />} />

          <Route path="/admin" element={
            <RequireAuth role="super_admin">
              <Layout><DashboardAdmin /></Layout>
            </RequireAuth>
          } />

          <Route path="/boutique" element={
            <RequireAuth>
              <Layout><DashboardBoutique /></Layout>
            </RequireAuth>
          } />

          <Route path="/stock" element={
            <RequireAuth role="super_admin">
              <Layout><Stock /></Layout>
            </RequireAuth>
          } />

          <Route path="/recettes" element={
            <RequireAuth role="super_admin">
              <Layout><Recettes /></Layout>
            </RequireAuth>
          } />

          <Route path="/ventes" element={
            <RequireAuth>
              <Layout><Ventes /></Layout>
            </RequireAuth>
          } />

          <Route path="/boutiques" element={
  <RequireAuth role="super_admin">
    <Layout><Boutiques /></Layout>
  </RequireAuth>
} />

<Route path="/utilisateurs" element={
  <RequireAuth role="super_admin">
    <Layout><Utilisateurs /></Layout>
  </RequireAuth>
} />

{/* User */}
<Route path="/production" element={<RequireAuth><Layout><Production /></Layout></RequireAuth>} />
<Route path="/employes" element={<RequireAuth><Layout><Employes /></Layout></RequireAuth>} />

{/* Admin */}
<Route path="/suivi" element={<RequireAuth role="super_admin"><Layout><Suivi /></Layout></RequireAuth>} />
<Route path="/carte" element={<RequireAuth role="super_admin"><Layout><Carte /></Layout></RequireAuth>} />

          <Route path="*" element={<Navigate to="/" />} />

<Route path="/bilan" element={
  <RequireAuth>
    <Layout><Bilan /></Layout>
  </RequireAuth>
} />

// User
<Route path="/parametres" element={
  <RequireAuth>
    <Layout><Parametres /></Layout>
  </RequireAuth>
} />

// Admin
<Route path="/demandes-suivi" element={
  <RequireAuth role="super_admin">
    <Layout><DemandesSuivi /></Layout>
  </RequireAuth>
} />

<Route path="/rendements" element={
  <RequireAuth>
    <Layout><Rendements /></Layout>
  </RequireAuth>
} />

        </Routes>
      </BrowserRouter>
    </AuthContext.Provider>
  );
}
