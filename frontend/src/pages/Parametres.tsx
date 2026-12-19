import React, { useEffect, useState, useRef } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import { demandeSuiviApi, positionApi, logoApi } from '../api';
import PageHeader from '../components/ui/PageHeader';
import { useToast } from '../components/ui/Toast';

const pinIcon = L.divIcon({
  className: 'custom-pin',
  html: '<div style="font-size: 36px; line-height: 1; filter: drop-shadow(0 4px 8px rgba(0,0,0,0.3));">🥖</div>',
  iconSize: [36, 36],
  iconAnchor: [18, 36],
});

function MapClickHandler({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click: (e) => onPick(e.latlng.lat, e.latlng.lng),
  });
  return null;
}

function MapFlyTo({ lat, lng }: { lat: number | null; lng: number | null }) {
  const map = useMap();
  useEffect(() => {
    if (lat !== null && lng !== null) {
      map.flyTo([lat, lng], 15, { duration: 1 });
    }
  }, [lat, lng, map]);
  return null;
}

export default function Parametres() {
  const toast = useToast();
 const [tab, setTab] = useState<'position' | 'suivi' | 'logo'>('position');

  // ─── Suivi state ───
  const [statut, setStatut] = useState<any>(null);
  const [demandes, setDemandes] = useState<any[]>([]);
  const [showModal, setShowModal] = useState<null | 'activer' | 'desactiver'>(null);
  const [motif, setMotif] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
const [logoLoading, setLogoLoading] = useState(false);

  // ─── Position state ───
  const [position, setPosition] = useState<{
    nom: string; adresse: string;
    latitude: number | null; longitude: number | null;
  }>({ nom: '', adresse: '', latitude: null, longitude: null });
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [savingPosition, setSavingPosition] = useState(false);
  const [flyTo, setFlyTo] = useState<{ lat: number | null; lng: number | null }>({ lat: null, lng: null });
  const searchTimeout = useRef<any>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  

  const load = async () => {
    setLoading(true);
    try {
      const [s, d, p] = await Promise.all([
        demandeSuiviApi.statut(),
        demandeSuiviApi.mesDemandes(),
        positionApi.get(),
      ]);
setLogoUrl(p.data.logo_url || null);
      
      setStatut(s.data);
      setDemandes(d.data);
      setPosition({
        nom: p.data.nom || '',
        adresse: p.data.adresse || '',
        latitude: p.data.latitude !== null ? Number(p.data.latitude) : null,
        longitude: p.data.longitude !== null ? Number(p.data.longitude) : null,
      });
      if (p.data.latitude !== null && p.data.longitude !== null) {
        setFlyTo({ lat: Number(p.data.latitude), lng: Number(p.data.longitude) });
      }
    } catch {
      setError('Impossible de charger les paramètres');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);


  // ─── Recherche Nominatim (OpenStreetMap) ───
  const searchAddress = (query: string) => {
    setSearchQuery(query);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (query.trim().length < 3) {
      setSearchResults([]);
      return;
    }
    searchTimeout.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=6&accept-language=fr`,
          { headers: { 'User-Agent': 'BoulangerieApp/1.0' } }
        );
        const data = await res.json();
        setSearchResults(data);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 500);
  };

  const pickResult = (r: any) => {
    const lat = parseFloat(r.lat);
    const lng = parseFloat(r.lon);
    setPosition(p => ({
      ...p,
      latitude: lat,
      longitude: lng,
      adresse: r.display_name || p.adresse,
    }));
    setFlyTo({ lat, lng });
    setSearchResults([]);
    setSearchQuery(r.display_name);
    toast.show('info', 'Position sélectionnée — pensez à enregistrer');
  };

  const pickOnMap = (lat: number, lng: number) => {
    setPosition(p => ({ ...p, latitude: lat, longitude: lng }));
  };

  const savePosition = async () => {
    setSavingPosition(true);
    try {
      await positionApi.update({
        latitude: position.latitude,
        longitude: position.longitude,
        adresse: position.adresse || undefined,
      });
      toast.show('success', 'Position enregistrée avec succès ✓');
    } catch (err: any) {
      toast.show('error', err.response?.data?.message || 'Erreur lors de l\'enregistrement');
    } finally {
      setSavingPosition(false);
    }
  };

  const clearPosition = async () => {
    if (!confirm('Supprimer votre position ? Votre boulangerie n\'apparaîtra plus sur la carte.')) return;
    try {
      await positionApi.update({ latitude: null, longitude: null });
      setPosition(p => ({ ...p, latitude: null, longitude: null }));
      toast.show('success', 'Position supprimée');
    } catch {
      toast.show('error', 'Erreur');
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      toast.show('error', 'Géolocalisation non supportée');
      return;
    }
    toast.show('info', 'Localisation en cours...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPosition(p => ({
          ...p,
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        }));
        setFlyTo({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        toast.show('success', 'Position GPS détectée');
      },
      () => toast.show('error', 'Impossible d\'accéder à votre position'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const submitDemande = async () => {
    if (!showModal) return;
    setSubmitting(true);
    try {
      await demandeSuiviApi.create(showModal, motif.trim() || undefined);
      setShowModal(null);
      setMotif('');
      toast.show('success', 'Demande envoyée à l\'administrateur');
      await load();
    } catch (err: any) {
      toast.show('error', err.response?.data?.message || 'Erreur');
    } finally {
      setSubmitting(false);
    }
  };
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    toast.show('error', 'Fichier trop lourd (max 2 Mo)');
    return;
  }
  setLogoLoading(true);
  try {
    const { data } = await logoApi.upload(file);
    setLogoUrl(data.logo_url);
    toast.show('success', 'Logo mis à jour ✓');
  } catch (err: any) {
    toast.show('error', err.response?.data?.message || 'Erreur');
  } finally {
    setLogoLoading(false);
  }
};

const handleLogoRemove = async () => {
  if (!confirm('Supprimer le logo ?')) return;
  try {
    await logoApi.remove(); 
    setLogoUrl(null);
    toast.show('success', 'Logo supprimé');
  } catch {
    toast.show('error', 'Erreur');
  }
};

  if (loading) return <div className="page-container">Chargement...</div>;
  if (!statut) return <div className="page-container">Aucune donnée</div>;

  const suiviActif = statut.suivi;
  const enAttente = statut.demande_en_attente;

  return (
    <div className="page-container">
      <PageHeader
        title="⚙️ Paramètres"
        subtitle="Gérez votre position et le partage de données"
      />

      {error && <div className="error-box">{error}</div>}

      {/* Tabs */}
      <div style={{
        display: 'flex',
        gap: 6,
        marginBottom: 24,
        borderBottom: '1px solid var(--border)',
      }}>
        {[
          { key: 'position', label: '📍 Ma position', icon: '📍' },
          { key: 'suivi', label: '🔍 Suivi administrateur', icon: '🔍' },
          { key: 'logo', label: '🖼️ Logo', icon: '🖼️' },
        ].map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as any)}
            style={{
              padding: '12px 20px',
              background: 'transparent',
              border: 'none',
              borderBottom: tab === t.key ? '2px solid var(--primary)' : '2px solid transparent',
              color: tab === t.key ? 'var(--primary)' : 'var(--text-muted)',
              fontSize: 14,
              fontWeight: tab === t.key ? 700 : 500,
              cursor: 'pointer',
              marginBottom: -1,
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ═══ TAB POSITION ═══ */}
      {tab === 'position' && (
        <>
          <div className="card" style={{ marginBottom: 20 }}>
            <h2 style={{ fontSize: 18, marginTop: 0, marginBottom: 8 }}>
              📍 Localisation de votre boulangerie
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: 14, marginTop: 0, marginBottom: 20, lineHeight: 1.6 }}>
              Indiquez votre position pour que les clients et l'administrateur puissent vous retrouver sur la carte.
              Vous pouvez chercher une adresse ou cliquer directement sur la carte.
            </p>

            {/* Barre de recherche */}
            <label className="form-label">Rechercher une adresse</label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                value={searchQuery}
                onChange={e => searchAddress(e.target.value)}
                placeholder="Ex: Marché Kermel, Dakar..."
                className="form-input"
                style={{ paddingRight: 40 }}
              />
              {searching && (
                <span style={{
                  position: 'absolute', right: 14, top: '50%',
                  transform: 'translateY(-50%)', fontSize: 14,
                  color: 'var(--text-muted)',
                }}>⏳</span>
              )}

              {/* Résultats */}
              {searchResults.length > 0 && (
                <div style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0, right: 0,
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--r-md)',
                  boxShadow: 'var(--shadow-lg)',
                  zIndex: 1000,
                  marginTop: 4,
                  maxHeight: 280,
                  overflowY: 'auto',
                }}>
                  {searchResults.map((r, i) => (
                    <button
                      key={i}
                      onClick={() => pickResult(r)}
                      style={{
                        display: 'block',
                        width: '100%',
                        padding: '12px 16px',
                        background: 'transparent',
                        border: 'none',
                        borderBottom: i < searchResults.length - 1 ? '1px solid var(--border)' : 'none',
                        textAlign: 'left',
                        cursor: 'pointer',
                        fontSize: 13,
                        color: 'var(--text)',
                        lineHeight: 1.4,
                      }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-2)')}
                      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                    >
                      📍 {r.display_name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <label className="form-label">Adresse affichée</label>
            <input
              value={position.adresse}
              onChange={e => setPosition({ ...position, adresse: e.target.value })}
              placeholder="Ex: Avenue Pompidou, Dakar"
              className="form-input"
            />

            <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
              <button
                onClick={useMyLocation}
                className="btn-secondary"
                style={{ fontSize: 13 }}
              >
                📡 Utiliser ma position GPS
              </button>
              {position.latitude !== null && (
                <button
                  onClick={clearPosition}
                  className="btn-logout"
                  style={{ fontSize: 13, padding: '10px 16px' }}
                >
                  🗑️ Supprimer la position
                </button>
              )}
            </div>
          </div>

          {/* Carte */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{
              padding: '14px 20px',
              background: 'var(--surface-2)',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
            }}>
              <div style={{ fontSize: 13, color: 'var(--text-mid)' }}>
                💡 Cliquez sur la carte pour positionner votre boulangerie
              </div>
              {position.latitude !== null && position.longitude !== null && (
                <div style={{ fontSize: 12, color: 'var(--success)', fontWeight: 600 }}>
                  ✓ {Number(position.latitude).toFixed(5)}, {Number(position.longitude).toFixed(5)}
                </div>
              )}
            </div>
            <MapContainer
              center={[
                position.latitude ?? 14.6928,
                position.longitude ?? -17.4467,
              ]}
              zoom={position.latitude ? 14 : 12}
              style={{ height: 400, width: '100%' }}
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; OpenStreetMap'
              />
              <MapClickHandler onPick={pickOnMap} />
              <MapFlyTo lat={flyTo.lat} lng={flyTo.lng} />
              {position.latitude !== null && position.longitude !== null && (
                <Marker
                  position={[position.latitude, position.longitude]}
                  icon={pinIcon}
                  draggable={true}
                  eventHandlers={{
                    dragend: (e) => {
                      const m = e.target as L.Marker;
                      const ll = m.getLatLng();
                      setPosition(p => ({ ...p, latitude: ll.lat, longitude: ll.lng }));
                    },
                  }}
                />
              )}
            </MapContainer>
          </div>

          {/* Save */}
          <div style={{ display: 'flex', gap: 10, marginTop: 20, flexWrap: 'wrap' }}>
            <button
              onClick={savePosition}
              disabled={savingPosition || position.latitude === null}
              className="btn-primary"
              style={{ width: 'auto', marginTop: 0 }}
            >
              {savingPosition ? 'Enregistrement...' : '💾 Enregistrer la position'}
            </button>
          </div>
        </>
      )}

      {/* ═══ TAB SUIVI ═══ */}
      {tab === 'suivi' && (
        <>
          <div className="card" style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 16, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 280 }}>
                <h2 style={{ fontSize: 20, marginTop: 0, marginBottom: 8 }}>
                  🔍 Suivi par l'administrateur
                </h2>
                <p style={{ color: 'var(--text-muted)', fontSize: 14, marginTop: 0, marginBottom: 16, lineHeight: 1.6 }}>
                  Lorsque le suivi est activé, l'administrateur peut consulter vos recettes,
                  productions, ventes, marges et invendus pour vous accompagner.
                  Vous pouvez à tout moment retirer ce consentement.
                </p>
                <span className={`badge ${suiviActif ? 'badge-success' : 'badge-neutral'}`}
                  style={{ fontSize: 13, padding: '6px 14px' }}>
                  {suiviActif ? '✓ Suivi actuellement ACTIVÉ' : '○ Suivi actuellement DÉSACTIVÉ'}
                </span>
              </div>

              <div style={{ minWidth: 200 }}>
                {enAttente ? (
                  <div style={{
                    padding: 16, background: 'var(--warning-soft)',
                    borderRadius: 'var(--r-md)',
                    borderLeft: '3px solid var(--warning)',
                  }}>
                    <div style={{ fontSize: 12, color: 'var(--warning)', fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>
                      ⏳ Demande en attente
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--text-mid)' }}>
                      Vous avez demandé à <strong>{enAttente.action === 'activer' ? 'activer' : 'désactiver'}</strong> le suivi.
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowModal(suiviActif ? 'desactiver' : 'activer')}
                    className={suiviActif ? 'btn-secondary' : 'btn-primary'}
                    style={{ width: '100%', marginTop: 0 }}
                  >
                    {suiviActif ? '🚫 Demander la désactivation' : '✅ Demander l\'activation'}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="card">
            <h2 style={{ fontSize: 18, marginTop: 0, marginBottom: 16 }}>
              📋 Historique de mes demandes
            </h2>
            {demandes.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
                Aucune demande pour le moment.
              </p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th><th>Action</th><th>Statut</th>
                      <th>Motif</th><th>Traité par</th>
                    </tr>
                  </thead>
                  <tbody>
                    {demandes.map((d: any) => (
                      <tr key={d.id}>
                        <td data-label="Date">
                          {new Date(d.created_at).toLocaleDateString('fr-FR', {
                            day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
                          })}
                        </td>
                        <td data-label="Action">
                          {d.action === 'activer'
                            ? <span className="badge badge-success">Activer</span>
                            : <span className="badge badge-warning">Désactiver</span>}
                        </td>
                        <td data-label="Statut">
                          {d.statut === 'en_attente' && <span className="badge badge-warning">⏳ En attente</span>}
                          {d.statut === 'approuvee' && <span className="badge badge-success">✓ Approuvée</span>}
                          {d.statut === 'refusee' && <span className="badge badge-danger">✗ Refusée</span>}
                        </td>
                        <td data-label="Motif" style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                          {d.motif || '—'}
                        </td>
                        <td data-label="Traité par" style={{ fontSize: 13 }}>
                          {d.traite_par_nom || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
{tab === 'logo' && (
  <div className="card">
    <h2 style={{ fontSize: 20, marginTop: 0, marginBottom: 8 }}>
      🏷️ Logo de votre boulangerie
    </h2>
    <p style={{ color: 'var(--text-muted)', fontSize: 14, marginTop: 0, marginBottom: 24, lineHeight: 1.6 }}>
      Ce logo apparaîtra dans l'en-tête de vos documents imprimés (bilans, bons de production).
      Format recommandé : PNG ou SVG, taille max 2 Mo.
    </p>

    {logoUrl ? (
      <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
        <div style={{
          width: 180, height: 180,
          border: '1px solid var(--border)',
          borderRadius: 'var(--r-md)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--surface-2)',
          padding: 12,
        }}>
          <img
            src={`http://localhost:5000${logoUrl}`}
            alt="Logo boulangerie"
            style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <label
            htmlFor="logo-input"
            className="btn-secondary"
            style={{ cursor: 'pointer', textAlign: 'center' }}
          >
            🔄 Changer le logo
            <input
              id="logo-input"
              type="file"
              accept="image/png,image/jpeg,image/svg+xml,image/webp"
              onChange={handleLogoUpload}
              disabled={logoLoading}
              style={{ display: 'none' }}
            />
          </label>
          <button
            onClick={handleLogoRemove}
            className="btn-logout"
            style={{ padding: '10px 16px' }}
          >
            🗑️ Supprimer le logo
          </button>
        </div>
      </div>
    ) : (
      <div style={{
        border: '2px dashed var(--border)',
        borderRadius: 'var(--r-md)',
        padding: 40,
        textAlign: 'center',
      }}>
        <div style={{ fontSize: 48, marginBottom: 12, opacity: 0.5 }}>🏷️</div>
        <p style={{ color: 'var(--text-muted)', marginBottom: 16 }}>
          Aucun logo configuré
        </p>
        <label
          htmlFor="logo-input"
          className="btn-primary"
          style={{ cursor: 'pointer', display: 'inline-block', width: 'auto', marginTop: 0 }}
        >
          {logoLoading ? 'Envoi...' : '📤 Choisir un fichier'}
          <input
            id="logo-input"
            type="file"
            accept="image/png,image/jpeg,image/svg+xml,image/webp"
            onChange={handleLogoUpload}
            disabled={logoLoading}
            style={{ display: 'none' }}
          />
        </label>
      </div>
    )}
  </div>
)}
      {/* Modal demande */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">
                {showModal === 'activer' ? '✅ Demander l\'activation' : '🚫 Demander la désactivation'}
              </h2>
              <button className="modal-close" onClick={() => setShowModal(null)}>×</button>
            </div>
            <p style={{ color: 'var(--text-mid)', fontSize: 14, lineHeight: 1.6 }}>
              {showModal === 'activer'
                ? "Une fois approuvée, l'administrateur pourra consulter vos données de production, ventes et marges."
                : "Une fois approuvée, l'administrateur ne pourra plus consulter vos données."}
            </p>
            <label className="form-label">Motif (optionnel)</label>
            <textarea
              value={motif}
              onChange={e => setMotif(e.target.value)}
              placeholder="Expliquez votre demande..."
              className="form-input"
              style={{ minHeight: 80, resize: 'vertical' }}
            />
            <div className="modal-footer">
              <button onClick={() => setShowModal(null)} className="btn-secondary">Annuler</button>
              <button onClick={submitDemande} disabled={submitting} className="btn-primary" style={{ marginTop: 0 }}>
                {submitting ? 'Envoi...' : 'Envoyer la demande'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}