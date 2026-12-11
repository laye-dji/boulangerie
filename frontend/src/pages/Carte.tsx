import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { tenantApi } from '../api';

const pinIcon = L.divIcon({
  className: 'custom-pin',
  html: '<div style="font-size: 32px; line-height: 1; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3));">🥖</div>',
  iconSize: [32, 32],
  iconAnchor: [16, 32],
});

export default function Carte() {
  const [tenants, setTenants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tenantApi.list().then(r => { setTenants(r.data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const withPosition = tenants.filter(t => t.latitude && t.longitude);

  if (loading) return <div className="page-container">Chargement...</div>;

  const center: [number, number] = withPosition.length > 0
    ? [Number(withPosition[0].latitude), Number(withPosition[0].longitude)]
    : [14.6928, -17.4467];

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">🗺️ Carte des boulangeries</h1>
          <p className="page-subtitle">
            {withPosition.length} boulangerie{withPosition.length > 1 ? 's' : ''} géolocalisée{withPosition.length > 1 ? 's' : ''}
          </p>
        </div>
      </div>

      {withPosition.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 48, color: 'var(--color-text-muted)' }}>
          Aucune boulangerie n'a encore fourni sa position
        </div>
      ) : (
        <div style={{ borderRadius: 16, overflow: 'hidden', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-sm)' }}>
          <MapContainer center={center} zoom={12} style={{ height: '70vh', width: '100%' }}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            {withPosition.map(t => (
              <Marker key={t.id} position={[Number(t.latitude), Number(t.longitude)]} icon={pinIcon}>
                <Popup>
                  <div style={{ minWidth: 180 }}>
                    <strong style={{ fontSize: 15 }}>{t.nom}</strong>
                    {t.adresse && (
                      <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>
                        📍 {t.adresse}
                      </div>
                    )}
                    <div style={{ marginTop: 8, fontSize: 11 }}>
                      <span className={`badge ${t.suivi ? 'badge-success' : 'badge-neutral'}`}>
                        {t.suivi ? 'Suivi activé' : 'Non suivi'}
                      </span>
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      )}

      <h3 style={{ fontSize: 16, marginTop: 24 }}>Toutes les boulangeries</h3>
      <div className="table-wrap" style={{ marginTop: 12 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Nom</th>
              <th>Adresse</th>
              <th>Position</th>
              <th>Suivi</th>
            </tr>
          </thead>
          <tbody>
            {tenants.map(t => (
              <tr key={t.id}>
                <td data-label="Nom"><strong>{t.nom}</strong></td>
                <td data-label="Adresse">{t.adresse || '—'}</td>
                <td data-label="Position">
                  {t.latitude && t.longitude ? (
                    <span style={{ fontSize: 12, color: 'var(--color-success)' }}>
                      {Number(t.latitude).toFixed(4)}, {Number(t.longitude).toFixed(4)}
                    </span>
                  ) : (
                    <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Non renseignée</span>
                  )}
                </td>
                <td data-label="Suivi">
                  <span className={`badge ${t.suivi ? 'badge-success' : 'badge-neutral'}`}>
                    {t.suivi ? 'Suivi' : 'Non suivi'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}