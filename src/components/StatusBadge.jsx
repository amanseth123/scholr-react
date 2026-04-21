import { formatEnum } from '../lib/format';

export default function StatusBadge({ value, tone = 'neutral' }) {
  return <span className={`status-badge status-badge--${tone}`}>{formatEnum(value)}</span>;
}
