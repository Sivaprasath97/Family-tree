import { useState } from 'react';
import Modal from './Modal.jsx';

// Create a new family tree (with its root couple)
export default function TreeForm({ onSubmit, onClose }) {
  const [form, setForm] = useState({ name: '', rootName: '', rootSpouse: '', description: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('Please give the tree a name');
    if (!form.rootName.trim()) return setError('Please enter the eldest ancestor');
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
    <Modal
      title="New family tree"
      subtitle="Start with the eldest couple you know. You can add everyone else from the tree."
      icon="tree"
      onClose={onClose}
    >
      <form onSubmit={submit} className="form">
        <label className="field">
          <span>Tree name <i>*</i></span>
          <input autoFocus value={form.name} onChange={set('name')} placeholder="e.g. Velusamy Family" />
        </label>

        <div className="form-section">
          <span className="form-section-title">Eldest ancestor</span>
          <div className="grid-2">
            <label className="field">
              <span>Name <i>*</i></span>
              <input value={form.rootName} onChange={set('rootName')} placeholder="e.g. Velusamy" />
            </label>
            <label className="field">
              <span>Spouse</span>
              <input value={form.rootSpouse} onChange={set('rootSpouse')} placeholder="e.g. Saraswati" />
            </label>
          </div>
        </div>

        <label className="field">
          <span>Description</span>
          <input value={form.description} onChange={set('description')} placeholder="Optional, e.g. native place" />
        </label>

        {error && <p className="form-error">{error}</p>}
        <div className="form-actions">
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary" disabled={saving}>
            {saving ? <span className="spinner" /> : null}
            {saving ? 'Creating…' : 'Create tree'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
