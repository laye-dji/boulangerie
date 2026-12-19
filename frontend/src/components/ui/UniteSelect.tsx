import React from 'react';

export interface UniteOption {
  value: string;        // valeur stockée dans stocks.unite
  label: string;        // affichage
  poids_g: number;      // poids par défaut en grammes
  categorie: 'poids' | 'volume' | 'conditionnement';
}

export const UNITES: UniteOption[] = [
  // ─── Poids ───
  { value: 'sac 50 kg',    label: '🎒 Sac de 50 kg',   poids_g: 50000, categorie: 'poids' },
  { value: 'sac 25 kg',    label: '🎒 Sac de 25 kg',   poids_g: 25000, categorie: 'poids' },
  { value: 'sac 10 kg',    label: '🎒 Sac de 10 kg',   poids_g: 10000, categorie: 'poids' },
  { value: 'sac 5 kg',     label: '🎒 Sac de 5 kg',    poids_g: 5000,  categorie: 'poids' },
  { value: 'kg',           label: '⚖️ Kilogramme (kg)', poids_g: 1000,  categorie: 'poids' },
  { value: 'g',            label: '⚖️ Gramme (g)',      poids_g: 1,     categorie: 'poids' },

  // ─── Volume ───
  { value: 'm³',           label: '💧 Mètre cube (m³)', poids_g: 1000000, categorie: 'volume' },
  { value: 'L',            label: '💧 Litre (L)',       poids_g: 1000,    categorie: 'volume' },
  { value: 'cL',           label: '💧 Centilitre (cL)', poids_g: 10,      categorie: 'volume' },
  { value: 'mL',           label: '💧 Millilitre (mL)', poids_g: 1,       categorie: 'volume' },

  // ─── Conditionnement ───
  { value: 'sachet 1 kg',  label: '📦 Sachet de 1 kg',  poids_g: 1000, categorie: 'conditionnement' },
  { value: 'sachet 500 g', label: '📦 Sachet de 500 g', poids_g: 500,  categorie: 'conditionnement' },
  { value: 'sachet 250 g', label: '📦 Sachet de 250 g', poids_g: 250,  categorie: 'conditionnement' },
  { value: 'carton 10 kg', label: '📦 Carton de 10 kg', poids_g: 10000, categorie: 'conditionnement' },
  { value: 'plateau 30',   label: '🥚 Plateau de 30 œufs', poids_g: 1500, categorie: 'conditionnement' },
  { value: 'unité',        label: '🔢 Unité',           poids_g: 100,  categorie: 'conditionnement' },
];

export function findUnite(value: string): UniteOption | undefined {
  return UNITES.find(u => u.value === value);
}

interface Props {
  value: string;
  onChange: (value: string, poids_g: number) => void;
  required?: boolean;
  autoFocus?: boolean;
  id?: string;
}

export default function UniteSelect({ value, onChange, required, autoFocus, id }: Props) {
  const handleChange = (newValue: string) => {
    const option = findUnite(newValue);
    onChange(newValue, option?.poids_g ?? 1000);
  };

  return (
    <select
      id={id}
      required={required}
      autoFocus={autoFocus}
      value={value}
      onChange={e => handleChange(e.target.value)}
      className="form-input"
    >
      <optgroup label="⚖️ Poids">
        {UNITES.filter(u => u.categorie === 'poids').map(u => (
          <option key={u.value} value={u.value}>{u.label}</option>
        ))}
      </optgroup>
      <optgroup label="💧 Volume">
        {UNITES.filter(u => u.categorie === 'volume').map(u => (
          <option key={u.value} value={u.value}>{u.label}</option>
        ))}
      </optgroup>
      <optgroup label="📦 Conditionnement">
        {UNITES.filter(u => u.categorie === 'conditionnement').map(u => (
          <option key={u.value} value={u.value}>{u.label}</option>
        ))}
      </optgroup>
    </select>
  );
}