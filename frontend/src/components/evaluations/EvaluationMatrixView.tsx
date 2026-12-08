import { useMemo } from 'react';
import {
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { Compass, Sparkles, TrendingUp } from 'lucide-react';
import type { AssetEvaluation, EvaluationAction } from '@/types/finance';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatPercent } from '@/lib/format';
import {
  formatAssetPrice,
  formatScore,
  getActionColor,
  getScoreColorClass,
} from '@/lib/evaluationUtils';
import { cn } from '@/lib/utils';

interface EvaluationMatrixViewProps {
  items: AssetEvaluation[];
  onSelect: (ticker: string) => void;
}

interface ScatterPoint {
  ticker: string;
  name: string;
  x: number;
  y: number;
  z: number;
  action: EvaluationAction;
  assetType: 'STOCK' | 'CRYPTO';
  owned: boolean;
  currentPrice: number | null | undefined;
  currency: AssetEvaluation['price_currency'];
  color: string;
}

export function EvaluationMatrixView({ items, onSelect }: EvaluationMatrixViewProps) {
  const scatterData = useMemo<ScatterPoint[]>(() => {
    return items
      .filter((item) => item.price_change_pct != null && Number.isFinite(item.price_change_pct))
      .map((item) => ({
        ticker: item.ticker,
        name: item.name,
        x: Number((item.price_change_pct ?? 0).toFixed(2)),
        y: Number(item.overall_score.toFixed(2)),
        z: item.position ? 160 : 95,
        action: item.action,
        assetType: item.asset_type,
        owned: Boolean(item.position),
        currentPrice: item.current_price,
        currency: item.price_currency,
        color: getActionColor(item.action),
      }));
  }, [items]);

  const actionBreakdown = useMemo(() => {
    const counts = new Map<EvaluationAction, number>();
    for (const item of items) {
      counts.set(item.action, (counts.get(item.action) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([action, count]) => ({
        action,
        count,
        pct: items.length > 0 ? (count / items.length) * 100 : 0,
        color: getActionColor(action),
      }))
      .sort((a, b) => b.count - a.count);
  }, [items]);

  const horizonAverages = useMemo(() => {
    const calc = (picker: (item: AssetEvaluation) => number | undefined) => {
      const vals = items
        .map(picker)
        .filter((v): v is number => v != null && Number.isFinite(v));
      if (vals.length === 0) return null;
      return vals.reduce((acc, v) => acc + v, 0) / vals.length;
    };

    return [
      { label: 'Curto Prazo', code: 'C', avg: calc((i) => i.horizons?.curto?.nota) },
      { label: 'Médio Prazo', code: 'M', avg: calc((i) => i.horizons?.medio?.nota) },
      { label: 'Longo Prazo', code: 'L', avg: calc((i) => i.horizons?.longo?.nota) },
    ];
  }, [items]);

  const sweetSpotAssets = useMemo(() => {
    return items
      .filter(
        (i) =>
          i.overall_score >= 6.8 &&
          i.price_change_pct != null &&
          i.price_change_pct < 0,
      )
      .sort((a, b) => (a.price_change_pct ?? 0) - (b.price_change_pct ?? 0))
      .slice(0, 5);
  }, [items]);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* Scatter Matrix: Qualidade x Desconto */}
      <Card className="lg:col-span-2">
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-text-primary">
                <Compass className="h-4 w-4 text-accent-gold" />
                Matriz Qualidade × Variação pós-Análise
              </h2>
              <p className="text-xs text-text-secondary">
                Quadrante superior esquerdo destaca ativos de nota alta que ficaram mais baratos após a análise. Clique em um ponto para abrir.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-muted">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-accent-green" /> Comprar/Acumular
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-accent-gold" /> Manter/Esperar
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-accent-red" /> Evitar/Trocar
              </span>
            </div>
          </div>

          {scatterData.length === 0 ? (
            <div className="flex h-[320px] items-center justify-center rounded-lg border border-dashed border-border text-sm text-text-muted">
              Sem dados de variação de preço suficientes para exibir a matriz nos filtros atuais.
            </div>
          ) : (
            <div className="h-[340px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 16, right: 20, bottom: 20, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
                  <XAxis
                    type="number"
                    dataKey="x"
                    name="Variação"
                    unit="%"
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    stroke="#334155"
                    label={{
                      value: 'Variação pós-análise (%)',
                      position: 'insideBottom',
                      offset: -10,
                      fill: '#64748B',
                      fontSize: 11,
                    }}
                  />
                  <YAxis
                    type="number"
                    dataKey="y"
                    name="Nota"
                    domain={[0, 10]}
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    stroke="#334155"
                    label={{
                      value: 'Nota Geral',
                      angle: -90,
                      position: 'insideLeft',
                      fill: '#64748B',
                      fontSize: 11,
                    }}
                  />
                  <ZAxis type="number" dataKey="z" range={[70, 200]} />
                  <ReferenceLine
                    x={0}
                    stroke="#F5B700"
                    strokeDasharray="4 4"
                    strokeOpacity={0.55}
                  />
                  <ReferenceLine
                    y={7}
                    stroke="#22C55E"
                    strokeDasharray="4 4"
                    strokeOpacity={0.55}
                  />
                  <Tooltip
                    cursor={{ strokeDasharray: '3 3', stroke: '#F5B700' }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const pt = payload[0].payload as ScatterPoint;
                      return (
                        <div className="rounded-lg border border-border bg-bg-card/95 p-3 shadow-xl backdrop-blur">
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-mono text-sm font-bold text-text-primary">
                              {pt.ticker}
                            </span>
                            <Badge color={pt.color}>{pt.action}</Badge>
                          </div>
                          <p className="text-xs text-text-secondary mt-0.5">{pt.name}</p>
                          <div className="mt-2 space-y-1 font-mono text-xs">
                            <div className="flex justify-between gap-4">
                              <span className="text-text-muted">Nota:</span>
                              <span className={cn('font-bold', getScoreColorClass(pt.y))}>
                                {formatScore(pt.y)}
                              </span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-text-muted">Variação:</span>
                              <span
                                className={
                                  pt.x >= 0 ? 'text-accent-green font-semibold' : 'text-accent-red font-semibold'
                                }
                              >
                                {formatPercent(pt.x)}
                              </span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-text-muted">Preço atual:</span>
                              <span className="text-text-primary">
                                {formatAssetPrice(pt.currentPrice, pt.currency)}
                              </span>
                            </div>
                            {pt.owned && (
                              <div className="text-[11px] text-accent-gold pt-1">
                                ★ Presente na sua carteira
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Scatter
                    data={scatterData}
                    onClick={(data) => {
                      const pt = data as unknown as ScatterPoint;
                      if (pt?.ticker) onSelect(pt.ticker);
                    }}
                    className="cursor-pointer"
                  >
                    {scatterData.map((entry) => (
                      <Cell
                        key={entry.ticker}
                        fill={entry.color}
                        fillOpacity={entry.owned ? 0.95 : 0.72}
                        stroke={entry.owned ? '#F5B700' : '#0F172A'}
                        strokeWidth={entry.owned ? 2 : 1}
                      />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Legenda dos Quadrantes */}
          <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] sm:grid-cols-4">
            <div className="rounded-lg border border-accent-green/25 bg-accent-green/5 px-2.5 py-1.5">
              <span className="font-semibold text-accent-green">↖ Zona de Desconto</span>
              <p className="text-text-muted">Nota ≥ 7 e preço caiu</p>
            </div>
            <div className="rounded-lg border border-accent-gold/25 bg-accent-gold/5 px-2.5 py-1.5">
              <span className="font-semibold text-accent-gold">↗ Momentum Forte</span>
              <p className="text-text-muted">Nota ≥ 7 e preço subiu</p>
            </div>
            <div className="rounded-lg border border-border bg-bg-elevated/40 px-2.5 py-1.5">
              <span className="font-semibold text-text-secondary">↙ Observar</span>
              <p className="text-text-muted">Nota &lt; 7 e preço caiu</p>
            </div>
            <div className="rounded-lg border border-accent-red/25 bg-accent-red/5 px-2.5 py-1.5">
              <span className="font-semibold text-accent-red">↘ Cautela</span>
              <p className="text-text-muted">Nota &lt; 7 e preço subiu</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Coluna lateral: Zona de Desconto + Distribuição */}
      <div className="space-y-4">
        {/* Radar: Qualidade com Desconto */}
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-text-primary">
                <Sparkles className="h-4 w-4 text-accent-green" />
                Qualidade com Desconto
              </h3>
              <span className="text-[11px] text-text-muted">Nota ≥ 6,8 · em queda</span>
            </div>
            {sweetSpotAssets.length === 0 ? (
              <p className="text-xs text-text-muted">
                Nenhum ativo neste recorte com nota ≥ 6,8 e queda pós-análise.
              </p>
            ) : (
              <div className="space-y-2">
                {sweetSpotAssets.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelect(item.ticker)}
                    className="flex w-full items-center justify-between rounded-lg border border-border/70 bg-bg-primary/50 px-3 py-2 text-left transition-colors hover:border-accent-gold/50 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-text-primary">
                          {item.ticker}
                        </span>
                        <span
                          className={cn(
                            'font-mono text-xs font-bold',
                            getScoreColorClass(item.overall_score),
                          )}
                        >
                          {formatScore(item.overall_score)}
                        </span>
                      </div>
                      <p className="truncate text-[11px] text-text-muted">{item.name}</p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-accent-red">
                      {formatPercent(item.price_change_pct ?? 0)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Distribuição por Ação */}
        <Card>
          <CardContent className="p-4 space-y-3">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-text-primary">
              <TrendingUp className="h-4 w-4 text-accent-gold" />
              Distribuição por Veredito
            </h3>
            <div className="space-y-2">
              {actionBreakdown.map((row) => (
                <div key={row.action} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-text-primary">{row.action}</span>
                    <span className="font-mono text-text-secondary">
                      {row.count} ({row.pct.toFixed(0)}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-elevated">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${row.pct}%`, backgroundColor: row.color }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Médias por horizonte */}
            <div className="grid grid-cols-3 gap-2 border-t border-border/60 pt-3">
              {horizonAverages.map((h) => (
                <div
                  key={h.code}
                  className="rounded-lg bg-bg-primary/60 p-2 text-center border border-border/50"
                >
                  <div className="text-[10px] uppercase tracking-wider text-text-muted">
                    {h.label.split(' ')[0]}
                  </div>
                  <div
                    className={cn(
                      'mt-0.5 font-mono text-sm font-bold',
                      h.avg != null ? getScoreColorClass(h.avg) : 'text-text-muted',
                    )}
                  >
                    {h.avg != null ? formatScore(h.avg) : '—'}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
