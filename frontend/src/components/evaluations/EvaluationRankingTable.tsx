import {
  AlertCircle,
  ArrowRight,
  Check,
  Coins,
  Crown,
  Medal,
  Scale,
} from 'lucide-react';
import type { AssetEvaluation } from '@/types/finance';
import { Badge } from '@/components/ui/Badge';
import { formatPercent, getAmountColor } from '@/lib/format';
import {
  formatAssetPrice,
  formatEvalDate,
  formatScore,
  getActionColor,
  getScoreBarClass,
  getScoreColorClass,
  getTrendConfig,
} from '@/lib/evaluationUtils';
import { cn } from '@/lib/utils';

interface EvaluationRankingTableProps {
  items: AssetEvaluation[];
  compareTickers: string[];
  onToggleCompare: (ticker: string) => void;
  onSelect: (ticker: string) => void;
}

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40 font-mono text-xs font-bold">
        <Crown className="h-3.5 w-3.5" />
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-300/15 text-slate-200 ring-1 ring-slate-300/35 font-mono text-xs font-bold">
        <Medal className="h-3.5 w-3.5" />
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-orange-500/15 text-orange-300 ring-1 ring-orange-400/35 font-mono text-xs font-bold">
        <Medal className="h-3.5 w-3.5" />
      </span>
    );
  }
  return (
    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-bg-elevated font-mono text-xs font-semibold text-text-muted">
      {rank}
    </span>
  );
}

