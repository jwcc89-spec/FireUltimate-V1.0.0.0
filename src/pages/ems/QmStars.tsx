import { Star } from "lucide-react";

/** 1 to 5 stars (16.2). With onChange it is a picker: tap a star to score, tap the same star again to clear. */
export function QmStars({
  score,
  onChange,
  disabled = false,
}: {
  score: number | null;
  onChange?: (next: number | null) => void;
  disabled?: boolean;
}) {
  const value = score ?? 0;
  if (!onChange) {
    return (
      <span
        className="qm-stars"
        role="img"
        aria-label={score ? `${score} of 5 stars` : "Not scored"}
      >
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            size={14}
            className={star <= value ? "on" : ""}
            aria-hidden="true"
          />
        ))}
      </span>
    );
  }
  return (
    <span className="qm-stars" role="radiogroup" aria-label="Score">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={star === value}
          aria-label={`${star} star${star === 1 ? "" : "s"}`}
          disabled={disabled}
          onClick={() => onChange(star === value ? null : star)}
        >
          <Star
            size={20}
            className={star <= value ? "on" : ""}
            aria-hidden="true"
          />
        </button>
      ))}
    </span>
  );
}
