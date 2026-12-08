import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Award,
  Calendar,
  Check,
  ClipboardCheck,
  Coins,
  Compass,
  Crown,
  LayoutGrid,
  ListOrdered,
  Medal,
  RotateCcw,
  Scale,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tag,
  TrendingDown,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import { api } from '@/services/api';
import type {
  AssetEvaluation,
  EvaluationAction,
  EvaluationCurrency,
} from '@/types/finance';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { EvaluationRankingTable } from '@/components/evaluations/EvaluationRankingTable';
import { EvaluationMatrixView } from '@/components/evaluations/EvaluationMatrixView';
import { EvaluationCompareModal } from '@/components/evaluations/EvaluationCompareModal';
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

type TypeFilter = 'ALL' | 'STOCK' | 'CRYPTO';
type PositionFilter = 'ALL' | 'OWNED' | 'NOT_OWNED';
type SortBy =
  | 'SCORE'
  | 'HORIZON_SHORT'
  | 'HORIZON_MEDIUM'
  | 'HORIZON_LONG'
  | 'PRICE_CHANGE'
  | 'POSITION_RESULT'
  | 'DATE'
  | 'ALPHA';
type SortDir = 'DESC' | 'ASC';
type ViewMode = 'CARDS' | 'RANKING' | 'MATRIX';

const SORT_OPTIONS: { value: SortBy; label: string; shortLabel: string }[] = [
  { value: 'SCORE', label: 'Nota Geral (Ranking)', shortLabel: 'Nota Geral' },
  { value: 'HORIZON_LONG', label: 'Nota Longo Prazo (L)', shortLabel: 'Longo Prazo' },
  { value: 'HORIZON_MEDIUM', label: 'Nota Médio Prazo (M)', shortLabel: 'Médio Prazo' },
  { value: 'HORIZON_SHORT', label: 'Nota Curto Prazo (C)', shortLabel: 'Curto Prazo' },
  { value: 'PRICE_CHANGE', label: 'Variação pós-Análise (%)', shortLabel: 'Var. pós-Análise' },
  { value: 'POSITION_RESULT', label: 'Resultado da Posição (%)', shortLabel: 'Resultado Posição' },
  { value: 'DATE', label: 'Data da Avaliação', shortLabel: 'Data' },
  { value: 'ALPHA', label: 'Ordem Alfabética (A–Z)', shortLabel: 'A–Z' },
];

const ACTION_ORDER: EvaluationAction[] = [
  'COMPRAR',
  'ACUMULAR',
  'MANTER',
  'ESPERAR',
  'SEGURAR',
  'TROCAR',
  'EVITAR',
];

function getMetricValueForSort(item: AssetEvaluation, sortBy: SortBy): number {
  switch (sortBy) {
    case 'SCORE':
      return item.overall_score;
    case 'HORIZON_SHORT':
      return item.horizons?.curto?.nota ?? -1;
    case 'HORIZON_MEDIUM':
      return item.horizons?.medio?.nota ?? -1;
    case 'HORIZON_LONG':
      return item.horizons?.longo?.nota ?? -1;
    case 'PRICE_CHANGE':
      return item.price_change_pct ?? Number.NEGATIVE_INFINITY;
    case 'POSITION_RESULT':
      return item.position?.result_pct ?? Number.NEGATIVE_INFINITY;
    default:
      return item.overall_score;
  }
}

