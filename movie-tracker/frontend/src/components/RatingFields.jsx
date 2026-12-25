import { today } from '../lib/dates';

export function DateField({ form, label = 'Date Watched' }) {
  return (
    <label className="field">
      {label}
      <input type="date" className="input" max={today()} value={form.fields.date}
        onChange={e => form.setField('date', e.target.value)} />
      <span style={{ fontSize: 11 }}>Leave empty if you don't remember.</span>
    </label>
  );
}

// Rating, date, remarks and rewatch value
export default function RatingFields({ form, hasSeasons = false }) {
  const { fields, setField, average } = form;
  return (
    <>
      <label className="field">
        {hasSeasons ? 'Overall Rating (optional)' : 'Rating (0–10)'}
        <input type="number" min="0" max="10" step="0.1" className="input" value={fields.rating}
          placeholder={average != null ? `${average} (average of seasons)` : ''}
          onChange={e => setField('rating', e.target.value)} />
      </label>
      <DateField form={form} />
      <label className="field">
        Remarks
        <textarea className="input" rows={3} maxLength={2000} value={fields.remarks}
          onChange={e => setField('remarks', e.target.value)} />
      </label>
      <label className="field">
        Rewatch Value
        <select className="input" value={fields.rewatch} onChange={e => setField('rewatch', e.target.value)}>
          <option value="">-- Select --</option>
          <option>Yes</option><option>Maybe</option><option>No</option>
        </select>
      </label>
    </>
  );
}
