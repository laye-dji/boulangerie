import React, { useEffect, useState, useContext } from 'react';
import { employeeApi } from '../api';
import { AuthContext } from '../App';

export default function Employes() {
  const { user } = useContext(AuthContext);
  const [employees, setEmployees] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ nom: '', email: '', password: '' });

  const isAdmin = user?.role === 'admin';

  const load = async () => {
    try {
      const { data } = await employeeApi.list();
      setEmployees(data);
    } catch {
      setError('Impossible de charger les employés');
    }
  };

  useEffect(() => { load(); }, []);

  const openModal = () => {
    setForm({ nom: '', email: '', password: '' });
    setError('');
    setShowModal(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true); setError('');
    try {
      await employeeApi.create(form);
      setShowModal(false);
      load();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Erreur');
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (id: number) => {
    if (!confirm('Désactiver cet employé ?')) return;
    try { await employeeApi.remove(id); load(); } catch { alert('Erreur'); }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">👥 Mon équipe</h1>
          <p className="page-subtitle">Gérez les employés de votre boulangerie</p>
        </div>
        {isAdmin && (
          <button onClick={openModal} className="btn-primary" style={{ width: 'auto' }}>
            ➕ Ajouter un employé
          </button>
        )}
      </div>

      {error && <div className="error-box">{error}</div>}

      {employees.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 48, color: 'var(--color-text-muted)' }}>
          Aucun employé. {isAdmin ? 'Ajoutez votre premier employé !' : ''}
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Nom</th>
                <th>Email</th>
                <th>Rôle</th>
                <th>Statut</th>
                {isAdmin && <th style={{ textAlign: 'right' }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {employees.map(e => (
                <tr key={e.id} style={{ opacity: e.actif ? 1 : 0.55 }}>
                  <td data-label="Nom"><strong>{e.nom}</strong></td>
                  <td data-label="Email">{e.email}</td>
                  <td data-label="Rôle">{e.role === 'admin' ? '👔 Admin' : '👤 Employé'}</td>
                  <td data-label="Statut">
                    <span className={`badge ${e.actif ? 'badge-success' : 'badge-danger'}`}>
                      {e.actif ? 'Actif' : 'Inactif'}
                    </span>
                  </td>
                  {isAdmin && (
                    <td data-label="Actions" style={{ textAlign: 'right' }}>
                      {e.actif && e.role === 'employe' && (
                        <button onClick={() => remove(e.id)} className="btn-logout"
                          style={{ padding: '6px 12px', fontSize: 13 }}>
                          Désactiver
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && isAdmin && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">➕ Nouvel employé</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            {error && <div className="error-box">{error}</div>}
            <form onSubmit={submit}>
              <label className="form-label">Nom complet</label>
              <input required value={form.nom}
                onChange={e => setForm({ ...form, nom: e.target.value })}
                className="form-input" autoFocus />
              <label className="form-label">Email</label>
              <input type="email" required value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                className="form-input" />
              <label className="form-label">Mot de passe</label>
              <input type="password" required minLength={6} value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                placeholder="6 caractères minimum" className="form-input" />
              <div className="modal-footer">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Annuler</button>
                <button type="submit" disabled={submitting} className="btn-primary" style={{ marginTop: 0 }}>
                  {submitting ? '...' : '✅ Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
