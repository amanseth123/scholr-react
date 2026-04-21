export default function MetricCard({ label, value, helper }) {
  return (
    <article className="metric-card">
      <p className="metric-card__label">{label}</p>
      <h3>{value}</h3>
      <p className="metric-card__helper">{helper}</p>
    </article>
  );
}