export function Avaliacoes() {
  const navigate = useNavigate();
  const [evaluations, setEvaluations] = useState<AssetEvaluation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filtros e ordenação
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [positionFilter, setPositionFilter] = useState<PositionFilter>('ALL');
  const [selectedActions, setSelectedActions] = useState<EvaluationAction[]>([]);
  const [minScore, setMinScore] = useState<number>(0);
  const [currencyFilter, setCurrencyFilter] = useState<'ALL' | EvaluationCurrency>('ALL');
  const [onlyDiscounted, setOnlyDiscounted] = useState(false);
  const [onlyNeedsReview, setOnlyNeedsReview] = useState(false);
  const [onlyLongBullish, setOnlyLongBullish] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const [sortBy, setSortBy] = useState<SortBy>('SCORE');
  const [sortDir, setSortDir] = useState<SortDir>('DESC');
  const [viewMode, setViewMode] = useState<ViewMode>('CARDS');
  const [showPodium, setShowPodium] = useState(true);

  // Comparador
  const [compareTickers, setCompareTickers] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const loadEvaluations = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getEvaluations();
      setEvaluations(res.evaluations ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao carregar avaliações de ativos.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadEvaluations();
  }, []);

  // Estatísticas globais para KPIs clicáveis e contadores de chips
  const stats = useMemo(() => {
    const total = evaluations.length;
    const stocks = evaluations.filter((e) => e.asset_type === 'STOCK').length;
    const cryptos = evaluations.filter((e) => e.asset_type === 'CRYPTO').length;
    const avgScore =
      total > 0
        ? evaluations.reduce((acc, e) => acc + e.overall_score, 0) / total
        : 0;
    const opportunities = evaluations.filter(
      (e) => e.action === 'COMPRAR' || e.action === 'ACUMULAR',
    ).length;
    const discounted = evaluations.filter(
      (e) => e.price_change_pct != null && e.price_change_pct < 0,
    ).length;
    const ownedItems = evaluations.filter((e) => Boolean(e.position));
    const ownedWithResult = ownedItems.filter((e) => e.position?.result_pct != null);
    const avgPositionResult =
      ownedWithResult.length > 0
        ? ownedWithResult.reduce((acc, e) => acc + (e.position?.result_pct ?? 0), 0) /
          ownedWithResult.length
        : null;
    const needsReview = evaluations.filter((e) => e.needs_review).length;

    const actionCounts = new Map<EvaluationAction, number>();
    const currencies = new Set<EvaluationCurrency>();
    for (const item of evaluations) {
      actionCounts.set(item.action, (actionCounts.get(item.action) ?? 0) + 1);
      if (item.price_currency) currencies.add(item.price_currency);
    }

    return {
      total,
      stocks,
      cryptos,
      avgScore,
      opportunities,
      discounted,
      ownedCount: ownedItems.length,
      avgPositionResult,
      needsReview,
      actionCounts,
      currencies: Array.from(currencies),
    };
  }, [evaluations]);

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (selectedActions.length > 0) count += 1;
    if (minScore > 0) count += 1;
    if (currencyFilter !== 'ALL') count += 1;
    if (onlyDiscounted) count += 1;
    if (onlyNeedsReview) count += 1;
    if (onlyLongBullish) count += 1;
    return count;
  }, [
    selectedActions,
    minScore,
    currencyFilter,
    onlyDiscounted,
    onlyNeedsReview,
    onlyLongBullish,
  ]);

  const hasAnyFilter =
    search.trim().length > 0 ||
    typeFilter !== 'ALL' ||
    positionFilter !== 'ALL' ||
    activeAdvancedCount > 0;

  const clearAllFilters = () => {
    setSearch('');
    setTypeFilter('ALL');
    setPositionFilter('ALL');
    setSelectedActions([]);
    setMinScore(0);
    setCurrencyFilter('ALL');
    setOnlyDiscounted(false);
    setOnlyNeedsReview(false);
    setOnlyLongBullish(false);
  };

  const toggleActionFilter = (action: EvaluationAction) => {
    setSelectedActions((prev) =>
      prev.includes(action) ? prev.filter((a) => a !== action) : [...prev, action],
    );
  };

  const toggleCompare = (ticker: string) => {
    setCompareTickers((prev) => {
      if (prev.includes(ticker)) return prev.filter((t) => t !== ticker);
      if (prev.length >= 3) return prev;
      return [...prev, ticker];
    });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = evaluations.filter((item) => {
      if (typeFilter !== 'ALL' && item.asset_type !== typeFilter) return false;
      if (positionFilter === 'OWNED' && !item.position) return false;
      if (positionFilter === 'NOT_OWNED' && item.position) return false;
      if (selectedActions.length > 0 && !selectedActions.includes(item.action)) {
        return false;
      }
      if (minScore > 0 && item.overall_score < minScore) return false;
      if (currencyFilter !== 'ALL' && item.price_currency !== currencyFilter) {
        return false;
      }
      if (onlyDiscounted && !(item.price_change_pct != null && item.price_change_pct < 0)) {
        return false;
      }
      if (onlyNeedsReview && !item.needs_review) return false;
      if (onlyLongBullish && item.horizons?.longo?.tendencia !== 'ALTA') {
        return false;
      }
      if (q) {
        const hay = `${item.ticker} ${item.name} ${item.action} ${item.verdict ?? ''} ${item.summary ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const mult = sortDir === 'DESC' ? 1 : -1;

    return [...list].sort((a, b) => {
      if (sortBy === 'DATE') {
        return b.evaluation_date.localeCompare(a.evaluation_date) * mult;
      }
      if (sortBy === 'ALPHA') {
        return a.ticker.localeCompare(b.ticker) * (sortDir === 'ASC' ? 1 : -1);
      }
      const valA = getMetricValueForSort(a, sortBy);
      const valB = getMetricValueForSort(b, sortBy);
      if (valA === valB) return b.overall_score - a.overall_score;
      return (valB - valA) * mult;
    });
  }, [
    evaluations,
    search,
    typeFilter,
    positionFilter,
    selectedActions,
    minScore,
    currencyFilter,
    onlyDiscounted,
    onlyNeedsReview,
    onlyLongBullish,
    sortBy,
    sortDir,
  ]);

  const compareItems = useMemo(
    () =>
      compareTickers
        .map((ticker) => evaluations.find((e) => e.ticker === ticker))
        .filter((e): e is AssetEvaluation => Boolean(e)),
    [compareTickers, evaluations],
  );

  const isOpportunitiesActive =
    selectedActions.length === 2 &&
    selectedActions.includes('COMPRAR') &&
    selectedActions.includes('ACUMULAR');

  const currentSortLabel =
    SORT_OPTIONS.find((o) => o.value === sortBy)?.shortLabel ?? 'Nota Geral';

  const topThree = filtered.slice(0, 3);

  const openDetail = (ticker: string) => {
    navigate(`/avaliacoes/${encodeURIComponent(ticker)}`);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 md:p-6 pb-24">
      {/* Cabeçalho + Switcher de Visualização */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-gold/15 text-accent-gold ring-1 ring-accent-gold/25">
            <ClipboardCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold text-text-primary">Avaliações</h1>
              {!loading && (
                <span className="rounded-full border border-border bg-bg-elevated px-2.5 py-0.5 font-mono text-xs font-semibold text-text-secondary">
                  {filtered.length === evaluations.length
                    ? `${evaluations.length} ativos`
                    : `${filtered.length} de ${evaluations.length}`}
                </span>
              )}
            </div>
            <p className="text-sm text-text-secondary">
              Ranking, análises fundamentalistas, matriz de oportunidade e comparador
            </p>
          </div>
        </div>

        {/* Seletor de Modo de Visualização */}
        <div className="flex items-center gap-1 self-start rounded-xl border border-border bg-bg-card p-1 sm:self-auto">
          {(
            [
              { value: 'CARDS', label: 'Cards', icon: LayoutGrid },
              { value: 'RANKING', label: 'Ranking', icon: ListOrdered },
              { value: 'MATRIX', label: 'Matriz', icon: Compass },
            ] as const
          ).map((mode) => {
            const Icon = mode.icon;
            const active = viewMode === mode.value;
            return (
              <button
                key={mode.value}
                type="button"
                onClick={() => setViewMode(mode.value)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                  active
                    ? 'bg-accent-gold text-bg-primary shadow-sm'
                    : 'text-text-secondary hover:text-text-primary',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {mode.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPIs Clicáveis (Quick-Radar) */}
      {!loading && !error && evaluations.length > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {/* Nota Média */}
          <button
            type="button"
            onClick={clearAllFilters}
            className="group rounded-xl border border-border bg-bg-card p-3.5 text-left transition-all hover:border-accent-gold/40 cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              <span>Nota Média</span>
              <Award className="h-4 w-4 text-accent-gold" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span
                className={cn(
                  'font-mono text-2xl font-bold',
                  getScoreColorClass(stats.avgScore),
                )}
              >
                {formatScore(stats.avgScore)}
              </span>
              <span className="text-[11px] text-text-muted">
                {stats.stocks} ações · {stats.cryptos} cripto
              </span>
            </div>
            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-bg-elevated">
              <div
                className={cn('h-full rounded-full', getScoreBarClass(stats.avgScore))}
                style={{ width: `${Math.min(100, stats.avgScore * 10)}%` }}
              />
            </div>
          </button>

          {/* Oportunidades (Comprar + Acumular) */}
          <button
            type="button"
            onClick={() =>
              setSelectedActions(isOpportunitiesActive ? [] : ['COMPRAR', 'ACUMULAR'])
            }
            className={cn(
              'rounded-xl border p-3.5 text-left transition-all cursor-pointer',
              isOpportunitiesActive
                ? 'border-accent-green bg-accent-green/10'
                : 'border-border bg-bg-card hover:border-accent-green/40',
            )}
          >
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              <span>Comprar / Acumular</span>
              <Sparkles className="h-4 w-4 text-accent-green" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-accent-green">
                {stats.opportunities}
              </span>
              <span className="text-[11px] text-text-muted">
                {stats.total > 0
                  ? `${Math.round((stats.opportunities / stats.total) * 100)}% da base`
                  : ''}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-text-secondary">
              {isOpportunitiesActive ? 'Filtro ativo · clique para limpar' : 'Clique para filtrar'}
            </p>
          </button>

          {/* Descontados pós-análise */}
          <button
            type="button"
            onClick={() => setOnlyDiscounted((v) => !v)}
            className={cn(
              'rounded-xl border p-3.5 text-left transition-all cursor-pointer',
              onlyDiscounted
                ? 'border-blue-400 bg-blue-500/10'
                : 'border-border bg-bg-card hover:border-blue-400/40',
            )}
          >
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              <span>Mais Baratos</span>
              <TrendingDown className="h-4 w-4 text-blue-400" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-blue-400">
                {stats.discounted}
              </span>
              <span className="text-[11px] text-text-muted">abaixo da análise</span>
            </div>
            <p className="mt-1 text-[11px] text-text-secondary">
              {onlyDiscounted ? 'Filtro ativo · clique para limpar' : 'Radar de ponto de entrada'}
            </p>
          </button>

          {/* Em Carteira */}
          <button
            type="button"
            onClick={() =>
              setPositionFilter((prev) => (prev === 'OWNED' ? 'ALL' : 'OWNED'))
            }
            className={cn(
              'rounded-xl border p-3.5 text-left transition-all cursor-pointer',
              positionFilter === 'OWNED'
                ? 'border-accent-gold bg-accent-gold/10'
                : 'border-border bg-bg-card hover:border-accent-gold/40',
            )}
          >
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              <span>Na Carteira</span>
              <Coins className="h-4 w-4 text-accent-gold" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-text-primary">
                {stats.ownedCount}
              </span>
              {stats.avgPositionResult != null && (
                <span
                  className={cn(
                    'font-mono text-xs font-semibold',
                    getAmountColor(stats.avgPositionResult),
                  )}
                >
                  média {formatPercent(stats.avgPositionResult)}
                </span>
              )}
            </div>
            <p className="mt-1 text-[11px] text-text-secondary">
              {positionFilter === 'OWNED' ? 'Mostrando apenas seus ativos' : 'Filtrar ativos que tenho'}
            </p>
          </button>

          {/* Precisam Revisão */}
          <button
            type="button"
            onClick={() => setOnlyNeedsReview((v) => !v)}
            className={cn(
              'col-span-2 rounded-xl border p-3.5 text-left transition-all cursor-pointer lg:col-span-1',
              onlyNeedsReview
                ? 'border-amber-400 bg-amber-500/10'
                : 'border-border bg-bg-card hover:border-amber-400/40',
            )}
          >
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              <span>Para Revisar</span>
              <AlertCircle className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-amber-400">
                {stats.needsReview}
              </span>
              <span className="text-[11px] text-text-muted">desatualizados</span>
            </div>
            <p className="mt-1 text-[11px] text-text-secondary">
              {onlyNeedsReview ? 'Filtro ativo · clique para limpar' : 'Prioridade de reavaliação'}
            </p>
          </button>
        </div>
      )}

      {/* Barra de Busca, Filtros e Ordenação */}
      <div className="rounded-xl border border-border bg-bg-card p-3.5 space-y-3">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          {/* Busca */}
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por ticker, empresa, veredito ou tese..."
              className="w-full rounded-lg border border-border bg-bg-primary py-2 pl-9 pr-8 text-sm text-text-primary placeholder:text-text-muted focus:border-accent-gold/60 focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Filtro Tipo */}
            <div className="flex rounded-lg border border-border bg-bg-primary p-0.5">
              {(
                [
                  { value: 'ALL', label: 'Todos' },
                  { value: 'STOCK', label: 'Ações' },
                  { value: 'CRYPTO', label: 'Cripto' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setTypeFilter(opt.value)}
                  className={cn(
                    'rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                    typeFilter === opt.value
                      ? 'bg-accent-gold text-bg-primary'
                      : 'text-text-secondary hover:text-text-primary',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Filtro Posição */}
            <div className="flex rounded-lg border border-border bg-bg-primary p-0.5">
              {(
                [
                  { value: 'ALL', label: 'Todos' },
                  { value: 'OWNED', label: 'Tenho' },
                  { value: 'NOT_OWNED', label: 'Não tenho' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPositionFilter(opt.value)}
                  className={cn(
                    'rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                    positionFilter === opt.value
                      ? 'bg-accent-gold text-bg-primary'
                      : 'text-text-secondary hover:text-text-primary',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Ordenação + Direção */}
            <div className="flex items-center rounded-lg border border-border bg-bg-primary">
              <select
                value={sortBy}
                onChange={(e) => {
                  const next = e.target.value as SortBy;
                  setSortBy(next);
                  setSortDir(next === 'ALPHA' ? 'ASC' : 'DESC');
                }}
                aria-label="Ordenar por"
                className="bg-transparent py-1.5 pl-2.5 pr-1 text-xs font-semibold text-text-primary focus:outline-none cursor-pointer"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-bg-card text-text-primary">
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setSortDir((d) => (d === 'DESC' ? 'ASC' : 'DESC'))}
                title={sortDir === 'DESC' ? 'Ordem decrescente (clique para inverter)' : 'Ordem crescente (clique para inverter)'}
                className="border-l border-border px-2 py-1.5 text-accent-gold hover:bg-bg-elevated cursor-pointer rounded-r-lg"
              >
                {sortDir === 'DESC' ? (
                  <ArrowDown className="h-3.5 w-3.5" />
                ) : (
                  <ArrowUp className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {/* Botão Filtros Avançados */}
            <button
              type="button"
              onClick={() => setShowAdvancedFilters((v) => !v)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                showAdvancedFilters || activeAdvancedCount > 0
                  ? 'border-accent-gold/60 bg-accent-gold/10 text-accent-gold'
                  : 'border-border bg-bg-primary text-text-secondary hover:text-text-primary',
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filtros
              {activeAdvancedCount > 0 && (
                <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-gold px-1 font-mono text-[10px] font-bold text-bg-primary">
                  {activeAdvancedCount}
                </span>
              )}
            </button>

            {hasAnyFilter && (
              <button
                type="button"
                onClick={clearAllFilters}
                title="Limpar todos os filtros"
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-bg-primary px-2.5 py-1.5 text-xs font-medium text-text-muted transition-colors hover:border-accent-red/50 hover:text-accent-red cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Limpar
              </button>
            )}
          </div>
        </div>

        {/* Painel de Filtros Avançados */}
        {showAdvancedFilters && (
          <div className="space-y-3 border-t border-border/70 pt-3">
            {/* Filtro por Ação (multi-seleção) */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-text-muted mr-1">
                <Tag className="h-3 w-3" />
                Ação:
              </span>
              {ACTION_ORDER.filter((act) => (stats.actionCounts.get(act) ?? 0) > 0).map(
                (action) => {
                  const active = selectedActions.includes(action);
                  const color = getActionColor(action);
                  const count = stats.actionCounts.get(action) ?? 0;
                  return (
                    <button
                      key={action}
                      type="button"
                      onClick={() => toggleActionFilter(action)}
                      style={
                        active
                          ? {
                              backgroundColor: `${color}22`,
                              borderColor: color,
                              color,
                            }
                          : undefined
                      }
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer',
                        !active &&
                          'border-border bg-bg-primary text-text-secondary hover:border-text-muted hover:text-text-primary',
                      )}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      {action}
                      <span className="font-mono text-[10px] opacity-75">({count})</span>
                    </button>
                  );
                },
              )}
            </div>

            {/* Nota Mínima + Moeda + Toggles rápidos */}
            <div className="flex flex-wrap items-center gap-4">
              {/* Nota Mínima */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Nota mín.:
                </span>
                {[0, 6, 7, 7.5, 8].map((score) => (
                  <button
                    key={score}
                    type="button"
                    onClick={() => setMinScore(score)}
                    className={cn(
                      'rounded-md border px-2 py-1 font-mono text-xs font-semibold transition-colors cursor-pointer',
                      minScore === score
                        ? 'border-accent-gold bg-accent-gold/15 text-accent-gold'
                        : 'border-border bg-bg-primary text-text-secondary hover:text-text-primary',
                    )}
                  >
                    {score === 0 ? 'Todas' : `≥ ${formatScore(score)}`}
                  </button>
                ))}
              </div>

              {/* Moeda */}
              {stats.currencies.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                    Moeda:
                  </span>
                  {(['ALL', ...stats.currencies] as const).map((curr) => (
                    <button
                      key={curr}
                      type="button"
                      onClick={() => setCurrencyFilter(curr)}
                      className={cn(
                        'rounded-md border px-2 py-1 font-mono text-xs font-semibold transition-colors cursor-pointer',
                        currencyFilter === curr
                          ? 'border-accent-gold bg-accent-gold/15 text-accent-gold'
                          : 'border-border bg-bg-primary text-text-secondary hover:text-text-primary',
                      )}
                    >
                      {curr === 'ALL' ? 'Todas' : curr}
                    </button>
                  ))}
                </div>
              )}

              {/* Sinais Especiais */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setOnlyDiscounted((v) => !v)}
                  className={cn(
                    'rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer',
                    onlyDiscounted
                      ? 'border-blue-400 bg-blue-500/15 text-blue-300'
                      : 'border-border bg-bg-primary text-text-secondary hover:text-text-primary',
                  )}
                >
                  Desconto pós-análise
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyLongBullish((v) => !v)}
                  className={cn(
                    'rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer',
                    onlyLongBullish
                      ? 'border-accent-green bg-accent-green/15 text-accent-green'
                      : 'border-border bg-bg-primary text-text-secondary hover:text-text-primary',
                  )}
                >
                  ↑ Alta no Longo Prazo
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyNeedsReview((v) => !v)}
                  className={cn(
                    'rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer',
                    onlyNeedsReview
                      ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                      : 'border-border bg-bg-primary text-text-secondary hover:text-text-primary',
                  )}
                >
                  Precisa revisar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Pódio Top 3 Dinâmico */}
      {!loading &&
        !error &&
        viewMode !== 'MATRIX' &&
        topThree.length >= 3 &&
        sortBy !== 'ALPHA' && (
          <div className="rounded-xl border border-accent-gold/25 bg-gradient-to-br from-accent-gold/[0.06] via-bg-card to-bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-accent-gold" />
                <h2 className="text-sm font-bold text-text-primary">
                  Pódio Top 3 ·{' '}
                  <span className="text-accent-gold">{currentSortLabel}</span>
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowPodium((v) => !v)}
                className="text-xs font-medium text-text-muted hover:text-text-primary cursor-pointer"
              >
                {showPodium ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>

            {showPodium && (
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
                {topThree.map((item, idx) => {
                  const podiumStyles = [
                    {
                      ring: 'border-amber-400/50 bg-amber-400/[0.06]',
                      badge: 'bg-amber-400/20 text-amber-300',
                      label: '1º Lugar',
                      Icon: Crown,
                    },
                    {
                      ring: 'border-slate-300/35 bg-slate-300/[0.04]',
                      badge: 'bg-slate-300/15 text-slate-200',
                      label: '2º Lugar',
                      Icon: Medal,
                    },
                    {
                      ring: 'border-orange-400/35 bg-orange-400/[0.04]',
                      badge: 'bg-orange-500/15 text-orange-300',
                      label: '3º Lugar',
                      Icon: Medal,
                    },
                  ][idx];
                  const Icon = podiumStyles.Icon;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openDetail(item.ticker)}
                      className={cn(
                        'group flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all hover:scale-[1.01] hover:border-accent-gold/70 cursor-pointer',
                        podiumStyles.ring,
                      )}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold',
                              podiumStyles.badge,
                            )}
                          >
                            <Icon className="h-3 w-3" />
                            {podiumStyles.label}
                          </span>
                          <Badge color={getActionColor(item.action)} className="text-[10px]">
                            {item.action}
                          </Badge>
                        </div>
                        <div className="mt-2 flex items-baseline gap-2">
                          <span className="font-mono text-lg font-bold text-text-primary group-hover:text-accent-gold transition-colors">
                            {item.ticker}
                          </span>
                          <span className="truncate text-xs text-text-secondary">
                            {item.name}
                          </span>
                        </div>
                        {item.price_change_pct != null && (
                          <div className="mt-1 font-mono text-[11px] text-text-muted">
                            Pós-análise:{' '}
                            <span
                              className={cn(
                                'font-semibold',
                                getAmountColor(item.price_change_pct),
                              )}
                            >
                              {formatPercent(item.price_change_pct)}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col items-end shrink-0">
                        <span className="text-[10px] uppercase tracking-wider text-text-muted">
                          Nota
                        </span>
                        <span
                          className={cn(
                            'font-mono text-2xl font-bold leading-none',
                            getScoreColorClass(item.overall_score),
                          )}
                        >
                          {formatScore(item.overall_score)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

      {/* Conteúdo Principal */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx} className="p-5 space-y-4">
              <div className="flex justify-between">
                <Skeleton className="h-7 w-24" />
                <Skeleton className="h-8 w-14" />
              </div>
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-5 w-3/4" />
            </Card>
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadEvaluations()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Nenhuma avaliação encontrada"
          description={
            evaluations.length === 0
              ? 'Ainda não há avaliações registradas na base.'
              : 'Nenhum ativo corresponde aos filtros selecionados.'
          }
          action={
            hasAnyFilter ? (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent-gold px-4 py-2 text-xs font-bold text-bg-primary hover:opacity-90 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Limpar filtros
              </button>
            ) : undefined
          }
        />
      ) : viewMode === 'RANKING' ? (
        <EvaluationRankingTable
          items={filtered}
          compareTickers={compareTickers}
          onToggleCompare={toggleCompare}
          onSelect={openDetail}
        />
      ) : viewMode === 'MATRIX' ? (
        <EvaluationMatrixView items={filtered} onSelect={openDetail} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item, idx) => {
            const rank = idx + 1;
            const scoreColor = getScoreColorClass(item.overall_score);
            const actionColor = getActionColor(item.action);
            const isStock = item.asset_type === 'STOCK';
            const isCompared = compareTickers.includes(item.ticker);
            const scorePct = Math.max(0, Math.min(100, item.overall_score * 10));

            return (
              <Card
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => openDetail(item.ticker)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openDetail(item.ticker);
                  }
                }}
                className={cn(
                  'group relative cursor-pointer transition-all duration-200 hover:border-accent-gold/50 hover:bg-bg-elevated/40',
                  isCompared && 'border-accent-gold/70 ring-1 ring-accent-gold/30',
                )}
              >
                <CardContent className="p-5 space-y-4">
                  {/* Linha superior: Rank + Ticker + Nome + Nota */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            'inline-flex items-center justify-center rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold',
                            rank === 1
                              ? 'bg-amber-400/20 text-amber-300'
                              : rank === 2
                                ? 'bg-slate-300/15 text-slate-200'
                                : rank === 3
                                  ? 'bg-orange-500/15 text-orange-300'
                                  : 'bg-bg-elevated text-text-muted',
                          )}
                        >
                          #{rank}
                        </span>
                        <span className="font-mono text-xl font-bold tracking-tight text-text-primary group-hover:text-accent-gold transition-colors">
                          {item.ticker}
                        </span>
                        <Badge color={isStock ? '#60A5FA' : '#F59E0B'}>
                          {isStock ? 'Ação' : 'Cripto'}
                        </Badge>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-text-secondary">
                        {item.name}
                      </p>
                    </div>

                    <div className="flex flex-col items-end shrink-0">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                        Nota
                      </span>
                      <span
                        className={cn(
                          'font-mono text-2xl font-bold leading-none',
                          scoreColor,
                        )}
                      >
                        {formatScore(item.overall_score)}
                      </span>
                      <div className="mt-1.5 h-1 w-12 overflow-hidden rounded-full bg-bg-elevated">
                        <div
                          className={cn('h-full rounded-full', getScoreBarClass(item.overall_score))}
                          style={{ width: `${scorePct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Action + Verdict + Botão Comparar */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge color={actionColor} className="font-semibold">
                          {item.action}
                        </Badge>
                        {item.needs_review && (
                          <Badge color="#F59E0B">
                            <AlertCircle className="h-3 w-3" />
                            Revisar
                          </Badge>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCompare(item.ticker);
                        }}
                        disabled={!isCompared && compareTickers.length >= 3}
                        title={
                          isCompared
                            ? 'Remover da comparação'
                            : compareTickers.length >= 3
                              ? 'Máximo de 3 ativos para comparar'
                              : 'Comparar ativo'
                        }
                        className={cn(
                          'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                          isCompared
                            ? 'border-accent-gold bg-accent-gold/15 text-accent-gold'
                            : 'border-border bg-bg-primary/60 text-text-muted hover:border-accent-gold/40 hover:text-text-primary',
                        )}
                      >
                        {isCompared ? (
                          <>
                            <Check className="h-3 w-3" />
                            Selecionado
                          </>
                        ) : (
                          <>
                            <Scale className="h-3 w-3" />
                            Comparar
                          </>
                        )}
                      </button>
                    </div>

                    {item.verdict && (
                      <p className="line-clamp-2 text-sm text-text-secondary">
                        {item.verdict}
                      </p>
                    )}
                  </div>

                  {/* Preços: Avaliação -> Atual (variação %) */}
                  <div className="rounded-lg border border-border/70 bg-bg-primary/50 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-text-muted">Preço</span>
                      <div className="flex flex-wrap items-center justify-end gap-1.5 font-mono">
                        <span className="text-text-secondary">
                          {formatAssetPrice(
                            item.price_at_evaluation,
                            item.price_currency,
                          )}
                        </span>
                        <ArrowRight className="h-3 w-3 text-text-muted" />
                        <span className="font-semibold text-text-primary">
                          {formatAssetPrice(
                            item.current_price,
                            item.price_currency,
                          )}
                        </span>
                        {item.price_change_pct != null && (
                          <span
                            className={cn(
                              'font-semibold',
                              getAmountColor(item.price_change_pct),
                            )}
                          >
                            ({formatPercent(item.price_change_pct)})
                          </span>
                        )}
                      </div>
                    </div>

                    {item.position && (
                      <div className="flex items-center justify-between gap-2 border-t border-border/50 pt-1.5 text-xs">
                        <span className="flex items-center gap-1 text-text-muted">
                          <Coins className="h-3 w-3 text-accent-gold" />
                          Minha posição
                        </span>
                        <div className="flex items-center gap-2 font-mono">
                          <span className="text-text-secondary">
                            PM{' '}
                            {formatAssetPrice(
                              item.position.average_price,
                              item.price_currency,
                            )}
                          </span>
                          {item.position.result_pct != null && (
                            <span
                              className={cn(
                                'font-semibold',
                                getAmountColor(item.position.result_pct),
                              )}
                            >
                              {formatPercent(item.position.result_pct)}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Rodapé do Card: Data + Chips C · M · L com tendência */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="flex items-center gap-1.5 text-xs text-text-muted">
                      <Calendar className="h-3.5 w-3.5" />
                      <span>{formatEvalDate(item.evaluation_date)}</span>
                      {item.days_since != null && (
                        <span>
                          · há {item.days_since}{' '}
                          {item.days_since === 1 ? 'dia' : 'dias'}
                        </span>
                      )}
                    </span>

                    <div className="flex items-center gap-1">
                      {(
                        [
                          { label: 'C', data: item.horizons?.curto },
                          { label: 'M', data: item.horizons?.medio },
                          { label: 'L', data: item.horizons?.longo },
                        ] as const
                      ).map((chip) => {
                        const trend = chip.data?.tendencia
                          ? getTrendConfig(chip.data.tendencia)
                          : null;
                        return (
                          <span
                            key={chip.label}
                            title={
                              chip.data
                                ? `Horizonte ${chip.label}: ${formatScore(chip.data.nota)} (${chip.data.tendencia})`
                                : `Horizonte ${chip.label}`
                            }
                            className="inline-flex items-center gap-0.5 rounded bg-bg-elevated px-1.5 py-0.5 font-mono text-[11px] text-text-secondary"
                          >
                            <span className="text-text-muted">{chip.label}</span>
                            <span
                              className={cn(
                                'font-semibold',
                                chip.data?.nota != null
                                  ? getScoreColorClass(chip.data.nota)
                                  : 'text-text-muted',
                              )}
                            >
                              {chip.data?.nota != null
                                ? formatScore(chip.data.nota)
                                : '—'}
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
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Nota discreta */}
      {!loading && !error && filtered.length > 0 && (
        <p className="flex items-center justify-center gap-1.5 pt-2 text-xs text-text-muted">
          <TrendingUp className="h-3.5 w-3.5" />
          Opinião informativa, não é recomendação financeira personalizada.
        </p>
      )}

      {/* Barra Flutuante de Comparação */}
      {compareItems.length > 0 && (
        <div className="fixed bottom-20 left-1/2 z-40 w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 rounded-2xl border border-accent-gold/50 bg-bg-card/95 p-3 shadow-2xl backdrop-blur-md md:bottom-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-accent-gold">
                <Scale className="h-4 w-4" />
                Comparar ({compareItems.length}/3):
              </span>
              {compareItems.map((item) => (
                <span
                  key={item.ticker}
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-bg-elevated px-2 py-1 font-mono text-xs font-bold text-text-primary"
                >
                  {item.ticker}
                  <button
                    type="button"
                    onClick={() => toggleCompare(item.ticker)}
                    className="text-text-muted hover:text-accent-red cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCompareTickers([])}
                className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-text-muted hover:text-text-primary cursor-pointer"
              >
                Limpar
              </button>
              <button
                type="button"
                disabled={compareItems.length < 2}
                onClick={() => setCompareOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent-gold px-3.5 py-1.5 text-xs font-bold text-bg-primary transition-opacity hover:opacity-90 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <Scale className="h-3.5 w-3.5" />
                Comparar Agora
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Comparador Lado a Lado */}
      {compareOpen && compareItems.length >= 2 && (
        <EvaluationCompareModal
          items={compareItems}
          onClose={() => setCompareOpen(false)}
          onRemove={(ticker) => toggleCompare(ticker)}
          onOpenDetail={(ticker) => {
            setCompareOpen(false);
            openDetail(ticker);
          }}
        />
      )}
    </div>
  );
}
