import React, { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { authApi } from '../api';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirm) {
      setError('Les mots de passe ne correspondent pas');
      return;
    }
    if (password.length < 6) {
      setError('Minimum 6 caractères');
      return;
    }

    setLoading(true);
    try {
      await authApi.resetPassword(token, password);
      setSuccess(true);
      setTimeout(() => navigate('/login'), 2500);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Erreur');
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="auth-container">
        <div className="auth-brand">
          <div className="auth-brand-content">
            <div style={{ fontSize: 80, marginBottom: 16 }}>⚠️</div>
            <h1 style={{ fontSize: 40, fontFamily: "'Playfair Display', serif", margin: 0 }}>
              Lien invalide
            </h1>
          </div>
        </div>
        <div className="auth-form-side">
          <div className="auth-card">
            <div className="error-box">Aucun token fourni dans l'URL.</div>
            <Link to="/forgot-password" className="btn-primary" style={{
              display: 'block', textAlign: 'center', textDecoration: 'none',
            }}>
              Refaire une demande
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-container">
      <div className="auth-brand">
        <div className="auth-brand-content">
          <div style={{ fontSize: 80, marginBottom: 16 }}>🔑</div>
          <h1 style={{
            fontSize: 48,
            fontFamily: "'Playfair Display', serif",
            margin: 0,
            lineHeight: 1.05,
          }}>
            Nouveau<br />
            <span style={{ color: '#FFE4A0' }}>mot de passe</span>
          </h1>
          <p style={{ fontSize: 17, opacity: 0.92, marginTop: 20, lineHeight: 1.6, maxWidth: 420 }}>
            Choisissez un mot de passe robuste. Minimum 6 caractères.
          </p>
        </div>
      </div>

      <div className="auth-form-side">
        <div className="auth-card">
          {success ? (
            <>
              <div style={{
                width: 64, height: 64, borderRadius: '50%',
                background: '#d4f4dd',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 32, marginBottom: 16,
              }}>✓</div>
              <h2 style={{ fontSize: 26, margin: 0, fontWeight: 800 }}>Mot de passe modifié</h2>
              <p style={{ color: 'var(--color-text-muted)', marginTop: 12 }}>
                Redirection vers la connexion...
              </p>
            </>
          ) : (
            <>
              <h2 style={{ fontSize: 28, margin: 0, fontWeight: 800 }}>Nouveau mot de passe</h2>
              <p style={{ color: 'var(--color-text-muted)', marginTop: 8, marginBottom: 28 }}>
                Choisissez un mot de passe sécurisé
              </p>

              {error && <div className="error-box">{error}</div>}

              <form onSubmit={submit}>
                <label className="form-label">Mot de passe</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="6 caractères minimum"
                  className="form-input"
                  autoFocus
                />

                <label className="form-label">Confirmer</label>
                <input
                  type="password"
                  required
                  value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                  placeholder="••••••••"
                  className="form-input"
                />

                <button type="submit" disabled={loading} className="btn-primary">
                  {loading ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}