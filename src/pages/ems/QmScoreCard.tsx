import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMyQmScores, type MyQmScores } from "../../api/qm";
import { errorText, formatDateKey } from "../maintenance/maintenanceUtils";
import { QmStars } from "./QmStars";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const monthLabel = (month: string) =>
  `${MONTHS[Number(month.slice(5, 7)) - 1] ?? month} ${month.slice(0, 4)}`;

/** My ePCR review scores (16.2). The server only returns the signed-in member's own scores. */
export function QmScoreCard({ compact = false }: { compact?: boolean }) {
  const [data, setData] = useState<MyQmScores | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void getMyQmScores()
      .then((next) => {
        if (active) setData(next);
      })
      .catch((loadError) => {
        if (active)
          setError(errorText(loadError, "Could not load your scores."));
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) return <p className="field-hint">{error}</p>;
  if (!data) return <p className="field-hint">Loading…</p>;
  if (data.count === 0)
    return (
      <p className="field-hint">
        No scored ePCRs yet. Scores from Documentation and Clinical reviews show
        here.
      </p>
    );
  return (
    <div className="qm-score-card">
      <p className="qm-score-average">
        <strong>{data.average?.toFixed(1)}</strong> / 5 average from{" "}
        {data.count} review{data.count === 1 ? "" : "s"}
      </p>
      <table className="qm-score-months">
        <tbody>
          {data.months.slice(0, compact ? 3 : 12).map((month) => (
            <tr key={month.month}>
              <td>{monthLabel(month.month)}</td>
              <td>
                <QmStars
                  score={
                    month.average === null ? null : Math.round(month.average)
                  }
                />
              </td>
              <td>
                {month.average?.toFixed(1)} ({month.count})
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h4>Recent</h4>
      <ul className="dashboard-list">
        {data.recent.slice(0, compact ? 3 : 10).map((entry) => (
          <li key={entry.id}>
            <Link to={`/reporting/ems/${encodeURIComponent(entry.reportId)}`}>
              <span className="dashboard-list-main">
                <strong>
                  ePCR {entry.reportNumber} · {entry.reviewTypeName}
                </strong>
                <small>
                  {entry.serviceDate
                    ? `${formatDateKey(entry.serviceDate)} · `
                    : ""}
                  {entry.reviewerName
                    ? `Reviewed by ${entry.reviewerName}`
                    : ""}
                </small>
              </span>
              <QmStars score={entry.score} />
            </Link>
          </li>
        ))}
      </ul>
      {data.feedback.length > 0 ? (
        <>
          <h4>Recent feedback</h4>
          <ul className="qm-score-feedback">
            {data.feedback.slice(0, compact ? 2 : 5).map((entry) => (
              <li key={entry.id}>
                <strong>
                  ePCR {entry.reportNumber} · {entry.category}:
                </strong>{" "}
                {entry.text}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