export function EvaluationRankingTable({
  items,
  compareTickers,
  onToggleCompare,
  onSelect,
}: EvaluationRankingTableProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-bg-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px] border-collapse text-left">
          <thead>
            <tr className="border-b border-border bg-bg-elevated/60 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              <th className="py-3 pl-4 pr-2 w-14 text-center">#</th>
              <th className="py-3 px-3">Ativo</th>
              <th className="py-3 px-3 w-36">Nota</th>
              <th className="py-3 px-3">Ação</th>
              <th className="py-3 px-3">Horizontes (C · M · L)</th>
              <th className="py-3 px-3 text-right">Preço · Pós-Análise</th>
              <th className="py-3 px-3 text-right">Minha Posição</th>
              <th className="py-3 px-3 text-right">Análise</th>
              <th className="py-3 pl-2 pr-4 w-24 text-center">Comparar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60 text-sm">
            {items.map((item, idx) => {
              const rank = idx + 1;
              const isStock = item.asset_type === 'STOCK';
              const isCompared = compareTickers.includes(item.ticker);
              const scorePct = Math.max(0, Math.min(100, (item.overall_score / 10) * 100));

              return (
                <tr
                  key={item.id}
                  onClick={() => onSelect(item.ticker)}
                  className={cn(
                    'group cursor-pointer transition-colors hover:bg-bg-elevated/50',
                    isCompared && 'bg-accent-gold/[0.04]',
                  )}
                >
                  {/* Posição */}
                  <td className="py-3 pl-4 pr-2 text-center">
                    <RankBadge rank={rank} />
                  </td>

                  {/* Ativo */}
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-text-primary group-hover:text-accent-gold transition-colors">
                        {item.ticker}
                      </span>
                      <Badge color={isStock ? '#60A5FA' : '#F59E0B'}>
                        {isStock ? 'Ação' : 'Cripto'}
                      </Badge>
                      {item.needs_review && (
                        <span
                          title="Avaliação precisa ser revisada"
                          className="inline-flex items-center text-amber-400"
                        >
                          <AlertCircle className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 max-w-[210px] truncate text-xs text-text-secondary">
                      {item.name}
                    </p>
                  </td>

                  {/* Nota com barra */}
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          'font-mono text-base font-bold w-8',
                          getScoreColorClass(item.overall_score),
                        )}
                      >
                        {formatScore(item.overall_score)}
                      </span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-bg-elevated">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all',
                            getScoreBarClass(item.overall_score),
                          )}
                          style={{ width: `${scorePct}%` }}
                        />
                      </div>
                    </div>
                  </td>

                  {/* Ação */}
                  <td className="py-3 px-3">
                    <Badge color={getActionColor(item.action)} className="font-semibold">
                      {item.action}
                    </Badge>
                  </td>

                  {/* Horizontes */}
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-1.5">
                      {(
                        [
                          { label: 'C', data: item.horizons?.curto },
                          { label: 'M', data: item.horizons?.medio },
                          { label: 'L', data: item.horizons?.longo },
                        ] as const
                      ).map((h) => {
                        const trend = h.data?.tendencia
                          ? getTrendConfig(h.data.tendencia)
                          : null;
                        return (
                          <span
                            key={h.label}
                            title={
                              h.data
                                ? `${h.label}: ${formatScore(h.data.nota)} (${h.data.tendencia})`
                                : `${h.label}: Sem dados`
                            }
                            className="inline-flex items-center gap-1 rounded-md bg-bg-elevated px-1.5 py-0.5 font-mono text-[11px]"
                          >
                            <span className="text-text-muted">{h.label}</span>
                            <span
                              className={cn(
                                'font-semibold',
                                h.data?.nota != null
                                  ? getScoreColorClass(h.data.nota)
                                  : 'text-text-muted',
                              )}
                            >
                              {h.data?.nota != null ? formatScore(h.data.nota) : '—'}
                            </span>
                            {trend && (
                              <span className={cn('text-[10px]', trend.colorClass)}>
                                {trend.arrow}
                              </span>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  </td>

                  {/* Preço e variação */}
                  <td className="py-3 px-3 text-right font-mono text-xs">
                    <div className="inline-flex items-center justify-end gap-1 text-text-secondary">
                      <span>
                        {formatAssetPrice(item.price_at_evaluation, item.price_currency)}
                      </span>
                      <ArrowRight className="h-3 w-3 text-text-muted" />
                      <span className="font-semibold text-text-primary">
                        {formatAssetPrice(item.current_price, item.price_currency)}
                      </span>
                    </div>
                    {item.price_change_pct != null && (
                      <div
                        className={cn(
                          'mt-0.5 font-semibold',
                          getAmountColor(item.price_change_pct),
                        )}
                      >
                        {formatPercent(item.price_change_pct)}
                      </div>
                    )}
                  </td>

                  {/* Minha Posição */}
                  <td className="py-3 px-3 text-right font-mono text-xs">
                    {item.position ? (
                      <div>
                        <div className="inline-flex items-center gap-1 text-text-secondary">
                          <Coins className="h-3 w-3 text-accent-gold" />
                          <span>
                            PM {formatAssetPrice(item.position.average_price, item.price_currency)}
                          </span>
                        </div>
                        {item.position.result_pct != null && (
                          <div
                            className={cn(
                              'mt-0.5 font-semibold',
                              getAmountColor(item.position.result_pct),
                            )}
                          >
                            {formatPercent(item.position.result_pct)}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-text-muted">—</span>
                    )}
                  </td>

                  {/* Data */}
                  <td className="py-3 px-3 text-right text-xs text-text-muted">
                    <div>{formatEvalDate(item.evaluation_date)}</div>
                    {item.days_since != null && (
                      <div className="text-[11px]">
                        há {item.days_since} {item.days_since === 1 ? 'dia' : 'dias'}
                      </div>
                    )}
                  </td>

                  {/* Comparar */}
                  <td
                    className="py-3 pl-2 pr-4 text-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleCompare(item.ticker)}
                      disabled={!isCompared && compareTickers.length >= 3}
                      title={
                        isCompared
                          ? 'Remover da comparação'
                          : compareTickers.length >= 3
                            ? 'Máximo de 3 ativos para comparar'
                            : 'Adicionar à comparação'
                      }
                      className={cn(
                        'inline-flex items-center justify-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                        isCompared
                          ? 'border-accent-gold bg-accent-gold/15 text-accent-gold'
                          : 'border-border bg-bg-primary text-text-secondary hover:border-accent-gold/40 hover:text-text-primary',
                      )}
                    >
                      {isCompared ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Scale className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
