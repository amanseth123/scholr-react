import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SelectField } from './FormField';

const rangeOptions = [
  { value: '1', label: 'Last 1 year' },
  { value: '2', label: 'Last 2 years' },
  { value: '3', label: 'Last 3 years' },
  { value: 'ytd', label: 'This year' },
];

const chartTypeOptions = [
  { value: 'LINE', label: 'Line graph' },
  { value: 'BAR', label: 'Histogram' },
];

function monthKey(date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * Derives a list of growth data points (`{ label, score, percentage, date }`)
 * from the provided marks array. Aggregates by month so line/bar charts stay
 * readable, averaging `score` or `percentage` within the same bucket.
 */
function aggregateMarks(marks) {
  if (!Array.isArray(marks)) {
    return [];
  }

  const buckets = new Map();

  marks.forEach((entry) => {
    const rawDate = entry.examDate || entry.recordedAt || entry.createdAt || entry.date;
    if (!rawDate) return;
    const date = new Date(rawDate);
    if (Number.isNaN(date.getTime())) return;

    const score = Number(entry.score ?? entry.marks ?? entry.value);
    const maxScore = Number(entry.fullMarks || entry.maxScore || entry.totalScore || 100);
    if (!Number.isFinite(score)) return;

    const key = monthKey(date);
    const bucket = buckets.get(key) || { key, date, totalScore: 0, totalPct: 0, count: 0 };
    bucket.totalScore += score;
    bucket.totalPct += maxScore > 0 ? (score / maxScore) * 100 : score;
    bucket.count += 1;
    if (date < bucket.date) bucket.date = date;
    buckets.set(key, bucket);
  });

  return Array.from(buckets.values())
    .sort((a, b) => a.date - b.date)
    .map((bucket) => ({
      label: bucket.date.toLocaleDateString(undefined, { month: 'short', year: '2-digit' }),
      date: bucket.date.toISOString(),
      score: Number((bucket.totalScore / bucket.count).toFixed(2)),
      percentage: Number((bucket.totalPct / bucket.count).toFixed(2)),
    }));
}

function filterByRange(points, rangeYears) {
  if (!points.length) return points;
  const now = new Date();
  let cutoff;
  if (rangeYears === 'ytd') {
    cutoff = new Date(now.getFullYear(), 0, 1);
  } else {
    const years = Number(rangeYears);
    cutoff = new Date(now);
    cutoff.setFullYear(cutoff.getFullYear() - (Number.isFinite(years) ? years : 1));
  }
  return points.filter((point) => new Date(point.date) >= cutoff);
}

export default function GrowthChart({ marks, title = 'Academic growth', metric = 'percentage' }) {
  const [chartType, setChartType] = useState('LINE');
  const [range, setRange] = useState('ytd');

  const allPoints = useMemo(() => aggregateMarks(marks), [marks]);
  const points = useMemo(() => filterByRange(allPoints, range), [allPoints, range]);

  const metricLabel = metric === 'score' ? 'Average score' : 'Average %';
  const dataKey = metric === 'score' ? 'score' : 'percentage';

  return (
    <div className="stack-md">
      <div className="form-grid">
        <SelectField
          label="Chart type"
          name="chartType"
          value={chartType}
          onChange={(event) => setChartType(event.target.value)}
          options={chartTypeOptions}
        />
        <SelectField
          label="Range"
          name="range"
          value={range}
          onChange={(event) => setRange(event.target.value)}
          options={rangeOptions}
        />
      </div>
      <p className="empty-inline" style={{ margin: 0 }}>
        {title} • {points.length} data point{points.length === 1 ? '' : 's'} in selected range.
      </p>
      {points.length === 0 ? (
        <div className="empty-state">No marks available to plot for the selected range.</div>
      ) : (
        <div style={{ width: '100%', height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'BAR' ? (
              <BarChart data={points} margin={{ top: 12, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="label" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey={dataKey} name={metricLabel} fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            ) : (
              <LineChart data={points} margin={{ top: 12, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="label" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey={dataKey} name={metricLabel} stroke="#4f46e5" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
