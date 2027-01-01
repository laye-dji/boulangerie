import React from 'react';
import { API_URL } from '../../api';

interface Props {
  title: string;
  subtitle?: string;
  meta?: { label: string; value: string }[];
  children: React.ReactNode;
  onClose: () => void;
  onEmail?: () => void;
  emailLoading?: boolean;
  logoUrl?: string | null;
}

export default function PrintLayout({ title, subtitle, meta, children, onClose, onEmail, emailLoading, logoUrl }: Props) {
  const handlePrint = () => window.print();

  return (
    <>
      {/* Barre d'actions (cachée à l'impression) */}
      <div
        className="print-no-print"
        style={{
          position: 'fixed',
          top: 0, left: 0, right: 0,
          background: 'var(--surface)',
          borderBottom: '1px solid var(--border)',
          padding: '16px 24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          zIndex: 1001,
          boxShadow: 'var(--shadow-md)',
        }}
      >
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>📄 Aperçu avant impression</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Vérifiez le rendu puis cliquez sur Imprimer
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={onClose}
            className="btn-secondary"
            style={{ padding: '10px 20px' }}
          >
{onEmail && (
  <button
    onClick={onEmail}
    disabled={emailLoading}
    className="btn-secondary"
    style={{ padding: '10px 20px' }}
  >
    {emailLoading ? '📧 Envoi...' : '📧 Envoyer par email'}
  </button>
)}

            ✕ Fermer
          </button>
          <button
            onClick={handlePrint}
            className="btn-primary"
            style={{ width: 'auto', marginTop: 0, padding: '10px 24px' }}
          >
            🖨️ Imprimer
          </button>
        </div>
      </div>

      {/* Zone imprimable */}
      <div
        className="print-page"
        style={{
          background: '#fff',
          color: '#000',
          padding: '100px 40px 40px',
          minHeight: '100vh',
          fontFamily: 'Georgia, serif',
        }}
      >
        <div style={{ maxWidth: 900, margin: '0 auto' }}>
          {/* En-tête */}
          <div style={{
            borderBottom: '3px solid #B8461E',
            paddingBottom: 16,
            marginBottom: 24,
          }}>
            {/* {logoUrl && (
              <div style={{ marginBottom: 16 }}>
                <img
                  src={`${API_URL}${logoUrl}`}
                  alt="Logo boulangerie"
                  style={{ maxWidth: 100, maxHeight: 100, objectFit: 'contain' }}
                />
              </div>
            )} */}
           <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 4 }}>
  {logoUrl ? (
    <img
      src={`${API_URL}${logoUrl}`}
      alt="Logo"
      style={{ height: 56, maxWidth: 120, objectFit: 'contain' }}
    />
  ) : (
    <span style={{ fontSize: 42 }}>🥖</span>
  )}
  <div style={{ fontSize: 32, fontWeight: 800, color: '#B8461E' }}>{title}</div>
</div>
            {subtitle && (
              <div style={{ fontSize: 15, color: '#555', marginTop: 6 }}>{subtitle}</div>
            )}

            {meta && meta.length > 0 && (
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: 12,
                marginTop: 16,
                padding: 16,
                background: '#FBF6EF',
                borderRadius: 8,
              }}>
                {meta.map((m, i) => (
                  <div key={i}>
                    <div style={{
                      fontSize: 10,
                      color: '#888',
                      textTransform: 'uppercase',
                      letterSpacing: 0.5,
                      fontWeight: 700,
                    }}>
                      {m.label}
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 700, marginTop: 2 }}>{m.value}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {children}

          {/* Pied de page */}
          <div style={{
            marginTop: 40,
            paddingTop: 16,
            borderTop: '1px solid #ddd',
            fontSize: 11,
            color: '#888',
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}>
            <span>BoulangerieApp — Document généré le {new Date().toLocaleString('fr-FR')}</span>
            <span>Signature : _____________________</span>
          </div>
        </div>
      </div>

      {/* CSS print */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          .print-page, .print-page * {
            visibility: visible !important;
          }
          .print-page {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            padding: 20px !important;
            background: #fff !important;
            color: #000 !important;
          }
          .print-no-print {
            display: none !important;
          }
          /* Gestion A4 */
          @page {
            size: A4;
            margin: 15mm;
          }
          /* Éviter les coupures dans les tableaux */
          table { page-break-inside: auto; }
          tr { page-break-inside: avoid; page-break-after: auto; }
          thead { display: table-header-group; }
          tfoot { display: table-footer-group; }
          /* Styles print pour les tables */
          .print-page .data-table th {
            background: #f4ede5 !important;
            color: #333 !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .print-page .badge {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
            border: 1px solid #ccc;
          }
          .print-page .stat-card {
            box-shadow: none !important;
            border: 1px solid #ddd !important;
            background: #fff !important;
          }
          .print-page h2, .print-page h3 {
            color: #B8461E !important;
          }
        }
      `}</style>
    </>
  );
}