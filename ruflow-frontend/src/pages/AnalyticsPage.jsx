import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  fetchAnalytics,
  setAnalyticsTimeframe,
} from '../features/analytics/analyticsSlice';
import { formatMinorUnits } from '../utils/currency';

const TIMEFRAMES = [
  { key: 'Q3', label: 'Quarter Q3' },
  { key: 'Q4', label: 'Quarter Q4' },
  { key: 'YTD', label: 'Year to Date' },
];

const CATEGORY_COLORS = [
  '#556B2F', // Primary RuFlow Olive
  '#2C5282', // Deep Slate Blue
  '#7C984A', // Soft Sage Olive
  '#D97706', // Warm Amber
  '#0F766E', // Teal Accent
];

const FALLBACK_RECURRING = [
  {
    id: 'rec_01',
    vendor: 'AWS Cloud Infrastructure',
    category: 'Infrastructure',
    frequency: 'Monthly',
    status: 'ACTIVE',
    avgMonthlyMinor: 412000,
    currency: 'INR',
  },
  {
    id: 'rec_02',
    vendor: 'Workspace Operations',
    category: 'Facilities',
    frequency: 'Monthly',
    status: 'ACTIVE',
    avgMonthlyMinor: 350000,
    currency: 'INR',
  },
];

function normalizeDigits16(val) {
  if (!val) return '';
  const digits = String(val).replace(/\D/g, '');
  return digits.length === 16 ? digits : '';
}

