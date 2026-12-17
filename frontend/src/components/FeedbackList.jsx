import StarRating from './StarRating';
import './FeedbackList.css';

export default function FeedbackList({ feedbacks }) {
  if (!feedbacks || feedbacks.length === 0) {
    return <p className="empty-list">No feedback yet — be the first!</p>;
  }
  return (
    <ul className="feedback-list">
      {feedbacks.map((fb) => (
        <li key={fb.id} className={`feedback-item cat-${String(fb.category).toLowerCase()}`}>
          <div className="feedback-header">
            <strong>{fb.name}</strong> <span className="category">{fb.category}</span>
            {fb.createdAt && <time dateTime={fb.createdAt}>{new Date(fb.createdAt).toLocaleDateString()}</time>}
          </div>
          <StarRating rating={fb.rating} readOnly />
          <p className="feedback-msg">{fb.message}</p>
        </li>
      ))}
    </ul>
  );
}
