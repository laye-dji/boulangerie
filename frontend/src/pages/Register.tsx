import React, { useState, useContext, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../api';
import { AuthContext } from '../App';

export default function Register() {
  const { user, setUser } = useContext(AuthContext);
  const navigate = useNavigate();

  const [form, setForm] = useState({
    nom: '',
    email: '',
    password: '',
    confirm: '',
    boulangerie_nom: '',
    boulangerie_adresse: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) navigate(user.role === 'super_admin' ? '/admin' : '/boutique');
  }, [user, navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (form.password !== form.confirm) {
      setError('Les mots de passe ne correspondent pas');
      return;
    }
    if (form.password.length < 6) {
      setError('Le mot de passe doit faire au moins 6 caractères');
      return;
    }

    setLoading(true);
    try {
      const { data } = await authApi.register({
        email: form.email,
        password: form.password,
        nom: form.nom,
        boulangerie_nom: form.boulangerie_nom,
        boulangerie_adresse: form.boulangerie_adresse || undefined,
      });
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      setUser(data.user);
      navigate('/boutique');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Erreur lors de la création du compte');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-brand">
        <div className="auth-brand-content">
          <div style={{ fontSize: 80, marginBottom: 16, lineHeight: 1 }}></div>
          <h1 style={{
            fontSize: 52,
            fontFamily: "'Playfair Display', serif",
            margin: 0,
            lineHeight: 1.05,
          }}>
            Rejoignez<br />
            <span style={{ color: '#FFE4A0' }}>BoulangerieApp</span>
          </h1>
          <p style={{
            fontSize: 17,
            opacity: 0.92,
            marginTop: 20,
            lineHeight: 1.6,
            maxWidth: 420,
          }}>
            Créez votre espace en 30 secondes. Votre boulangerie, vos données, vos règles.
          </p>
          <div style={{ marginTop: 48, display: 'flex', flexDirection: 'column', gap: 18 }}>
            {[
              { icon: '🚀', text: 'Démarrage instantané, sans carte bancaire' },
              { icon: '🔒', text: 'Données 100% isolées par boutique' },
              { icon: '👥', text: 'Invitez votre équipe en un clic' },
            ].map((f, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{
                  width: 42, height: 42, borderRadius: 12,
                  background: 'rgba(255,255,255,0.15)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 20,
                }}>{f.icon}</div>
                <span style={{ fontSize: 15, opacity: 0.95 }}>{f.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="auth-form-side">
        <div className="auth-card">
          <h2 style={{ fontSize: 30, margin: 0, fontWeight: 800, letterSpacing: -0.5 }}>
            Créer un compte
          </h2>
          <p style={{ color: 'var(--color-text-muted)', marginTop: 8, marginBottom: 28 }}>
            Votre boulangerie en quelques secondes
          </p>

          {error && <div className="error-box">{error}</div>}

          <form onSubmit={submit}>
            <label className="form-label">Nom de la boulangerie</label>
            <input
              required
              value={form.boulangerie_nom}
              onChange={e => setForm({ ...form, boulangerie_nom: e.target.value })}
              placeholder="Boulangerie du Marché"
              className="form-input"
            />

            <label className="form-label">Adresse (optionnel)</label>
            <input
              value={form.boulangerie_adresse}
              onChange={e => setForm({ ...form, boulangerie_adresse: e.target.value })}
              placeholder="12 rue de la Paix, Paris"
              className="form-input"
            />

            <label className="form-label">Votre nom</label>
            <input
              required
              value={form.nom}
              onChange={e => setForm({ ...form, nom: e.target.value })}
              placeholder="Jean Dupont"
              className="form-input"
            />

            <label className="form-label">Email</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={form.email}
              onChange={e => setForm({ ...form, email: e.target.value })}
              placeholder="vous@boulangerie.fr"
              className="form-input"
            />

            <label className="form-label">Mot de passe</label>
            <input
              type="password"
              required
              autoComplete="new-password"
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
              placeholder="6 caractères minimum"
              className="form-input"
            />

            <label className="form-label">Confirmer le mot de passe</label>
            <input
              type="password"
              required
              autoComplete="new-password"
              value={form.confirm}
              onChange={e => setForm({ ...form, confirm: e.target.value })}
              placeholder="••••••••"
              className="form-input"
            />

            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? 'Création...' : 'Créer mon compte 🚀'}
            </button>
          </form>

          <p style={{
            textAlign: 'center',
            marginTop: 24,
            color: 'var(--color-text-muted)',
            fontSize: 14,
          }}>
            Déjà inscrit ?{' '}
            <Link to="/login" style={{
              color: 'var(--color-primary)',
              fontWeight: 700,
              textDecoration: 'none',
            }}>
              Se connecter
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}