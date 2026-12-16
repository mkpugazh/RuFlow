import { formatMinorUnits } from '../utils/currency';

export function CashFlowSvgChart({
  series = [],
  currency = 'INR',
  height = 210,
}) {
  if (!series.length) {
    return (
      <div className="h-52 rounded-lg border border-dashed border-slate-200 bg-slate-50 flex items-center justify-center text-xs text-slate-500">
        No cash-flow data available.
      </div>
    );
  }

  const maxMinor = Math.max(
    1,
    ...series.flatMap((d) => [d.inflowMinor || 0, d.outflowMinor || 0])
  );

  const chartWidth = 560;
  const padTop = 18;
  const padBottom = 34;
  const padLeft = 12;
  const padRight = 12;
  const plotHeight = height - padTop - padBottom;
  const groupWidth = (chartWidth - padLeft - padRight) / series.length;
  const barWidth = Math.min(28, Math.max(12, groupWidth * 0.24));
  const barGap = 6;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#556B2F]" />
            Inflow
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <span className="h-2.5 w-2.5 rounded-xs bg-sky-600" />
            Outflow
          </span>
        </div>
        <span className="text-[11px] font-mono text-slate-500 tabular-nums">
          Peak: {formatMinorUnits(maxMinor, currency)}
        </span>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${chartWidth} ${height}`}
          className="w-full h-auto min-w-[380px] select-none"
          role="img"
          aria-label="Cash-flow inflow versus outflow chart"
        >
          {[0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padTop + plotHeight * (1 - ratio);
            return (
              <line
                key={ratio}
                x1={padLeft}
                y1={y}
                x2={chartWidth - padRight}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
            );
          })}

          <line
            x1={padLeft}
            y1={padTop + plotHeight}
            x2={chartWidth - padRight}
            y2={padTop + plotHeight}
            stroke="#cbd5e1"
            strokeWidth="1.2"
          />

          {series.map((item, idx) => {
            const groupCenterX = padLeft + groupWidth * idx + groupWidth / 2;
            const inflowHeight = Math.round(
              ((item.inflowMinor || 0) / maxMinor) * plotHeight
            );
            const outflowHeight = Math.round(
              ((item.outflowMinor || 0) / maxMinor) * plotHeight
            );

            const inflowX = groupCenterX - barWidth - barGap / 2;
            const outflowX = groupCenterX + barGap / 2;

            const inflowY = padTop + plotHeight - inflowHeight;
            const outflowY = padTop + plotHeight - outflowHeight;

            return (
              <g key={item.period || idx}>
                <rect
                  x={inflowX}
                  y={inflowY}
                  width={barWidth}
                  height={inflowHeight}
                  rx="4"
                  fill="#556B2F"
                  className="hover:opacity-90 transition-opacity duration-200"
                >
                  <title>
                    {item.period} Inflow: {formatMinorUnits(item.inflowMinor, currency)}
                  </title>
                </rect>

                <rect
                  x={outflowX}
                  y={outflowY}
                  width={barWidth}
                  height={outflowHeight}
                  rx="4"
                  className="fill-sky-600 hover:opacity-90 transition-opacity duration-200"
                >
                  <title>
                    {item.period} Outflow: {formatMinorUnits(item.outflowMinor, currency)}
                  </title>
                </rect>

                <text
                  x={groupCenterX}
                  y={height - 10}
                  textAnchor="middle"
                  className="fill-slate-600 text-[11px] font-medium"
                >
                  {item.period}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

const SLICE_STROKES = ['#556B2F', '#0284c7', '#7A9447', '#64748b'];

export function CategoryDonutChart({ items = [], currency = 'INR' }) {
  const totalMinor = items.reduce(
    (sum, item) => sum + (item.amountMinor || 0),
    0
  );

  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const segments = items.reduce((acc, item, idx) => {
    const prevFraction = idx === 0 ? 0 : acc[idx - 1].nextFraction;
    const fraction =
      totalMinor > 0
        ? (item.amountMinor || 0) / totalMinor
        : (item.sharePercent || 0) / 100;
    acc.push({
      item,
      idx,
      dashLength: Math.max(0, fraction * circumference),
      dashOffset: -(prevFraction * circumference),
      nextFraction: prevFraction + fraction,
    });
    return acc;
  }, []);

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 140 140" className="w-36 h-36 -rotate-90">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#f1f5f9"
            strokeWidth="16"
          />
          {segments.map(({ item, idx, dashLength, dashOffset }) => (
            <circle
              key={item.category || idx}
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke={SLICE_STROKES[idx % SLICE_STROKES.length]}
              strokeWidth="16"
              strokeDasharray={`${dashLength} ${circumference}`}
              strokeDashoffset={dashOffset}
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-[10px] uppercase tracking-wider text-slate-400">
            Total
          </span>
          <span className="text-xs font-semibold text-slate-900 tabular-nums">
            {formatMinorUnits(totalMinor, currency)}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2.5">
        {items.map((item, idx) => (
          <div
            key={item.category || idx}
            className="flex items-center justify-between text-xs gap-2"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{
                  backgroundColor: SLICE_STROKES[idx % SLICE_STROKES.length],
                }}
              />
              <span className="font-medium text-slate-700 truncate">
                {item.category}
              </span>
            </div>
            <div className="text-right tabular-nums shrink-0">
              <span className="font-semibold text-slate-900">
                {formatMinorUnits(item.amountMinor || 0, currency)}
              </span>
              {typeof item.sharePercent === 'number' && (
                <span className="ml-1.5 text-slate-500">
                  ({item.sharePercent}%)
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}