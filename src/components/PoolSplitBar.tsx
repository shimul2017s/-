import { formatBdt } from '../utils/payout';

interface PoolSplitBarProps {
  yesPool: number;
  noPool: number;
  compact?: boolean;
}

export function PoolSplitBar({ yesPool, noPool, compact = false }: PoolSplitBarProps) {
  const total = Math.max(0, yesPool) + Math.max(0, noPool);
  const yesPercent = total > 0 ? Math.round((yesPool / total) * 100) : 50;
  const noPercent = total > 0 ? 100 - yesPercent : 50;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
        <span className="text-emerald-700">
          হ্যাঁ {yesPercent}% {!compact && <span className="font-normal text-slate-500">· {formatBdt(yesPool)}</span>}
        </span>
        <span className="text-red-700">
          {!compact && <span className="font-normal text-slate-500">{formatBdt(noPool)} · </span>}না {noPercent}%
        </span>
      </div>
      <div className="w-full h-2.5 bg-red-100 rounded-full overflow-hidden flex">
        <div
          className="h-full bg-emerald-600 transition-transform duration-200 origin-left border-r-2 border-white"
          style={{ width: `${yesPercent}%` }}
        />
        <div
          className="h-full bg-red-600 transition-transform duration-200 origin-right"
          style={{ width: `${noPercent}%` }}
        />
      </div>
    </div>
  );
}
