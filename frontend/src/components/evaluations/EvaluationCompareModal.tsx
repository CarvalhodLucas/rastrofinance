import { useEffect, useMemo } from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { Crown, ExternalLink, Scale, X } from 'lucide-react';
import type { AssetEvaluation } from '@/types/finance';
import { Badge } from '@/components/ui/Badge';
import { formatPercent, getAmountColor } from '@/lib/format';
import {
  formatAssetPrice,
  formatEvalDate,
  formatScore,
  getActionColor,
  getScoreColorClass,
  getTrendConfig,
} from '@/lib/evaluationUtils';
import { cn } from '@/lib/utils';

interface EvaluationCompareModalProps {
  items: AssetEvaluation[];
  onClose: () => void;
  onRemove: (ticker: string) => void;
  onOpenDetail: (ticker: string) => void;
}

const SERIES_COLORS = ['#F5B700', '#22C55E', '#60A5FA'];

export function EvaluationCompareModal({
  items,
  onClose,
  onRemove,
  onOpenDetail,
}: EvaluationCompareModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const radarData = useMemo(() => {
    const axes = [
      { metric: 'Geral', get: (i: AssetEvaluation) => i.overall_score },
      { metric: 'Curto', get: (i: AssetEvaluation) => i.horizons?.curto?.nota ?? 0 },
      { metric: 'Médio', get: (i: AssetEvaluation) => i.horizons?.medio?.nota ?? 0 },
      { metric: 'Longo', get: (i: AssetEvaluation) => i.horizons?.longo?.nota ?? 0 },
    ];
    return axes.map((axis) => {
      const row: Record<string, string | number> = { metric: axis.metric };
      items.forEach((item) => {
        row[item.ticker] = Number(axis.get(item).toFixed(2));
      });
      return row;
    });
  }, [items]);

  const maxScore = Math.max(...items.map((i) => i.overall_score));
  const maxCurto = Math.max(...items.map((i) => i.horizons?.curto?.nota ?? -1));
  const maxMedio = Math.max(...items.map((i) => i.horizons?.medio?.nota ?? -1));
  const maxLongo = Math.max(...items.map((i) => i.horizons?.longo?.nota ?? -1));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-gold/15 text-accent-gold">
              <Scale className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-text-primary">
                Comparador de Avaliações
              </h2>
              <p className="text-xs text-text-secondary">
                Comparação lado a lado de notas, horizontes, preço e teses
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-text-muted transition-colors hover:bg-bg-elevated hover:text-text-primary cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 space-y-6">
          {/* Radar Chart */}
          <div className="rounded-xl border border-border bg-bg-primary/50 p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Perfil de Notas por Horizonte
              </span>
              <div className="flex flex-wrap items-center gap-3">
                {items.map((item, idx) => (
                  <span
                    key={item.ticker}
                    className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-text-primary"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
                    />
                    {item.ticker}
                  </span>
                ))}
              </div>
            </div>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="rgba(148,163,184,0.2)" />
                  <PolarAngleAxis
                    dataKey="metric"
                    tick={{ fill: '#CBD5E1', fontSize: 12, fontWeight: 600 }}
                  />
                  <PolarRadiusAxis
                    domain={[0, 10]}
                    tick={{ fill: '#64748B', fontSize: 10 }}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      borderColor: '#1E293B',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  {items.map((item, idx) => {
                    const color = SERIES_COLORS[idx % SERIES_COLORS.length];
                    return (
                      <Radar
                        key={item.ticker}
                        name={item.ticker}
                        dataKey={item.ticker}
                        stroke={color}
                        fill={color}
                        fillOpacity={0.18}
                        strokeWidth={2}
                      />
                    );
                  })}
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Tabela Comparativa */}
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-bg-elevated/60">
                  <th className="w-40 p-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
                    Critério
                  </th>
                  {items.map((item, idx) => (
                    <th key={item.id} className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{
                                backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length],
                              }}
                            />
                            <span className="font-mono text-base font-bold text-text-primary">
                              {item.ticker}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs font-normal text-text-secondary">
                            {item.name}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenDetail(item.ticker)}
                            title="Abrir análise completa"
                            className="rounded p-1 text-text-muted hover:bg-bg-primary hover:text-accent-gold cursor-pointer"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </button>
                          {items.length > 2 && (
                            <button
                              type="button"
                              onClick={() => onRemove(item.ticker)}
                              title="Remover da comparação"
                              className="rounded p-1 text-text-muted hover:bg-bg-primary hover:text-accent-red cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {/* Nota Geral */}
                <tr>
                  <td className="p-3 text-xs font-semibold text-text-muted">Nota Geral</td>
                  {items.map((item) => {
                    const isBest = item.overall_score === maxScore;
                    return (
                      <td key={item.id} className="p-3">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              'font-mono text-xl font-bold',
                              getScoreColorClass(item.overall_score),
                            )}
                          >
                            {formatScore(item.overall_score)}
                          </span>
                          {isBest && (
                            <Crown className="h-4 w-4 text-accent-gold" />
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>

                {/* Ação */}
                <tr>
                  <td className="p-3 text-xs font-semibold text-text-muted">Recomendação</td>
                  {items.map((item) => (
                    <td key={item.id} className="p-3">
                      <Badge color={getActionColor(item.action)} className="font-semibold">
                        {item.action}
                      </Badge>
                    </td>
                  ))}
                </tr>

                {/* Horizontes */}
                {(
                  [
                    { label: 'Curto Prazo', key: 'curto', max: maxCurto },
                    { label: 'Médio Prazo', key: 'medio', max: maxMedio },
                    { label: 'Longo Prazo', key: 'longo', max: maxLongo },
                  ] as const
                ).map((h) => (
                  <tr key={h.key}>
                    <td className="p-3 text-xs font-semibold text-text-muted">{h.label}</td>
                    {items.map((item) => {
                      const data = item.horizons?.[h.key];
                      const trend = data?.tendencia ? getTrendConfig(data.tendencia) : null;
                      const isBest = data?.nota != null && data.nota === h.max && h.max >= 0;
                      return (
                        <td key={item.id} className="p-3 font-mono text-xs">
                          {data?.nota != null ? (
                            <div className="flex items-center gap-1.5">
                              <span
                                className={cn(
                                  'text-sm font-bold',
                                  getScoreColorClass(data.nota),
                                )}
                              >
                                {formatScore(data.nota)}
                              </span>
                              {trend && (
                                <span className={cn('font-semibold', trend.colorClass)}>
                                  {trend.arrow} {trend.label}
                                </span>
                              )}
                              {isBest && <Crown className="h-3.5 w-3.5 text-accent-gold" />}
                            </div>
                          ) : (
                            <span className="text-text-muted">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}

                {/* Preço & Variação */}
                <tr>
                  <td className="p-3 text-xs font-semibold text-text-muted">
                    Preço Atual / Var.
                  </td>
                  {items.map((item) => (
                    <td key={item.id} className="p-3 font-mono text-xs">
                      <div className="font-semibold text-text-primary">
                        {formatAssetPrice(item.current_price, item.price_currency)}
                      </div>
                      {item.price_change_pct != null && (
                        <div className={cn('font-semibold', getAmountColor(item.price_change_pct))}>
                          {formatPercent(item.price_change_pct)} desde {formatEvalDate(item.evaluation_date)}
                        </div>
                      )}
                    </td>
                  ))}
                </tr>

                {/* Posição */}
                <tr>
                  <td className="p-3 text-xs font-semibold text-text-muted">Minha Posição</td>
                  {items.map((item) => (
                    <td key={item.id} className="p-3 font-mono text-xs">
                      {item.position ? (
                        <div>
                          <div className="text-text-secondary">
                            PM {formatAssetPrice(item.position.average_price, item.price_currency)}
                          </div>
                          {item.position.result_pct != null && (
                            <div
                              className={cn(
                                'font-semibold',
                                getAmountColor(item.position.result_pct),
                              )}
                            >
                              {formatPercent(item.position.result_pct)}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-text-muted">Fora da carteira</span>
                      )}
                    </td>
                  ))}
                </tr>

                {/* Veredito */}
                <tr>
                  <td className="p-3 text-xs font-semibold text-text-muted align-top">
                    Veredito
                  </td>
                  {items.map((item) => (
                    <td key={item.id} className="p-3 text-xs text-text-secondary align-top">
                      {item.verdict || '—'}
                    </td>
                  ))}
                </tr>

                {/* Pontos Fortes */}
                <tr>
                  <td className="p-3 text-xs font-semibold text-text-muted align-top">
                    Pontos Fortes
                  </td>
                  {items.map((item) => (
                    <td key={item.id} className="p-3 text-xs text-text-secondary align-top">
                      {item.strengths?.length ? (
                        <ul className="space-y-1 list-disc pl-4">
                          {item.strengths.slice(0, 3).map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      ) : (
                        '—'
                      )}
                    </td>
                  ))}
                </tr>

                {/* Principais Riscos */}
                <tr>
                  <td className="p-3 text-xs font-semibold text-text-muted align-top">
                    Principais Riscos
                  </td>
                  {items.map((item) => (
                    <td key={item.id} className="p-3 text-xs text-text-secondary align-top">
                      {item.risks?.length ? (
                        <ul className="space-y-1 list-disc pl-4">
                          {item.risks.slice(0, 3).map((r, i) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ul>
                      ) : (
                        '—'
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
