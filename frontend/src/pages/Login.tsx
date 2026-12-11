import React, { useState, useContext, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../api';
import { AuthContext } from '../App';

export default function Login() {
  const { user, setUser } = useContext(AuthContext);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (user) navigate(user.role === 'super_admin' ? '/admin' : '/boutique');
  }, [user, navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await authApi.login(email, password);
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      setUser(data.user);
      navigate(data.user.role === 'super_admin' ? '/admin' : '/boutique');
    } catch (err: any) {
      if (err.response?.status === 401) setError('Email ou mot de passe incorrect');
      else if (!err.response) setError('Serveur injoignable — vérifie que le backend tourne');
      else setError(err.response?.data?.message || 'Erreur de connexion');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-brand">
        <div className="auth-brand-content">
          <div style={{ fontSize: 72, marginBottom: 20, lineHeight: 1 }}></div>
          <h1>
            Boulangerie<br />
            <span style={{ color: '#FFE4A0' }}>App</span>
          </h1>
          <p>
            La plateforme tout-en-un pour gérer vos stocks, recettes, productions et ventes
            en toute simplicité.
          </p>
          <div style={{ marginTop: 48, display: 'flex', flexDirection: 'column', gap: 20 }}>
            {[
              { icon: '', text: 'Tableaux de bord en temps réel' },
              { icon: '', text: 'Multi-boutiques sécurisé' },
              { icon: '', text: 'Calcul automatique des coûts de revient' },
            ].map((f, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 12,
                  background: 'rgba(255,255,255,0.15)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 20, border: '1px solid rgba(255,255,255,0.12)',
                }}>{f.icon}</div>
                <span style={{ fontSize: 15, opacity: 0.95, fontWeight: 500 }}>{f.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="auth-form-side">
        <div className="auth-card">
          <h2>Bon retour </h2>
          <p>Connectez-vous à votre espace boulangerie</p>

          {error && <div className="error-box">{error}</div>}

          <form onSubmit={submit}>
            <label className="form-label">Adresse email</label>
            <input
              type="email" required autoComplete="email"
              value={email} onChange={e => setEmail(e.target.value)}
              placeholder="vous@boulangerie.fr"
              className="form-input"
            />

            <label className="form-label">Mot de passe</label>
            <input
              type="password" required autoComplete="current-password"
              value={password} onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              className="form-input"
            />

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
              <Link to="/forgot-password" style={{
                fontSize: 13, color: 'var(--primary)',
                fontWeight: 600, textDecoration: 'none',
              }}>
                Mot de passe oublié ?
              </Link>
            </div>

            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? 'Connexion...' : 'Se connecter'}
            </button>
          </form>

          <p style={{
            textAlign: 'center', marginTop: 28,
            color: 'var(--text-muted)', fontSize: 14,
          }}>
            Pas encore de compte ?{' '}
            <Link to="/register" style={{
              color: 'var(--primary)', fontWeight: 700, textDecoration: 'none',
            }}>
              Créer un compte
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}