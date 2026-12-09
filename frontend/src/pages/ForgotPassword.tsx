import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../api';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await authApi.forgotPassword(email.trim());
      setSent(true);
    } catch (err: any) {
      if (!err.response) setError('Serveur injoignable');
      else setError(err.response.data?.message || 'Erreur');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-brand">
        <div className="auth-brand-content">
          <div style={{ fontSize: 80, marginBottom: 16, lineHeight: 1 }}>🔐</div>
          <h1 style={{
            fontSize: 48,
            fontFamily: "'Playfair Display', serif",
            margin: 0,
            lineHeight: 1.05,
          }}>
            Mot de passe<br />
            <span style={{ color: '#FFE4A0' }}>oublié ?</span>
          </h1>
          <p style={{ fontSize: 17, opacity: 0.92, marginTop: 20, lineHeight: 1.6, maxWidth: 420 }}>
            Pas de panique. On vous envoie un lien sécurisé pour récupérer l'accès à votre compte.
          </p>
        </div>
      </div>

      <div className="auth-form-side">
        <div className="auth-card">
          {!sent ? (
            <>
              <h2 style={{ fontSize: 28, margin: 0, fontWeight: 800 }}>Réinitialiser</h2>
              <p style={{ color: 'var(--color-text-muted)', marginTop: 8, marginBottom: 28 }}>
                Entrez l'email lié à votre compte
              </p>

              {error && <div className="error-box">{error}</div>}

              <form onSubmit={submit}>
                <label className="form-label">Adresse email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="vous@boulangerie.fr"
                  className="form-input"
                  autoFocus
                />
                <button type="submit" disabled={loading} className="btn-primary">
                  {loading ? 'Envoi...' : 'Envoyer le lien'}
                </button>
              </form>
            </>
          ) : (
            <>
              <div style={{
                width: 64, height: 64, borderRadius: '50%',
                background: '#d4f4dd',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 32, marginBottom: 16,
              }}>✓</div>
              <h2 style={{ fontSize: 26, margin: 0, fontWeight: 800 }}>Email envoyé</h2>
              <p style={{ color: 'var(--color-text-muted)', marginTop: 12, lineHeight: 1.6 }}>
                Si un compte existe avec <strong>{email}</strong>, un email contenant le lien de
                réinitialisation vient d'être envoyé. Vérifiez vos spams si besoin.
              </p>
              <p style={{
                marginTop: 16, padding: 12, background: '#FFF8E1',
                borderRadius: 8, fontSize: 13, color: '#8B7355', lineHeight: 1.5,
              }}>
                💡 <strong>Mode dev :</strong> si le SMTP n'est pas configuré, le lien apparaît dans
                la console du backend.
              </p>
            </>
          )}

          <p style={{
            textAlign: 'center', marginTop: 28,
            color: 'var(--color-text-muted)', fontSize: 14,
          }}>
            <Link to="/login" style={{ color: 'var(--color-primary)', fontWeight: 700, textDecoration: 'none' }}>
              ← Retour à la connexion
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}