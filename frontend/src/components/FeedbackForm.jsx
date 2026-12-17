import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import StarRating from './StarRating';
import { submitFeedback } from '../api';
import './FeedbackForm.css';

const EMPTY = { name: '', email: '', category: '', rating: 0, message: '' };

export default function FeedbackForm() {
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [fieldErrors, setFieldErrors] = useState({});
  const [status, setStatus] = useState(null); // { kind: 'ok' | 'error', text }
  const [submitting, setSubmitting] = useState(false);

  const update = (name, value) => {
    setForm((f) => ({ ...f, [name]: value }));
    setFieldErrors((e) => ({ ...e, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.rating) {
      setFieldErrors((fe) => ({ ...fe, rating: 'Please choose a rating' }));
      return;
    }
    setSubmitting(true);
    setStatus(null);
    try {
      await submitFeedback(form);
      setForm(EMPTY);
      setFieldErrors({});
      setStatus({ kind: 'ok', text: '✅ Thank you! Your feedback was submitted.' });
    } catch (err) {
      setFieldErrors(err.fields || {});
      setStatus({ kind: 'error', text: err.fields ? '❌ Please fix the highlighted fields.' : '❌ Could not submit right now. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const err = (name) => fieldErrors[name] && <div className="field-error">{fieldErrors[name]}</div>;

  return (
    <div className="form-wrapper">
      <h2>We value your thoughts</h2>
      <form onSubmit={handleSubmit} className="feedback-form" noValidate>
        <label htmlFor="name">Name</label>
        <input id="name" type="text" value={form.name} onChange={(e) => update('name', e.target.value)} maxLength={80} required />
        {err('name')}

        <label htmlFor="email">Email (never shown publicly)</label>
        <input id="email" type="email" value={form.email} onChange={(e) => update('email', e.target.value)} required />
        {err('email')}

        <label htmlFor="category">Category</label>
        <select id="category" value={form.category} onChange={(e) => update('category', e.target.value)} required>
          <option value="">Select category</option>
          <option value="Bug">🐞 Bug</option>
          <option value="Suggestion">💡 Suggestion</option>
          <option value="Compliment">🎉 Compliment</option>
        </select>
        {err('category')}

        <span className="label">Rating</span>
        <StarRating rating={form.rating} onRatingChange={(r) => update('rating', r)} />
        {err('rating')}

        <label htmlFor="message">Your feedback</label>
        <textarea id="message" value={form.message} onChange={(e) => update('message', e.target.value)} maxLength={300} required />
        <div className="char-count">{form.message.length}/300</div>
        {err('message')}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Submitting…' : 'Submit feedback'}
        </button>
        <button type="button" className="view-feedback-button" onClick={() => navigate('/view')}>
          View feedback
        </button>

        {status && (
          <div className={`status-message ${status.kind}`} role="status">
            {status.text}
          </div>
        )}
      </form>
    </div>
  );
}
