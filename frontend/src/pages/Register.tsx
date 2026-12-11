import React, { useState, useContext, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { authApi } from '../api';
import { AuthContext } from '../App';

const pinIcon = L.divIcon({
  className: 'custom-pin',
  html: '<div style="font-size: 32px; line-height: 1; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3));">🥖</div>',
  iconSize: [32, 32],
  iconAnchor: [16, 32],
});

function MapClickHandler({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click: (e) => onPick(e.latlng.lat, e.latlng.lng),
  });
  return null;
}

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
    suivi: false,
    latitude: null as number | null,
    longitude: null as number | null,
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showMap, setShowMap] = useState(false);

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
        suivi: form.suivi,
        latitude: form.latitude,
        longitude: form.longitude,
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
          <div style={{ fontSize: 80, marginBottom: 16, lineHeight: 1 }}>🥐</div>
          <h1 style={{ fontSize: 52, fontFamily: "'Playfair Display', serif", margin: 0, lineHeight: 1.05 }}>
            Rejoignez<br /><span style={{ color: '#FFE4A0' }}>BoulangerieApp</span>
          </h1>
          <p style={{ fontSize: 17, opacity: 0.92, marginTop: 20, lineHeight: 1.6, maxWidth: 420 }}>
            Créez votre espace en 30 secondes. Choisissez librement ce que vous partagez.
          </p>
          <div style={{ marginTop: 48, display: 'flex', flexDirection: 'column', gap: 18 }}>
            {[
              { icon: '🚀', text: 'Démarrage instantané, sans carte bancaire' },
              { icon: '🔒', text: 'Vous contrôlez ce que voit l\'administrateur' },
              { icon: '👥', text: 'Invitez votre équipe en un clic' },
            ].map((f, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{
                  width: 42, height: 42, borderRadius: 12,
                  background: 'rgba(255,255,255,0.15)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20,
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
            <input required value={form.boulangerie_nom}
              onChange={e => setForm({ ...form, boulangerie_nom: e.target.value })}
              placeholder="Boulangerie du Marché" className="form-input" />

            <label className="form-label">Adresse (optionnel)</label>
            <input value={form.boulangerie_adresse}
              onChange={e => setForm({ ...form, boulangerie_adresse: e.target.value })}
              placeholder="12 rue de la Paix, Dakar" className="form-input" />

            <label className="form-label">Position sur la carte (optionnel)</label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4 }}>
              <button type="button" onClick={() => setShowMap(!showMap)}
                className="btn-secondary" style={{ padding: '10px 16px', fontSize: 13 }}>
                {showMap ? '✕ Fermer' : '📍 Choisir sur la carte'}
              </button>
              {form.latitude !== null && form.longitude !== null && (
                <span style={{ fontSize: 12, color: 'var(--color-success)', fontWeight: 600 }}>
                  ✓ Position enregistrée
                </span>
              )}
            </div>

            {showMap && (
              <div style={{ marginTop: 12, borderRadius: 10, overflow: 'hidden', border: '1px solid var(--color-border)' }}>
                <MapContainer
                  center={[form.latitude ?? 14.6928, form.longitude ?? -17.4467]}
                  zoom={12}
                  style={{ height: 300, width: '100%' }}
                >
                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  <MapClickHandler onPick={(lat, lng) => setForm(f => ({ ...f, latitude: lat, longitude: lng }))} />
                  {form.latitude !== null && form.longitude !== null && (
                    <Marker position={[form.latitude, form.longitude]} icon={pinIcon} />
                  )}
                </MapContainer>
                <div style={{ padding: 10, background: '#F4EDE5', fontSize: 12, color: 'var(--color-text-muted)' }}>
                  Cliquez sur la carte pour placer votre boulangerie
                </div>
              </div>
            )}

            <label className="form-label">Votre nom</label>
            <input required value={form.nom}
              onChange={e => setForm({ ...form, nom: e.target.value })}
              placeholder="Jean Dupont" className="form-input" />

            <label className="form-label">Email</label>
            <input type="email" required autoComplete="email" value={form.email}
              onChange={e => setForm({ ...form, email: e.target.value })}
              placeholder="vous@boulangerie.fr" className="form-input" />

            <label className="form-label">Mot de passe</label>
            <input type="password" required autoComplete="new-password"
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
              placeholder="6 caractères minimum" className="form-input" />

            <label className="form-label">Confirmer le mot de passe</label>
            <input type="password" required autoComplete="new-password"
              value={form.confirm}
              onChange={e => setForm({ ...form, confirm: e.target.value })}
              placeholder="••••••••" className="form-input" />

            {/* ✅ NOUVEAU : Choix suivi */}
            <div style={{
              marginTop: 24, padding: 16, background: '#F4EDE5',
              borderRadius: 10, border: '1px solid var(--color-border)',
            }}>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 12, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={form.suivi}
                  onChange={e => setForm({ ...form, suivi: e.target.checked })}
                  style={{ width: 20, height: 20, marginTop: 2, accentColor: 'var(--color-primary)', cursor: 'pointer' }}
                />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--color-text)' }}>
                    Accepter le suivi par l'administrateur
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--color-text-muted)', marginTop: 6, lineHeight: 1.5 }}>
                    Si activé, l'administrateur pourra consulter vos <strong>recettes</strong>, vos
                    <strong> productions quotidiennes</strong>, vos <strong>coûts de production</strong> et
                    vos <strong>invendus</strong>. Vous pouvez changer ce choix à tout moment.
                  </div>
                </div>
              </label>
            </div>

            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? 'Création...' : 'Créer mon compte 🚀'}
            </button>
          </form>

          <p style={{ textAlign: 'center', marginTop: 24, color: 'var(--color-text-muted)', fontSize: 14 }}>
            Déjà inscrit ?{' '}
            <Link to="/login" style={{ color: 'var(--color-primary)', fontWeight: 700, textDecoration: 'none' }}>
              Se connecter
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}