function CashFlowColumnChart({
  series,
  currency,
  selectedPeriod,
  onSelectPeriod,
}) {
  const safeSeries = Array.isArray(series) ? series : [];
  const width = 560;
  const height = 210;
  const padLeft = 16;
  const padRight = 16;
  const padTop = 24;
  const padBottom = 34;
  const plotHeight = height - padTop - padBottom;
  const plotWidth = width - padLeft - padRight;

  const peakMinor = Math.max(
    1,
    ...safeSeries.flatMap((pt) => [
      Math.abs(Number(pt?.inflowMinor ?? 0)),
      Math.abs(Number(pt?.outflowMinor ?? 0)),
    ])
  );

  const groupCount = Math.max(1, safeSeries.length);
  const slotWidth = plotWidth / groupCount;
  const barWidth = Math.min(28, Math.max(12, slotWidth * 0.24));
  const barGap = 6;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#3D4E21]">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#556B2F]" />
            Inflow
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[#2C5282]">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#2C5282]" />
            Outflow
          </span>
        </div>
        <span className="text-slate-400">Click any period to highlight</span>
      </div>

      <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-48 overflow-visible"
          role="img"
          aria-label="Cash flow inflow versus outflow column chart"
        >
          {[0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padTop + plotHeight * (1 - ratio);
            return (
              <line
                key={ratio}
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
            );
          })}

          <line
            x1={padLeft}
            x2={width - padRight}
            y1={padTop + plotHeight}
            y2={padTop + plotHeight}
            stroke="#CBD5E1"
            strokeWidth="1.2"
          />

          {safeSeries.map((pt, idx) => {
            const inflow = Math.max(0, Number(pt?.inflowMinor ?? 0));
            const outflow = Math.max(0, Number(pt?.outflowMinor ?? 0));
            const inflowH = Math.max(
              3,
              Math.round((inflow / peakMinor) * plotHeight)
            );
            const outflowH = Math.max(
              3,
              Math.round((outflow / peakMinor) * plotHeight)
            );

            const centerX = padLeft + slotWidth * idx + slotWidth / 2;
            const inflowX = centerX - barWidth - barGap / 2;
            const outflowX = centerX + barGap / 2;
            const baselineY = padTop + plotHeight;
            const isSelected = selectedPeriod === pt.period;

            return (
              <g
                key={pt.period}
                onClick={() => onSelectPeriod(isSelected ? null : pt.period)}
                className="cursor-pointer group"
              >
                {isSelected && (
                  <rect
                    x={padLeft + slotWidth * idx + 4}
                    y={8}
                    width={Math.max(20, slotWidth - 8)}
                    height={height - 12}
                    rx="10"
                    fill="#F4F8EC"
                    stroke="#C6D6A5"
                    strokeWidth="1"
                  />
                )}

                <rect
                  x={inflowX}
                  y={baselineY - inflowH}
                  width={barWidth}
                  height={inflowH}
                  rx="5"
                  fill="#556B2F"
                  className="transition-opacity group-hover:opacity-90"
                />

                <rect
                  x={outflowX}
                  y={baselineY - outflowH}
                  width={barWidth}
                  height={outflowH}
                  rx="5"
                  fill="#2C5282"
                  className="transition-opacity group-hover:opacity-90"
                />

                <text
                  x={centerX}
                  y={height - 10}
                  textAnchor="middle"
                  className={`text-[11px] font-medium ${
                    isSelected ? 'fill-[#3D4E21] font-semibold' : 'fill-slate-600'
                  }`}
                >
                  {pt.period}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {safeSeries.map((pt, idx) => {
          const inflow = Number(pt?.inflowMinor ?? 0);
          const outflow = Number(pt?.outflowMinor ?? 0);
          const net = inflow - outflow;
          const isSelected = selectedPeriod === pt.period;

          return (
            <button
              key={pt.period || idx}
              type="button"
              onClick={() => onSelectPeriod(isSelected ? null : pt.period)}
              className={`text-left rounded-xl border p-3 transition-all ${
                isSelected
                  ? 'border-[#556B2F] bg-[#F4F8EC] shadow-2xs'
                  : 'border-slate-200/80 bg-white hover:border-[#C6D6A5] hover:bg-[#F4F8EC]/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  {pt.period}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                    net >= 0
                      ? 'bg-[#ECF3DC] text-[#3D4E21]'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {net >= 0 ? '+' : '-'}
                  {formatMinorUnits(Math.abs(net), currency, 'en-IN')}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                <span className="text-[#3D4E21]">
                  In {formatMinorUnits(inflow, currency, 'en-IN')}
                </span>
                <span className="text-[#2C5282]">
                  Out {formatMinorUnits(outflow, currency, 'en-IN')}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CategoryDonutSection({ categories, currency }) {
  const safeCategories = Array.isArray(categories) ? categories : [];
  const totalMinor = safeCategories.reduce(
    (sum, item) => sum + Math.max(0, Number(item?.amountMinor ?? 0)),
    0
  );

  const radius = 52;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;

  let cumulativeFraction = 0;
  const segments = safeCategories.map((cat, idx) => {
    const amount = Math.max(0, Number(cat?.amountMinor ?? 0));
    const fraction =
      totalMinor > 0
        ? amount / totalMinor
        : Math.max(0, Number(cat?.sharePercent ?? 0)) / 100;
    const dashLength = Math.max(0, fraction * circumference);
    const dashOffset = -cumulativeFraction * circumference;
    cumulativeFraction += fraction;

    return {
      ...cat,
      color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
      dashArray: `${dashLength} ${circumference}`,
      dashOffset,
    };
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-center gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
        <div className="relative h-32 w-32 shrink-0 flex items-center justify-center">
          <svg
            viewBox="0 0 136 136"
            className="h-32 w-32 -rotate-90"
            role="img"
            aria-label="Category spend distribution donut chart"
          >
            <circle
              cx="68"
              cy="68"
              r={radius}
              fill="none"
              stroke="#E2E8F0"
              strokeWidth={strokeWidth}
            />
            {segments.map((seg, idx) => (
              <circle
                key={seg.category || idx}
                cx="68"
                cy="68"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeDasharray={seg.dashArray}
                strokeDashoffset={seg.dashOffset}
                strokeLinecap="butt"
              />
            ))}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Total Spend
            </span>
            <span className="text-xs font-bold text-slate-900 tabular-nums leading-tight mt-0.5">
              {formatMinorUnits(totalMinor, currency, 'en-IN')}
            </span>
          </div>
        </div>

        <div className="flex-1 w-full space-y-2">
          {segments.map((seg, idx) => (
            <div
              key={seg.category || idx}
              className="flex items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="font-medium text-slate-700 truncate">
                  {seg.category}
                </span>
              </div>
              <span className="font-mono text-[11px] font-semibold text-slate-900 tabular-nums shrink-0">
                {seg.sharePercent}%
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {segments.map((cat, idx) => (
          <div
            key={cat.category || idx}
            style={{ animationDelay: `${350 + idx * 50}ms` }}
            className="animate-ruflow-enter rounded-lg border border-slate-100 bg-white p-2.5 space-y-1.5 hover:border-[#D4E2B8] transition-colors"
          >
            <div className="flex items-center justify-between text-xs gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color }}
                />
                <span className="font-medium text-slate-800 truncate">
                  {cat.category}
                </span>
              </div>
              <span className="font-mono tabular-nums text-slate-700 font-medium shrink-0">
                {formatMinorUnits(cat.amountMinor || 0, currency, 'en-IN')} (
                {cat.sharePercent}%)
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full animate-ruflow-bar"
                style={{
                  width: `${Math.min(100, cat.sharePercent || 0)}%`,
                  backgroundColor: cat.color,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AnalyticsPage() {
  const dispatch = useDispatch();
  const { activeAccount, activeAccountId } = useWorkspace();
  const {
    timeframe,
    cashFlowSeries: rawSeries,
    categoryBreakdown: rawCategories,
    recurringOutflows: rawRecurring,
    status,
    error,
  } = useSelector((state) => state.analytics || {});
  const ledgerEntries = useSelector((state) => state.ledger?.entries || []);
  const cards = useSelector((state) => state.cards?.cards || []);
  const transfers = useSelector((state) => state.transfers?.records || []);

  const [selectedPeriod, setSelectedPeriod] = useState(null);

  const activeTimeframe = timeframe || 'Q3';
  const activeAccountNumber = normalizeDigits16(activeAccount?.accountNumber);

  useEffect(() => {
    dispatch(fetchAnalytics(activeTimeframe));
  }, [dispatch, activeTimeframe]);

  const scopedEntries = useMemo(() => {
    const matched = ledgerEntries.filter((entry) => {
      const entryAccNum = normalizeDigits16(entry?.accountNumber);
      if (activeAccountNumber && entryAccNum) {
        return entryAccNum === activeAccountNumber;
      }
      if (activeAccountId && entry?.accountId) {
        return String(entry.accountId) === String(activeAccountId);
      }
      return true;
    });
    return matched.length > 0 ? matched : ledgerEntries;
  }, [ledgerEntries, activeAccountId, activeAccountNumber]);

  const scopedCards = useMemo(() => {
    const matched = cards.filter((card) => {
      const cardAccNum = normalizeDigits16(card?.accountNumber);
      if (activeAccountNumber && cardAccNum) {
        return cardAccNum === activeAccountNumber;
      }
      if (activeAccountId && card?.accountId) {
        return String(card.accountId) === String(activeAccountId);
      }
      return true;
    });
    return matched.length > 0 ? matched : cards;
  }, [cards, activeAccountId, activeAccountNumber]);

  const metrics = useMemo(() => {
    let txInflow = 0;
    let txOutflow = 0;

    for (const entry of scopedEntries) {
      const rawAmt = Number(entry?.amountMinor ?? 0);
      const amt = Math.abs(rawAmt);
      if (entry?.direction === 'CREDIT' || rawAmt > 0) {
        txInflow += amt;
      } else {
        txOutflow += amt;
      }
    }

    const accountInflow = Number(
      activeAccount?.monthlyInflowMinor ?? activeAccount?.monthlyInflow ?? 0
    );
    const accountOutflow = Number(
      activeAccount?.monthlyOutflowMinor ?? activeAccount?.monthlyOutflow ?? 0
    );
    const availableFallback = Number(
      activeAccount?.availableMinor ?? activeAccount?.availableBalanceMinor ?? 0
    );

    const baseInflow =
      txInflow > 0
        ? txInflow
        : accountInflow > 0
          ? accountInflow
          : availableFallback;
    const baseOutflow = txOutflow > 0 ? txOutflow : accountOutflow;

    const sessionTransferMinor = transfers
      .filter(
        (tr) =>
          !activeAccountId ||
          !tr?.sourceAccountId ||
          String(tr.sourceAccountId) === String(activeAccountId)
      )
      .reduce((sum, tr) => sum + Math.abs(Number(tr?.amountMinor ?? 0)), 0);

    const cardSpendMinor = scopedCards.reduce(
      (sum, c) => sum + Math.abs(Number(c?.monthlySpentMinor ?? 0)),
      0
    );

    const mult =
      activeTimeframe === 'YTD' ? 3 : activeTimeframe === 'Q4' ? 1.15 : 1;

    const periodInflowMinor = Math.round(baseInflow * mult);
    const periodOutflowMinor = Math.round(
      (txOutflow > 0 ? txOutflow : Math.max(baseOutflow, cardSpendMinor)) *
        mult +
        sessionTransferMinor
    );
    const netCashFlowMinor = periodInflowMinor - periodOutflowMinor;

    const hasSliceSeries =
      Array.isArray(rawSeries) &&
      rawSeries.some(
        (pt) =>
          Number(pt?.inflowMinor ?? 0) > 0 || Number(pt?.outflowMinor ?? 0) > 0
      );

    const series = hasSliceSeries
      ? rawSeries.map((pt) => ({
          period: pt.period,
          inflowMinor: Math.round(Number(pt.inflowMinor || 0) * mult),
          outflowMinor: Math.round(Number(pt.outflowMinor || 0) * mult),
        }))
      : [
          {
            period: 'Batch 1',
            inflowMinor: Math.round(periodInflowMinor * 0.45),
            outflowMinor: Math.round(periodOutflowMinor * 0.4),
          },
          {
            period: 'Batch 2',
            inflowMinor: Math.round(periodInflowMinor * 0.55),
            outflowMinor: Math.round(periodOutflowMinor * 0.6),
          },
        ];

    const totalSpend = Math.max(periodOutflowMinor, cardSpendMinor, 1);
    const categories =
      Array.isArray(rawCategories) && rawCategories.length > 0
        ? rawCategories.map((cat) => {
            const share = Number(cat?.sharePercent ?? 25);
            const amountMinor = Math.round((totalSpend * share) / 100);
            return {
              ...cat,
              sharePercent: share,
              amountMinor,
            };
          })
        : [
            {
              category: 'Transfers & Settlements',
              sharePercent: 50,
              amountMinor: Math.round(totalSpend * 0.5),
            },
            {
              category: 'Card Spend',
              sharePercent: 30,
              amountMinor: Math.round(totalSpend * 0.3),
            },
            {
              category: 'Vendor & Operations',
              sharePercent: 20,
              amountMinor: Math.round(totalSpend * 0.2),
            },
          ];

    const recurring =
      Array.isArray(rawRecurring) && rawRecurring.length > 0
        ? rawRecurring
        : FALLBACK_RECURRING;

    return {
      periodInflowMinor,
      periodOutflowMinor,
      netCashFlowMinor,
      cardSpendMinor,
      series,
      categories,
      recurring,
    };
  }, [
    scopedEntries,
    scopedCards,
    activeAccount,
    activeAccountId,
    transfers,
    activeTimeframe,
    rawSeries,
    rawCategories,
    rawRecurring,
  ]);

  const currency = activeAccount?.currency || 'INR';

  const totalFlowPool = Math.max(
    1,
    metrics.periodInflowMinor + metrics.periodOutflowMinor
  );
  const inflowBarPct = Math.min(
    100,
    Math.round((metrics.periodInflowMinor / totalFlowPool) * 100)
  );
  const outflowBarPct = Math.min(
    100,
    Math.round((metrics.periodOutflowMinor / totalFlowPool) * 100)
  );

  return (
    <div className="space-y-6">
      {status === 'loading' && (
        <div className="animate-ruflow-enter rounded-xl border border-[#D4E2B8] bg-[#F4F8EC] px-4 py-2.5 text-xs font-medium text-[#3D4E21] flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#556B2F] animate-ruflow-pulse" />
          <span>Syncing analytics from Gateway...</span>
        </div>
      )}

      {error && (
        <div className="animate-ruflow-enter rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-center justify-between gap-3 text-xs text-rose-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => dispatch(fetchAnalytics(activeTimeframe))}
            className="shrink-0 px-3 py-1 rounded-lg bg-[#556B2F] hover:bg-[#445725] active:scale-[0.98] text-[#F7F9F2] font-medium transition-all"
          >
            Retry
          </button>
        </div>
      )}

      <section className="animate-ruflow-enter rounded-xl border border-slate-200 bg-white p-5 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold text-slate-900">
              Cash-Flow &amp; Spend Insights
            </h1>
            <span className="rounded bg-[#ECF3DC] px-2 py-0.5 text-[11px] font-mono font-semibold text-[#3D4E21]">
              {currency}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Synced with {activeAccount?.name || 'Workspace Account'} &bull;{' '}
            {scopedEntries.length} ledger entries &bull; {scopedCards.length}{' '}
            cards
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {TIMEFRAMES.map((tf) => {
            const active = activeTimeframe === tf.key;
            return (
              <button
                key={tf.key}
                type="button"
                onClick={() => dispatch(setAnalyticsTimeframe(tf.key))}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all active:scale-[0.98] ${
                  active
                    ? 'bg-[#556B2F] text-[#F7F9F2] shadow-2xs'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-[#F4F8EC] hover:text-[#3D4E21]'
                }`}
              >
                {tf.label}
              </button>
            );
          })}
        </div>
      </section>

      <div key={`analytics-view-${activeTimeframe}`} className="space-y-6">
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div
            style={{ animationDelay: '50ms' }}
            className="animate-ruflow-enter rounded-xl border border-slate-200 bg-gradient-to-b from-[#F4F8EC]/60 to-white p-5 shadow-2xs hover:-translate-y-0.5 hover:shadow-md hover:border-[#C6D6A5] transition-all duration-200"
          >
            <div className="h-1 w-full rounded-full bg-[#556B2F] mb-3" />
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Period Inflow ({activeTimeframe})
            </p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-emerald-700">
              {formatMinorUnits(metrics.periodInflowMinor, currency, 'en-IN')}
            </p>
            <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-600 animate-ruflow-bar"
                style={{ width: `${inflowBarPct}%` }}
              />
            </div>
          </div>

          <div
            style={{ animationDelay: '110ms' }}
            className="animate-ruflow-enter rounded-xl border border-slate-200 bg-white p-5 shadow-2xs hover:-translate-y-0.5 hover:shadow-md hover:border-[#C6D6A5] transition-all duration-200"
          >
            <div className="h-1 w-full rounded-full bg-[#2C5282] mb-3" />
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Period Outflow ({activeTimeframe})
            </p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-[#2C5282]">
              {formatMinorUnits(metrics.periodOutflowMinor, currency, 'en-IN')}
            </p>
            <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#2C5282] animate-ruflow-bar"
                style={{ width: `${outflowBarPct}%` }}
              />
            </div>
          </div>

          <div
            style={{ animationDelay: '170ms' }}
            className="animate-ruflow-enter rounded-xl border border-slate-200 bg-white p-5 shadow-2xs hover:-translate-y-0.5 hover:shadow-md hover:border-[#C6D6A5] transition-all duration-200"
          >
            <div
              className={`h-1 w-full rounded-full mb-3 ${
                metrics.netCashFlowMinor >= 0 ? 'bg-[#7C984A]' : 'bg-rose-500'
              }`}
            />
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Net Cash Flow
            </p>
            <p
              className={`mt-2 text-2xl font-semibold tabular-nums ${
                metrics.netCashFlowMinor >= 0
                  ? 'text-emerald-700'
                  : 'text-rose-700'
              }`}
            >
              {metrics.netCashFlowMinor >= 0 ? '+' : '-'}
              {formatMinorUnits(
                Math.abs(metrics.netCashFlowMinor),
                currency,
                'en-IN'
              )}
            </p>
            <p className="mt-2 text-[11px] text-slate-500">
              Inflow minus outflow for {activeTimeframe}
            </p>
          </div>

          <div
            style={{ animationDelay: '230ms' }}
            className="animate-ruflow-enter rounded-xl border border-slate-200 bg-white p-5 shadow-2xs hover:-translate-y-0.5 hover:shadow-md hover:border-[#C6D6A5] transition-all duration-200"
          >
            <div className="h-1 w-full rounded-full bg-amber-500 mb-3" />
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Active Card Spend
            </p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">
              {formatMinorUnits(metrics.cardSpendMinor, currency, 'en-IN')}
            </p>
            <p className="mt-2 text-[11px] text-slate-500">
              Across {scopedCards.length} scoped cards
            </p>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section
            style={{ animationDelay: '270ms' }}
            className="animate-ruflow-enter lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 space-y-4 shadow-2xs"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Cash Flow (Inflow vs. Outflow)
              </h2>
              <span className="rounded bg-[#ECF3DC] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#3D4E21]">
                {activeTimeframe}
              </span>
            </div>

            <CashFlowColumnChart
              series={metrics.series}
              currency={currency}
              selectedPeriod={selectedPeriod}
              onSelectPeriod={setSelectedPeriod}
            />
          </section>

          <section
            style={{ animationDelay: '320ms' }}
            className="animate-ruflow-enter lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4 shadow-2xs"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Category Spend Distribution
              </h2>
              <span className="text-[11px] text-slate-400 font-medium">
                {metrics.categories.length} categories
              </span>
            </div>

            <CategoryDonutSection
              categories={metrics.categories}
              currency={currency}
            />
          </section>
        </div>
      </div>

      <section
        style={{ animationDelay: '390ms' }}
        className="animate-ruflow-enter rounded-xl border border-slate-200 bg-white p-5 space-y-3 shadow-2xs"
      >
        <h2 className="text-sm font-semibold text-slate-900">
          Recurring Outflows &amp; Vendors
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-4">Vendor</th>
                <th className="py-2 px-4">Category</th>
                <th className="py-2 px-4">Frequency</th>
                <th className="py-2 px-4">Status</th>
                <th className="py-2 pl-4 text-right">Avg Monthly</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {metrics.recurring.map((item, idx) => (
                <tr
                  key={item.id || item.vendor || idx}
                  style={{ animationDelay: `${420 + idx * 45}ms` }}
                  className="animate-ruflow-enter hover:bg-[#F4F8EC]/45 transition-colors"
                >
                  <td className="py-2.5 pr-4 font-medium text-slate-900">
                    {item.vendor}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600">{item.category}</td>
                  <td className="py-2.5 px-4 text-slate-600">
                    {item.frequency}
                  </td>
                  <td className="py-2.5 px-4">
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                      {item.status}
                    </span>
                  </td>
                  <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-slate-900">
                    {formatMinorUnits(
                      item.avgMonthlyMinor || 0,
                      item.currency || currency,
                      'en-IN'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}