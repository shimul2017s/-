import type { DurationUnit } from '../types';

export function computeEndsAtIso(
  durationValue: number,
  durationUnit: DurationUnit,
  customDateIso?: string,
): { endsAt: string; effectiveDays: number } {
  if (durationUnit === 'custom' && customDateIso) {
    const parsed = new Date(customDateIso);
    if (!Number.isNaN(parsed.getTime())) {
      const diffDays = Math.max(
        1,
        Math.ceil((parsed.getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
      );
      return { endsAt: parsed.toISOString(), effectiveDays: diffDays };
    }
  }

  const count = Math.max(1, Math.min(3650, Math.round(durationValue || 1)));
  const target = new Date();

  if (durationUnit === 'years') {
    target.setFullYear(target.getFullYear() + count);
    return { endsAt: target.toISOString(), effectiveDays: count * 365 };
  }
  if (durationUnit === 'months') {
    target.setMonth(target.getMonth() + count);
    return { endsAt: target.toISOString(), effectiveDays: count * 30 };
  }

  target.setDate(target.getDate() + count);
  return { endsAt: target.toISOString(), effectiveDays: count };
}

export function formatDurationLabel(
  value: number,
  unit: DurationUnit,
): string {
  if (unit === 'years') return `${value} বছর`;
  if (unit === 'months') return `${value} মাস`;
  if (unit === 'custom') return 'নির্দিষ্ট তারিখ';
  return `${value} দিন`;
}

export interface CountdownParts {
  expired: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  compact: string;
}

export function getCountdown(endsAtIso: string, nowMs = Date.now()): CountdownParts {
  const targetMs = new Date(endsAtIso).getTime();
  if (Number.isNaN(targetMs) || targetMs <= nowMs) {
    return {
      expired: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      compact: 'সময় শেষ',
    };
  }

  const totalSeconds = Math.floor((targetMs - nowMs) / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  let compact = '';
  if (days > 365) {
    const yrs = Math.floor(days / 365);
    const remDays = days % 365;
    compact = `${yrs} বছর ${remDays} দিন বাকি`;
  } else if (days > 30) {
    const months = Math.floor(days / 30);
    const remDays = days % 30;
    compact = `${months} মাস ${remDays} দিন বাকি`;
  } else if (days > 0) {
    compact = `${days} দিন ${hours} ঘণ্টা বাকি`;
  } else {
    compact = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')} বাকি`;
  }

  return { expired: false, days, hours, minutes, seconds, compact };
}

export function formatBengaliDate(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('bn-BD', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
