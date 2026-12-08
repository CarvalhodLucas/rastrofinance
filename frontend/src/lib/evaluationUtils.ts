import type {
  EvaluationAction,
  EvaluationCurrency,
  HorizonTrend,
  TriggerType,
} from '@/types/finance';

/** Formata preço em pt-BR com R$, US$ ou € e até 6 casas decimais para valores < 0,01. */
export function formatAssetPrice(
  value: number | null | undefined,
  currency: EvaluationCurrency = 'BRL',
): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  const maxDecimals = abs > 0 && abs < 0.01 ? 6 : 2;
  const formatted = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: maxDecimals,
  }).format(value);

  const prefix =
    currency === 'USD' ? 'US$' : currency === 'EUR' ? '€' : 'R$';
  return `${prefix} ${formatted}`;
}

/** Formata nota (0–10) no padrão pt-BR com 1 casa decimal. */
export function formatScore(score: number | null | undefined): string {
  if (score == null || !Number.isFinite(score)) return '—';
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(score);
}

/** Formata data YYYY-MM-DD em pt-BR (dd/mm/aaaa). */
export function formatEvalDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const date = new Date(`${dateStr.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

/** Cor semântica para nota geral: ≥ 7 verde, 5–6,9 dourado, < 5 vermelho. */
export function getScoreColorClass(score: number): string {
  if (score >= 7) return 'text-accent-green';
  if (score >= 5) return 'text-accent-gold';
  return 'text-accent-red';
}

export function getScoreBarClass(score: number): string {
  if (score >= 7) return 'bg-accent-green';
  if (score >= 5) return 'bg-accent-gold';
  return 'bg-accent-red';
}

export function getScoreHex(score: number): string {
  if (score >= 7) return '#22C55E';
  if (score >= 5) return '#F5B700';
  return '#EF4444';
}

export function getActionColor(action: EvaluationAction): string {
  switch (action) {
    case 'COMPRAR':
    case 'ACUMULAR':
      return '#22C55E';
    case 'MANTER':
    case 'ESPERAR':
    case 'SEGURAR':
      return '#F5B700';
    case 'EVITAR':
    case 'TROCAR':
      return '#EF4444';
    default:
      return '#9CA3AF';
  }
}

export function getTrendConfig(trend: HorizonTrend): {
  arrow: string;
  label: string;
  colorClass: string;
} {
  switch (trend) {
    case 'ALTA':
      return { arrow: '↑', label: 'ALTA', colorClass: 'text-accent-green' };
    case 'BAIXA':
      return { arrow: '↓', label: 'BAIXA', colorClass: 'text-accent-red' };
    case 'LATERAL':
    default:
      return { arrow: '→', label: 'LATERAL', colorClass: 'text-accent-gold' };
  }
}

export function getTriggerColor(tipo: TriggerType): string {
  switch (tipo) {
    case 'COMPRA':
      return '#22C55E';
    case 'ALERTA':
      return '#EF4444';
    case 'REAVALIAR':
    default:
      return '#F5B700';
  }
}
