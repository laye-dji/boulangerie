import React, { useEffect, useState, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { tenantApi } from '../api';
import PageHeader from '../components/ui/PageHeader';
import EmptyState from '../components/ui/EmptyState';

const pinIcon = L.divIcon({
  className: 'custom-pin',
  html: '<div style="font-size: 34px; line-height: 1; filter: drop-shadow(0 4px 8px rgba(0,0,0,0.3));">🥖</div>',
  iconSize: [34, 34],
  iconAnchor: [17, 34],
});

const pinIconSuivi = L.divIcon({
  className: 'custom-pin-suivi',
  html: '<div style="font-size: 34px; line-height: 1; filter: drop-shadow(0 4px 10px rgba(46,125,74,0.5));">🥖</div>',
  iconSize: [34, 34],
  iconAnchor: [17, 34],
});

export default function Carte() {
  const [tenants, setTenants] = useState<any[]>([]);
  const [filter, setFilter] = useState<'toutes' | 'suivi' | 'non_suivi'>('toutes');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tenantApi.list()
      .then(r => { setTenants(r.data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const withPosition = useMemo(
    () => tenants.filter(t => t.latitude && t.longitude),
    [tenants]
  );

  const filtered = useMemo(() => {
    if (filter === 'suivi') return withPosition.filter(t => t.suivi);
    if (filter === 'non_suivi') return withPosition.filter(t => !t.suivi);
    return withPosition;
  }, [withPosition, filter]);

  if (loading) return <div className="page-container">Chargement...</div>;

  const center: [number, number] = filtered.length > 0
    ? [Number(filtered[0].latitude), Number(filtered[0].longitude)]
    : [14.6928, -17.4467];

  return (
    <div className="page-container">
      <PageHeader
        title="🗺️ Carte des boulangeries"
        subtitle={`${withPosition.length} boulangerie${withPosition.length > 1 ? 's' : ''} géolocalisée${withPosition.length > 1 ? 's' : ''}`}
      />

      {/* Filtres */}
      <div className="filter-bar">
        <button
          onClick={() => setFilter('toutes')}
          className={`filter-chip ${filter === 'toutes' ? 'active' : ''}`}
        >
          Toutes ({withPosition.length})
        </button>
        <button
          onClick={() => setFilter('suivi')}
          className={`filter-chip ${filter === 'suivi' ? 'active' : ''}`}
        >
          🔍 Suivi ({withPosition.filter(t => t.suivi).length})
        </button>
        <button
          onClick={() => setFilter('non_suivi')}
          className={`filter-chip ${filter === 'non_suivi' ? 'active' : ''}`}
        >
          — Non suivies ({withPosition.filter(t => !t.suivi).length})
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon="🗺️"
          title={withPosition.length === 0 ? 'Aucune boulangerie géolocalisée' : 'Aucun résultat'}
          description={
            withPosition.length === 0
              ? "Aucune boulangerie n'a encore fourni sa position."
              : 'Aucune boulangerie ne correspond à ce filtre.'
          }
        />
      ) : (
        <>
          <div style={{
            borderRadius: 'var(--r-lg)',
            overflow: 'hidden',
            border: '1px solid var(--border)',
            boxShadow: 'var(--shadow-sm)',
          }}>
            <MapContainer center={center} zoom={12} style={{ height: '65vh', width: '100%' }}>
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; OpenStreetMap'
              />
              {filtered.map(t => (
                <Marker
                  key={t.id}
                  position={[Number(t.latitude), Number(t.longitude)]}
                  icon={t.suivi ? pinIconSuivi : pinIcon}
                >
                  <Popup>
                    <div style={{ minWidth: 220, fontFamily: 'inherit' }}>
                      <div style={{
                        fontWeight: 800,
                        fontSize: 15,
                        color: 'var(--primary)',
                        marginBottom: 8,
                        fontFamily: 'Fraunces, serif',
                      }}>
                        🥖 {t.nom}
                      </div>

                      {t.adresse && (
                        <div style={{
                          fontSize: 12,
                          color: '#666',
                          marginBottom: 10,
                          lineHeight: 1.4,
                        }}>
                          📍 {t.adresse}
                        </div>
                      )}

                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                        <span style={{
                          padding: '3px 10px',
                          borderRadius: 12,
                          fontSize: 11,
                          fontWeight: 700,
                          background: t.suivi ? '#E3F4E9' : '#F0EDE9',
                          color: t.suivi ? '#2E7D4A' : '#6C5544',
                        }}>
                          {t.suivi ? '🔍 Suivi' : '— Non suivi'}
                        </span>
                        <span style={{
                          padding: '3px 10px',
                          borderRadius: 12,
                          fontSize: 11,
                          fontWeight: 700,
                          background: t.actif ? '#E3F4E9' : '#FCE8E6',
                          color: t.actif ? '#2E7D4A' : '#C33027',
                        }}>
                          {t.actif ? '● Active' : '○ Inactive'}
                        </span>
                      </div>

                      <div style={{
                        fontSize: 11,
                        color: '#888',
                        borderTop: '1px solid #eee',
                        paddingTop: 8,
                        fontFamily: 'monospace',
                      }}>
                        {Number(t.latitude).toFixed(5)}, {Number(t.longitude).toFixed(5)}
                      </div>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>

          {/* Légende */}
          <div style={{
            display: 'flex',
            gap: 20,
            marginTop: 16,
            padding: 14,
            background: 'var(--surface-2)',
            borderRadius: 'var(--r-md)',
            fontSize: 12,
            color: 'var(--text-mid)',
            flexWrap: 'wrap',
          }}>
            <span><span style={{ fontSize: 16 }}>🥖</span> Boulangerie non suivie</span>
            <span><span style={{ fontSize: 16, filter: 'drop-shadow(0 0 3px rgba(46,125,74,0.7))' }}>🥖</span> Boulangerie suivie</span>
          </div>

          {/* Tableau */}
          <h3 style={{ fontSize: 18, marginTop: 28, marginBottom: 12 }}>
            Toutes les boulangeries géolocalisées
          </h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Adresse</th>
                  <th>Position</th>
                  <th>Suivi</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {tenants.map(t => (
                  <tr key={t.id}>
                    <td data-label="Nom"><strong>{t.nom}</strong></td>
                    <td data-label="Adresse">{t.adresse || '—'}</td>
                    <td data-label="Position">
                      {t.latitude && t.longitude ? (
                        <span style={{ fontSize: 11, color: 'var(--success)', fontFamily: 'monospace' }}>
                          {Number(t.latitude).toFixed(4)}, {Number(t.longitude).toFixed(4)}
                        </span>
                      ) : (
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Non renseignée</span>
                      )}
                    </td>
                    <td data-label="Suivi">
                      <span className={`badge ${t.suivi ? 'badge-success' : 'badge-neutral'}`}>
                        {t.suivi ? '🔍 Suivi' : 'Non suivi'}
                      </span>
                    </td>
                    <td data-label="Statut">
                      <span className={`badge ${t.actif ? 'badge-success' : 'badge-danger'}`}>
                        {t.actif ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}