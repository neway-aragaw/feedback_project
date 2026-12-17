import { useCallback, useEffect, useState } from 'react';
import FeedbackList from '../components/FeedbackList';
import { getFeedback, getStats } from '../api';

export default function ViewPage() {
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState(null);
  const [state, setState] = useState('loading'); // loading | ready | error

  const load = useCallback(async () => {
    setState('loading');
    try {
      const [list, summary] = await Promise.all([getFeedback(), getStats()]);
      setItems(list);
      setStats(summary);
      setState('ready');
    } catch {
      setState('error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section className="view-page">
      <div className="view-head">
        <h2>All feedback</h2>
        <button type="button" onClick={load} disabled={state === 'loading'}>
          ↻ Refresh
        </button>
      </div>

      {stats && state === 'ready' && (
        <div className="stats" aria-label="Summary">
          <div>
            <b>{stats.total}</b>
            <span>responses</span>
          </div>
          <div>
            <b>{stats.averageRating}★</b>
            <span>average rating</span>
          </div>
          {Object.entries(stats.byCategory).map(([cat, n]) => (
            <div key={cat}>
              <b>{n}</b>
              <span>{cat}</span>
            </div>
          ))}
        </div>
      )}

      {state === 'loading' && <p className="empty-list">Loading…</p>}
      {state === 'error' && <p className="error-box">Could not load feedback. Please try again.</p>}
      {state === 'ready' && <FeedbackList feedbacks={items} />}
    </section>
  );
}
