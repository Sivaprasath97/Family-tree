import { useState } from 'react';
import Modal from './Modal.jsx';

// Styled replacement for window.confirm
export function ConfirmDialog({ title, message, confirmLabel = 'Confirm', danger, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } catch {
      setBusy(false);
    }
  };
  return (
    <Modal title={title} icon={danger ? 'alert' : 'info'} tone={danger ? 'danger' : 'brand'} onClose={onClose} width={420}>
      <p className="dialog-text">{message}</p>
      <div className="form-actions">
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <button className={`btn ${danger ? 'danger-solid' : 'primary'}`} onClick={go} disabled={busy} autoFocus>
          {busy && <span className="spinner" />}
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

// Styled replacement for window.prompt
export function PromptDialog({ title, label, initial = '', confirmLabel = 'Save', onSubmit, onClose }) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (!value.trim()) return setError('This cannot be empty');
    try {
      await onSubmit(value.trim());
      onClose();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <Modal title={title} icon="edit" onClose={onClose} width={420}>
      <form className="form" onSubmit={submit}>
        <label className="field">
          <span>{label}</span>
          <input autoFocus value={value} onChange={(e) => setValue(e.target.value)} onFocus={(e) => e.target.select()} />
        </label>
        {error && <p className="form-error">{error}</p>}
        <div className="form-actions">
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary">{confirmLabel}</button>
        </div>
      </form>
    </Modal>
  );
}
