import React, { useEffect, useState } from 'react';
import { userApi, tenantApi } from '../api';

interface U {
  id: number;
  email: string;
  nom: string;
  role: 'super_admin' | 'admin' | 'employe';
  tenant_id: number | null;
  tenant_nom: string | null;
  actif: boolean;
}

interface T {
  id: number;
  nom: string;
  actif: boolean;
}

const roleLabel: Record<string, string> = {
  super_admin: '⭐ Super Admin',
  admin: '👔 Admin',
  employe: '👤 Employé',
};

export default function Utilisateurs() {
  const [users, setUsers] = useState<U[]>([]);
  const [tenants, setTenants] = useState<T[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<U | null>(null);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    email: '', password: '', nom: '',
    role: 'employe' as U['role'],
    tenant_id: 0,
    actif: true,
  });

  const load = async () => {
    try {
      const [u, t] = await Promise.all([userApi.list(), tenantApi.list()]);
      setUsers(u.data);
      setTenants(t.data);
    } catch {
      setError('Impossible de charger les données');
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ email: '', password: '', nom: '', role: 'employe', tenant_id: 0, actif: true });
    setShowForm(true);
  };

  const openEdit = (u: U) => {
    setEditing(u);
    setForm({
      email: u.email,
      password: '',
      nom: u.nom,
      role: u.role,
      tenant_id: u.tenant_id ?? 0,
      actif: u.actif,
    });
    setShowForm(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await userApi.update(editing.id, {
          nom: form.nom,
          role: form.role,
          tenant_id: form.role === 'super_admin' ? null : form.tenant_id,
          actif: form.actif,
        });
        if (form.password) {
          await userApi.resetPassword(editing.id, form.password);
        }
      } else {
        if (form.role !== 'super_admin' && !form.tenant_id) {
          setError('Choisis une boutique pour ce rôle');
          return;
        }
        await userApi.create({
          email: form.email,
          password: form.password,
          nom: form.nom,
          role: form.role,
          tenant_id: form.role === 'super_admin' ? null : form.tenant_id,
        });
      }
      setShowForm(false);
      setEditing(null);
      load();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Erreur');
    }
  };

  const toggleActif = async (u: U) => {
    try {
      await userApi.update(u.id, {
        nom: u.nom, role: u.role, tenant_id: u.tenant_id, actif: !u.actif,
      });
      load();
    } catch {
      setError('Erreur lors du changement de statut');
    }
  };

  return (
    <div style={{ padding: 24, fontFamily: 'sans-serif', maxWidth: 1200, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 10 }}>👥 Utilisateurs</h3>
        <button onClick={openCreate} style={styles.primaryBtn}>➕ Nouvel utilisateur</button>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      {showForm && (
        <form onSubmit={submit} style={styles.formCard}>
          <h2 style={{ marginTop: 0 }}>{editing ? 'Modifier' : 'Créer'} un utilisateur</h2>

          <div style={styles.row}>
            <div style={{ flex: 1 }}>
              <label style={styles.label}>Nom</label>
              <input required value={form.nom}
                onChange={e => setForm({ ...form, nom: e.target.value })}
                style={styles.input} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={styles.label}>Email</label>
              <input required type="email" value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                disabled={!!editing}
                style={{ ...styles.input, background: editing ? '#f4f4f4' : '#fff' }} />
            </div>
          </div>

          <div style={styles.row}>
            <div style={{ flex: 1 }}>
              <label style={styles.label}>
                {editing ? 'Nouveau mot de passe (laisser vide pour ne pas changer)' : 'Mot de passe'}
              </label>
              <input
                type="password"
                required={!editing}
                minLength={6}
                value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                style={styles.input}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={styles.label}>Rôle</label>
              <select value={form.role}
                onChange={e => setForm({ ...form, role: e.target.value as U['role'] })}
                style={styles.input}>
                <option value="employe">Employé</option>
                <option value="admin">Admin</option>
                <option value="super_admin">Super Admin</option>
              </select>
            </div>
          </div>

          {form.role !== 'super_admin' && (
            <>
              <label style={styles.label}>Boutique</label>
              <select value={form.tenant_id}
                onChange={e => setForm({ ...form, tenant_id: +e.target.value })}
                style={styles.input}>
                <option value={0}>-- Choisir une boutique --</option>
                {tenants.filter(t => t.actif).map(t => (
                  <option key={t.id} value={t.id}>{t.nom}</option>
                ))}
              </select>
            </>
          )}

          <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
            <button type="submit" style={styles.primaryBtn}>
              {editing ? '💾 Enregistrer' : '✅ Créer'}
            </button>
            <button type="button" onClick={() => { setShowForm(false); setEditing(null); }}
              style={styles.secondaryBtn}>
              Annuler
            </button>
          </div>
        </form>
      )}

      <div style={styles.tableWrap}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Nom</th>
              <th style={styles.th}>Email</th>
              <th style={styles.th}>Rôle</th>
              <th style={styles.th}>Boutique</th>
              <th style={styles.th}>Statut</th>
              <th style={styles.th}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id} style={{ opacity: u.actif ? 1 : 0.5 }}>
                <td style={styles.td}>{u.nom}</td>
                <td style={styles.td}>{u.email}</td>
                <td style={styles.td}>{roleLabel[u.role]}</td>
                <td style={styles.td}>{u.tenant_nom ?? '—'}</td>
                <td style={styles.td}>
                  <span style={{
                    ...styles.badge,
                    background: u.actif ? '#d4f4dd' : '#f4d4d4',
                    color: u.actif ? '#27ae60' : '#c0392b',
                  }}>
                    {u.actif ? 'Actif' : 'Inactif'}
                  </span>
                </td>
                <td style={styles.td}>
                  <button onClick={() => openEdit(u)} style={styles.smallBtn}>✏️</button>
                  <button onClick={() => toggleActif(u)} style={{ ...styles.smallBtn, marginLeft: 6 }}>
                    {u.actif ? '⏸️' : '▶️'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  primaryBtn: {
    padding: '10px 18px', background: '#2c1810', color: '#fff',
    border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 14, fontWeight: 'bold',
  },
  secondaryBtn: {
    padding: '10px 18px', background: '#e8dfd5', color: '#2c1810',
    border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 14,
  },
  smallBtn: {
    padding: '4px 10px', background: '#f4ede5', color: '#2c1810',
    border: '1px solid #d8cabb', borderRadius: 6, cursor: 'pointer', fontSize: 13,
  },
  formCard: {
    background: '#fff', padding: 24, borderRadius: 10,
    boxShadow: '0 2px 8px rgba(0,0,0,0.08)', marginBottom: 24,
  },
  row: { display: 'flex', gap: 12, marginBottom: 12 },
  input: {
    width: '100%', padding: '8px 12px', border: '1px solid #ddd',
    borderRadius: 6, fontSize: 14, boxSizing: 'border-box', marginTop: 4,
  },
  label: { display: 'block', fontSize: 12, fontWeight: 'bold', color: '#555', marginTop: 8 },
  tableWrap: {
    background: '#fff', borderRadius: 10,
    boxShadow: '0 2px 8px rgba(0,0,0,0.06)', overflow: 'hidden',
  },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: {
    padding: '12px 16px', background: '#f4ede5', textAlign: 'left',
    fontSize: 12, fontWeight: 'bold', color: '#555', textTransform: 'uppercase',
  },
  td: { padding: '12px 16px', borderTop: '1px solid #eee', fontSize: 14 },
  badge: { padding: '2px 10px', borderRadius: 10, fontSize: 11, fontWeight: 'bold' },
  errorBox: {
    padding: 12, background: '#fdeaea', color: '#c0392b',
    borderRadius: 6, marginBottom: 16, fontSize: 14,
  },
};