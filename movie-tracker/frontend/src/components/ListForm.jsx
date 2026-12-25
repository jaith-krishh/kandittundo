import { useState } from 'react';
import { errorMessage } from '../api';
import Overlay from './Overlay';

// Name and description of a list. onSave(body) stores them; the window closes when that worked.
export default function ListForm({ list, onSave, onClose }) {
  const [name, setName] = useState(list?.name || '');
  const [description, setDescription] = useState(list?.description || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSave({ name: name.trim(), description: description.trim() });
      onClose();
    } catch (err) {
      setError(errorMessage(err, 'Could not save the list. Please try again.'));
      setSaving(false);
    }
  };

  return (
    <Overlay onClose={onClose}>
      <form className="panel-dialog form-stack" style={{ padding: 24, maxWidth: 440 }} onSubmit={submit}>
        <h2 style={{ fontSize: 18 }}>{list ? 'Edit list' : 'New list'}</h2>
        <label className="field">Name
          <input autoFocus className="input" value={name} maxLength={80} onChange={e => setName(e.target.value)}
            placeholder="Best Malayalam thrillers" />
        </label>
        <label className="field">Description (optional)
          <textarea className="input" rows={3} value={description} maxLength={500} onChange={e => setDescription(e.target.value)} />
        </label>
        {error && <div className="error-text" role="alert">{error}</div>}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button type="submit" disabled={saving || !name.trim()} className="btn btn-primary">{list ? 'Save' : 'Create list'}</button>
        </div>
      </form>
    </Overlay>
  );
}
