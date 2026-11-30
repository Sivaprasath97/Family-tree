import { useState } from 'react';
import Modal from './Modal.jsx';
import Avatar from './Avatar.jsx';

const GENDERS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
  { value: '', label: 'Not set' },
];

// Used for both "Add child" and "Edit person"
export default function PersonForm({ title, subtitle, icon = 'plus', initial = {}, submitLabel = 'Save', onSubmit, onClose }) {
  const [form, setForm] = useState({
    name: initial.name || '',
    spouse: initial.spouse || '',
    gender: initial.gender || '',
    note: initial.note || '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const spouseGender = form.gender === 'male' ? 'female' : form.gender === 'female' ? 'male' : '';

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('Please enter a name');
    setSaving(true);
    try {
      await onSubmit(form);
      onClose();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <Modal title={title} subtitle={subtitle} icon={icon} onClose={onClose}>
      <form onSubmit={submit} className="form">
        {/* live preview of the card */}
        <div className="preview">
          <div className="preview-card">
            <span className="avatars">
              <Avatar name={form.name || '?'} gender={form.gender} />
              {form.spouse && <Avatar name={form.spouse} gender={spouseGender} />}
            </span>
            <span className="preview-names">
              <b>{form.name || 'Name'}</b>
              {form.spouse && <span> & {form.spouse}</span>}
              {form.note && <em>{form.note}</em>}
            </span>
          </div>
        </div>

        <div className="grid-2">
          <label className="field">
            <span>Name <i>*</i></span>
            <input autoFocus value={form.name} onChange={set('name')} placeholder="e.g. Mohan" />
          </label>
          <label className="field">
            <span>Spouse</span>
            <input value={form.spouse} onChange={set('spouse')} placeholder="Optional" />
          </label>
        </div>

        <div className="field">
          <span>Gender</span>
          <div className="segmented" role="radiogroup">
            {GENDERS.map((g) => (
              <button
                type="button"
                key={g.value}
                role="radio"
                aria-checked={form.gender === g.value}
                className={`${form.gender === g.value ? 'on' : ''} ${g.value}`}
                onClick={() => setForm({ ...form, gender: g.value })}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span>Note / relation</span>
          <input value={form.note} onChange={set('note')} placeholder="e.g. Peri Athai" />
        </label>

        {error && <p className="form-error">{error}</p>}
        <div className="form-actions">
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary" disabled={saving}>
            {saving ? <span className="spinner" /> : null}
            {saving ? 'Saving…' : submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
