import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Coins,
  ExternalLink,
  History,
  ShieldAlert,
  Target,
  XCircle,
} from 'lucide-react';
import { api } from '@/services/api';
import type { EvaluationDetail, EvaluationHorizon } from '@/types/finance';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { formatPercent, getAmountColor } from '@/lib/format';
import {
  formatAssetPrice,
  formatEvalDate,
  formatScore,
  getActionColor,
  getScoreBarClass,
  getScoreColorClass,
  getTrendConfig,
  getTriggerColor,
} from '@/lib/evaluationUtils';
import { cn } from '@/lib/utils';

export function AvaliacaoDetalhe() {
  const { ticker } = useParams<{ ticker: string }>();
  const navigate = useNavigate();

  const [data, setData] = useState<EvaluationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(null);

  const loadDetail = async () => {
    if (!ticker) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getEvaluation(ticker);
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao carregar detalhes da avaliação.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setOpenFaqIdx(null);
    void loadDetail();
  }, [ticker]);

  const handleBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof idx === 'number' && idx > 0) {
      navigate(-1);
    } else {
      navigate('/avaliacoes');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
        <Skeleton className="h-8 w-36" />
        <Card className="p-6 space-y-4">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-5 w-80" />
          <Skeleton className="h-16 w-full" />
        </Card>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-6">
        <Button
          variant="secondary"
          size="sm"
          onClick={handleBack}
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Button>
        <ErrorState message={error} onRetry={() => void loadDetail()} />
      </div>
    );
  }

  if (!data?.current) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-6">
        <Button
          variant="secondary"
          size="sm"
          onClick={handleBack}
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Button>
        <EmptyState
          title="Avaliação não encontrada"
          description={`Não encontramos nenhuma avaliação registrada para ${ticker ?? ''}.`}
        />
      </div>
    );
  }

  const evalItem = data.current;
  const history = data.history ?? [];
  const scoreColor = getScoreColorClass(evalItem.overall_score);
  const actionColor = getActionColor(evalItem.action);
  const isStock = evalItem.asset_type === 'STOCK';

  const horizonEntries: Array<{
    key: string;
    label: string;
    horizon?: EvaluationHorizon;
  }> = [
    { key: 'curto', label: 'Curto Prazo', horizon: evalItem.horizons?.curto },
    { key: 'medio', label: 'Médio Prazo', horizon: evalItem.horizons?.medio },
    { key: 'longo', label: 'Longo Prazo', horizon: evalItem.horizons?.longo },
  ];

  const qtyFormatted = evalItem.position
    ? new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 8 }).format(
        evalItem.position.quantity,
      )
    : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <div>
        <Button
          variant="secondary"
          size="sm"
          onClick={handleBack}
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Button>
      </div>

      {/* 1. Cabeçalho */}
      <Card>
        <CardContent className="p-5 md:p-6 space-y-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-mono text-3xl font-bold tracking-tight text-text-primary">
                  {evalItem.ticker}
                </h1>
                <Badge color={isStock ? '#60A5FA' : '#F59E0B'}>
                  {isStock ? 'Ação' : 'Cripto'}
                </Badge>
                {evalItem.market && (
                  <Badge color="#9CA3AF">{evalItem.market}</Badge>
                )}
                <Badge color={actionColor} className="font-semibold">
                  {evalItem.action}
                </Badge>
                {evalItem.needs_review && (
                  <Badge color="#F59E0B">
                    <AlertCircle className="h-3 w-3" />
                    Revisar
                  </Badge>
                )}
              </div>

              <p className="text-base font-medium text-text-secondary">
                {evalItem.name}
              </p>

              {evalItem.verdict && (
                <p className="max-w-3xl text-sm leading-relaxed text-text-primary">
                  {evalItem.verdict}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-text-muted">
                <span className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  Avaliado em {formatEvalDate(evalItem.evaluation_date)}
                  {evalItem.days_since != null && (
                    <span>
                      (há {evalItem.days_since}{' '}
                      {evalItem.days_since === 1 ? 'dia' : 'dias'})
                    </span>
                  )}
                </span>
                <span>· Nível: {evalItem.detail_level}</span>
              </div>
            </div>

            {/* Nota Geral Grande */}
            <div className="flex shrink-0 flex-row items-center justify-between rounded-xl border border-border bg-bg-primary/70 px-5 py-4 md:flex-col md:items-end">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Nota Geral
              </span>
              <div className="flex items-baseline gap-1 font-mono">
                <span className={cn('text-4xl font-bold', scoreColor)}>
                  {formatScore(evalItem.overall_score)}
                </span>
                <span className="text-sm text-text-muted">/ 10</span>
              </div>
            </div>
          </div>

          {/* Preços e Minha Posição */}
          <div className="grid grid-cols-1 gap-4 border-t border-border/70 pt-4 md:grid-cols-2">
            <div className="rounded-lg border border-border/70 bg-bg-primary/50 p-4 space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Preço na Avaliação → Atual
              </span>
              <div className="flex flex-wrap items-center gap-2 font-mono text-base">
                <span className="text-text-secondary">
                  {formatAssetPrice(
                    evalItem.price_at_evaluation,
                    evalItem.price_currency,
                  )}
                </span>
                <ArrowRight className="h-4 w-4 text-text-muted" />
                <span className="font-bold text-text-primary">
                  {formatAssetPrice(
                    evalItem.current_price,
                    evalItem.price_currency,
                  )}
                </span>
                {evalItem.price_change_pct != null && (
                  <span
                    className={cn(
                      'text-sm font-semibold',
                      getAmountColor(evalItem.price_change_pct),
                    )}
                  >
                    ({formatPercent(evalItem.price_change_pct)})
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-border/70 bg-bg-primary/50 p-4 space-y-1">
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted">
                <Coins className="h-3.5 w-3.5 text-accent-gold" />
                Minha Posição
              </span>
              {evalItem.position ? (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-sm">
                  <span className="text-text-primary">
                    Qtd: <strong>{qtyFormatted}</strong>
                  </span>
                  <span className="text-text-secondary">
                    PM:{' '}
                    <strong>
                      {formatAssetPrice(
                        evalItem.position.average_price,
                        evalItem.price_currency,
                      )}
                    </strong>
                  </span>
                  {evalItem.position.result_pct != null && (
                    <span
                      className={cn(
                        'font-bold',
                        getAmountColor(evalItem.position.result_pct),
                      )}
                    >
                      {formatPercent(evalItem.position.result_pct)}
                    </span>
                  )}
                </div>
              ) : (
                <p className="text-sm text-text-muted">
                  Você não possui posição ativa neste ativo.
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Resumo */}
      {evalItem.summary && (
        <Card>
          <CardHeader>
            <CardTitle>Resumo</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-line text-sm leading-relaxed text-text-primary">
              {evalItem.summary}
            </p>
          </CardContent>
        </Card>
      )}

      {/* 3. Perspectiva por prazo */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-text-secondary">
          Perspectiva por prazo
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {horizonEntries.map(({ key, label, horizon }) => {
            if (!horizon) {
              return (
                <Card key={key}>
                  <CardContent className="p-5 space-y-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                      {label}
                    </span>
                    <p className="text-sm text-text-muted">Sem dados.</p>
                  </CardContent>
                </Card>
              );
            }

            const trend = getTrendConfig(horizon.tendencia);
            return (
              <Card key={key} className="flex flex-col">
                <CardContent className="flex-1 p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                        {label}
                      </span>
                      <p className="text-sm font-semibold text-text-primary">
                        {horizon.periodo}
                      </p>
                    </div>
                    <div className="text-right font-mono">
                      <span
                        className={cn(
                          'text-2xl font-bold',
                          getScoreColorClass(horizon.nota),
                        )}
                      >
                        {formatScore(horizon.nota)}
                      </span>
                      <p className={cn('text-xs font-bold', trend.colorClass)}>
                        {trend.arrow} {trend.label}
                      </p>
                    </div>
                  </div>

                  {horizon.tese && (
                    <p className="text-sm leading-relaxed text-text-secondary">
                      {horizon.tese}
                    </p>
                  )}

                  {Array.isArray(horizon.gatilhos) &&
                    horizon.gatilhos.length > 0 && (
                      <div className="space-y-1 pt-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-accent-green">
                          Gatilhos
                        </p>
                        <ul className="list-disc pl-4 space-y-0.5 text-xs text-text-secondary">
                          {horizon.gatilhos.map((g, i) => (
                            <li key={i}>{g}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                  {Array.isArray(horizon.riscos) &&
                    horizon.riscos.length > 0 && (
                      <div className="space-y-1 pt-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-accent-red">
                          Riscos
                        </p>
                        <ul className="list-disc pl-4 space-y-0.5 text-xs text-text-secondary">
                          {horizon.riscos.map((r, i) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* 4. Notas por critério */}
      <Card>
        <CardHeader>
          <CardTitle>Notas por critério</CardTitle>
        </CardHeader>
        <CardContent>
          {evalItem.criteria.length === 0 ? (
            <p className="text-sm text-text-secondary">
              Avaliação resumida: o detalhamento por critério não foi
              registrado.
            </p>
          ) : (
            <div className="space-y-4">
              {evalItem.criteria.map((c, idx) => {
                const pct = Math.min(100, Math.max(0, (c.nota / 10) * 100));
                return (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-text-primary">
                        {c.nome}
                      </span>
                      <span
                        className={cn(
                          'font-mono text-sm font-bold',
                          getScoreColorClass(c.nota),
                        )}
                      >
                        {formatScore(c.nota)} / 10
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-bg-elevated">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all',
                          getScoreBarClass(c.nota),
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    {c.comentario && (
                      <p className="text-xs leading-relaxed text-text-secondary">
                        {c.comentario}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 5. Perguntas e respostas (accordion, só uma aberta por vez) */}
      {evalItem.faq.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Perguntas e respostas</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border/70">
            {evalItem.faq.map((faqItem, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={idx} className="py-3 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <span className="text-sm font-medium text-text-primary">
                      {faqItem.pergunta}
                    </span>
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 shrink-0 text-text-muted transition-transform duration-200',
                        isOpen ? 'rotate-180 text-accent-gold' : '',
                      )}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                      {faqItem.resposta}
                    </p>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* 6. Dados na data da avaliação */}
      {evalItem.key_data.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Dados na data da avaliação</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {evalItem.key_data.map((kd, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-border/70 bg-bg-primary/50 p-3"
                >
                  <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                    {kd.label}
                  </p>
                  <p className="mt-1 font-mono text-sm font-semibold text-text-primary">
                    {kd.valor}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 7. Pontos fortes / pontos fracos / riscos (3 colunas) */}
      {(evalItem.strengths.length > 0 ||
        evalItem.weaknesses.length > 0 ||
        evalItem.risks.length > 0) && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-1.5 text-accent-green">
                <CheckCircle2 className="h-4 w-4" />
                Pontos fortes
              </CardTitle>
            </CardHeader>
            <CardContent>
              {evalItem.strengths.length > 0 ? (
                <ul className="list-disc pl-4 space-y-1.5 text-sm text-text-secondary">
                  {evalItem.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-text-muted">—</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-1.5 text-accent-gold">
                <XCircle className="h-4 w-4" />
                Pontos fracos
              </CardTitle>
            </CardHeader>
            <CardContent>
              {evalItem.weaknesses.length > 0 ? (
                <ul className="list-disc pl-4 space-y-1.5 text-sm text-text-secondary">
                  {evalItem.weaknesses.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-text-muted">—</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-1.5 text-accent-red">
                <ShieldAlert className="h-4 w-4" />
                Riscos
              </CardTitle>
            </CardHeader>
            <CardContent>
              {evalItem.risks.length > 0 ? (
                <ul className="list-disc pl-4 space-y-1.5 text-sm text-text-secondary">
                  {evalItem.risks.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-text-muted">—</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* 8. Plano de entrada e tamanho da posição */}
      {(evalItem.entry_plan || evalItem.position_size) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              <Target className="h-4 w-4 text-accent-gold" />
              Plano de entrada e tamanho da posição
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {evalItem.entry_plan && (
              <div className="rounded-lg border border-border/70 bg-bg-primary/50 p-4 space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Plano de entrada
                </p>
                <p className="whitespace-pre-line text-sm leading-relaxed text-text-primary">
                  {evalItem.entry_plan}
                </p>
              </div>
            )}
            {evalItem.position_size && (
              <div className="rounded-lg border border-border/70 bg-bg-primary/50 p-4 space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Tamanho da posição
                </p>
                <p className="whitespace-pre-line text-sm leading-relaxed text-text-primary">
                  {evalItem.position_size}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* 9. Gatilhos */}
      {evalItem.triggers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-accent-gold" />
              Gatilhos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2.5">
              {evalItem.triggers.map((tr, idx) => (
                <li
                  key={idx}
                  className="flex flex-col gap-2 rounded-lg border border-border/60 bg-bg-primary/40 p-3 sm:flex-row sm:items-center"
                >
                  <Badge
                    color={getTriggerColor(tr.tipo)}
                    className="w-fit shrink-0 font-semibold"
                  >
                    {tr.tipo}
                  </Badge>
                  <span className="text-sm text-text-secondary">
                    {tr.descricao}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* 10. Cenários (só se houver) */}
      {evalItem.scenarios.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Cenários</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs uppercase tracking-wider text-text-muted">
                    <th className="py-2 pr-4 font-semibold">Nome</th>
                    <th className="py-2 pr-4 font-semibold">Probabilidade</th>
                    <th className="py-2 pr-4 font-semibold">Faixa</th>
                    <th className="py-2 font-semibold">Premissas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {evalItem.scenarios.map((sc, idx) => (
                    <tr key={idx}>
                      <td className="py-3 pr-4 font-medium text-text-primary whitespace-nowrap">
                        {sc.nome}
                      </td>
                      <td className="py-3 pr-4 font-mono text-text-secondary whitespace-nowrap">
                        {sc.probabilidade}
                      </td>
                      <td className="py-3 pr-4 font-mono text-text-primary whitespace-nowrap">
                        {sc.faixa}
                      </td>
                      <td className="py-3 text-text-secondary">
                        {sc.premissas}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 11. Histórico de notas */}
      {history.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              <History className="h-4 w-4 text-accent-gold" />
              Histórico de notas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="relative space-y-4 border-l border-border pl-5">
              {history.map((h) => (
                <div key={h.id} className="relative">
                  <span
                    className={cn(
                      'absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-bg-card',
                      h.is_current ? 'bg-accent-gold' : 'bg-text-muted',
                    )}
                  />
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs text-text-muted">
                      {formatEvalDate(h.evaluation_date)}
                    </span>
                    <span
                      className={cn(
                        'font-mono text-sm font-bold',
                        getScoreColorClass(h.overall_score),
                      )}
                    >
                      {formatScore(h.overall_score)}
                    </span>
                    <Badge color={getActionColor(h.action)}>{h.action}</Badge>
                    {h.is_current && <Badge color="#F5B700">Atual</Badge>}
                  </div>
                  {h.verdict && (
                    <p className="mt-1 text-sm text-text-secondary">
                      {h.verdict}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 12. Fontes */}
      {evalItem.sources.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Fontes</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {evalItem.sources.map((src, idx) => (
                <li key={idx}>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm text-accent-gold hover:underline"
                  >
                    <span>{src.titulo || src.url}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Rodapé */}
      <footer className="pb-4 text-center text-xs text-text-muted">
        Opinião informativa, não é recomendação financeira personalizada.
      </footer>
    </div>
  );
}
