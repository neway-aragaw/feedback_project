import './StarRating.css';

export default function StarRating({ rating, onRatingChange, readOnly = false }) {
  if (readOnly) {
    return (
      <div className="star-rating readonly" role="img" aria-label={`${rating} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((star) => (
          <span key={star} className={`star ${rating >= star ? 'filled' : ''}`} aria-hidden="true">
            ★
          </span>
        ))}
      </div>
    );
  }
  return (
    <div className="star-rating" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={rating === star}
          aria-label={`${star} star${star > 1 ? 's' : ''}`}
          className={`star ${rating >= star ? 'filled' : ''}`}
          onClick={() => onRatingChange && onRatingChange(star)}
        >
          ★
        </button>
      ))}
    </div>
  );
}
