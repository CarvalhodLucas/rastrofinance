import { supabase } from './supabaseService.js';
import { processQuoteTicker } from './quoteService.js';

export type EvaluationAssetType = 'STOCK' | 'CRYPTO';
export type EvaluationDetailLevel = 'COMPLETA' | 'RESUMIDA';
export type EvaluationAction =
  | 'COMPRAR'
  | 'ACUMULAR'
  | 'MANTER'
  | 'ESPERAR'
  | 'SEGURAR'
  | 'EVITAR'
  | 'TROCAR';
export type EvaluationCurrency = 'BRL' | 'USD' | 'EUR';
export type HorizonTrend = 'ALTA' | 'LATERAL' | 'BAIXA';
export type TriggerType = 'COMPRA' | 'ALERTA' | 'REAVALIAR';

export interface EvaluationCriterion {
  nome: string;
  nota: number;
  comentario: string;
}

export interface EvaluationHorizon {
  periodo: string;
  nota: number;
  tendencia: HorizonTrend;
  tese: string;
  gatilhos: string[];
  riscos: string[];
}

export interface EvaluationHorizons {
  curto?: EvaluationHorizon;
  medio?: EvaluationHorizon;
  longo?: EvaluationHorizon;
}

export interface EvaluationFaqItem {
  pergunta: string;
  resposta: string;
}

export interface EvaluationKeyDataItem {
  label: string;
  valor: string;
}

export interface EvaluationTrigger {
  tipo: TriggerType;
  descricao: string;
}

export interface EvaluationScenario {
  nome: string;
  probabilidade: string;
  faixa: string;
  premissas: string;
}

export interface EvaluationSource {
  titulo: string;
  url: string;
}

export interface AssetEvaluationRow {
  id: string;
  ticker: string;
  name: string;
  asset_type: EvaluationAssetType;
  market: string | null;
  evaluation_date: string;
  is_current: boolean;
  detail_level: EvaluationDetailLevel;
  overall_score: number;
  action: EvaluationAction;
  verdict: string | null;
  summary: string | null;
  price_at_evaluation: number | null;
  price_currency: EvaluationCurrency;
  criteria: EvaluationCriterion[];
  horizons: EvaluationHorizons;
  faq: EvaluationFaqItem[];
  key_data: EvaluationKeyDataItem[];
  strengths: string[];
  weaknesses: string[];
  risks: string[];
  entry_plan: string | null;
  position_size: string | null;
  triggers: EvaluationTrigger[];
  scenarios: EvaluationScenario[];
  sources: EvaluationSource[];
  report_md: string | null;
  created_at: string;
  updated_at: string;
}

export interface EvaluationPosition {
  quantity: number;
  average_price: number;
  current_price: number | null;
  result_pct: number | null;
}

export interface EnrichedAssetEvaluation extends AssetEvaluationRow {
  position: EvaluationPosition | null;
  current_price: number | null;
  price_change_pct: number | null;
  days_since: number;
  needs_review: boolean;
}

interface InvestmentPositionRow {
  code_ticker: string | null;
  quantity: number | null;
  average_price: number | null;
  current_price: number | null;
}

function computeDaysSince(evaluationDate: string): number {
  const parsed = new Date(`${evaluationDate.slice(0, 10)}T00:00:00Z`).getTime();
  if (Number.isNaN(parsed)) return 0;
  return Math.max(0, Math.floor((Date.now() - parsed) / 86_400_000));
}

function aggregatePosition(rows: InvestmentPositionRow[]): EvaluationPosition | null {
  const validRows = rows.filter((r) => Number(r.quantity) > 0);
  if (validRows.length === 0) return null;

  let totalQty = 0;
  let weightedAvgCost = 0;
  let weightedCurrentPrice = 0;
  let qtyWithCurrentPrice = 0;

  for (const row of validRows) {
    const qty = Number(row.quantity) || 0;
    const avg = Number(row.average_price) || 0;
    const cur = row.current_price != null ? Number(row.current_price) : null;

    totalQty += qty;
    weightedAvgCost += qty * avg;

    if (cur != null && Number.isFinite(cur) && cur > 0) {
      weightedCurrentPrice += qty * cur;
      qtyWithCurrentPrice += qty;
    }
  }

  if (totalQty <= 0) return null;

  const averagePrice = weightedAvgCost / totalQty;
  const currentPrice = qtyWithCurrentPrice > 0 ? weightedCurrentPrice / qtyWithCurrentPrice : null;
  const resultPct =
    averagePrice > 0 && currentPrice != null
      ? ((currentPrice / averagePrice) - 1) * 100
      : null;

  return {
    quantity: totalQty,
    average_price: averagePrice,
    current_price: currentPrice,
    result_pct: resultPct,
  };
}

async function fetchSafeQuotePrice(ticker: string): Promise<number | null> {
  try {
    const quote = await processQuoteTicker(ticker, 'compact');
    if (quote && !('error' in quote) && typeof quote.price === 'number' && quote.price > 0) {
      return quote.price;
    }
    return null;
  } catch {
    return null;
  }
}

async function enrichEvaluation(
  row: AssetEvaluationRow,
  positionsByTicker: Map<string, InvestmentPositionRow[]>,
): Promise<EnrichedAssetEvaluation> {
  const tickerKey = row.ticker.trim().toUpperCase();
  const position = aggregatePosition(positionsByTicker.get(tickerKey) ?? []);

  let currentPrice: number | null =
    position?.current_price != null && position.current_price > 0
      ? position.current_price
      : null;

  if (currentPrice == null) {
    currentPrice = await fetchSafeQuotePrice(tickerKey);
  }

  const priceAtEval =
    row.price_at_evaluation != null ? Number(row.price_at_evaluation) : null;

  const priceChangePct =
    currentPrice != null &&
    currentPrice > 0 &&
    priceAtEval != null &&
    priceAtEval > 0
      ? ((currentPrice / priceAtEval) - 1) * 100
      : null;

  const daysSince = computeDaysSince(row.evaluation_date);

  return {
    ...row,
    overall_score: Number(row.overall_score),
    price_at_evaluation: priceAtEval,
    criteria: Array.isArray(row.criteria) ? row.criteria : [],
    horizons: row.horizons && typeof row.horizons === 'object' ? row.horizons : {},
    faq: Array.isArray(row.faq) ? row.faq : [],
    key_data: Array.isArray(row.key_data) ? row.key_data : [],
    strengths: Array.isArray(row.strengths) ? row.strengths : [],
    weaknesses: Array.isArray(row.weaknesses) ? row.weaknesses : [],
    risks: Array.isArray(row.risks) ? row.risks : [],
    triggers: Array.isArray(row.triggers) ? row.triggers : [],
    scenarios: Array.isArray(row.scenarios) ? row.scenarios : [],
    sources: Array.isArray(row.sources) ? row.sources : [],
    position,
    current_price: currentPrice,
    price_change_pct: priceChangePct,
    days_since: daysSince,
    needs_review: daysSince > 30,
  };
}

async function loadPositionsMap(tickers?: string[]): Promise<Map<string, InvestmentPositionRow[]>> {
  let query = supabase
    .from('investments')
    .select('code_ticker, quantity, average_price, current_price')
    .gt('quantity', 0);

  if (tickers && tickers.length > 0) {
    query = query.in('code_ticker', tickers);
  }

  const { data, error } = await query;
  if (error) throw error;

  const map = new Map<string, InvestmentPositionRow[]>();
  for (const row of (data ?? []) as InvestmentPositionRow[]) {
    const key = row.code_ticker?.trim().toUpperCase();
    if (!key) continue;
    const list = map.get(key) ?? [];
    list.push(row);
    map.set(key, list);
  }
  return map;
}

export async function getCurrentEvaluations(): Promise<EnrichedAssetEvaluation[]> {
  const { data, error } = await supabase
    .from('asset_evaluations')
    .select('*')
    .eq('is_current', true)
    .order('overall_score', { ascending: false });

  if (error) throw error;

  const rows = (data ?? []) as AssetEvaluationRow[];
  if (rows.length === 0) return [];

  const tickers = Array.from(new Set(rows.map((r) => r.ticker.trim().toUpperCase())));
  const positionsMap = await loadPositionsMap(tickers);

  return Promise.all(rows.map((row) => enrichEvaluation(row, positionsMap)));
}

export async function getEvaluationByTicker(ticker: string): Promise<{
  current: EnrichedAssetEvaluation | null;
  history: AssetEvaluationRow[];
}> {
  const normalized = ticker.trim().toUpperCase();

  const { data, error } = await supabase
    .from('asset_evaluations')
    .select('*')
    .eq('ticker', normalized)
    .order('evaluation_date', { ascending: false });

  if (error) throw error;

  const history = ((data ?? []) as AssetEvaluationRow[]).map((row) => ({
    ...row,
    overall_score: Number(row.overall_score),
    price_at_evaluation:
      row.price_at_evaluation != null ? Number(row.price_at_evaluation) : null,
  }));

  if (history.length === 0) {
    return { current: null, history: [] };
  }

  const currentRow = history.find((r) => r.is_current) ?? history[0];
  if (!currentRow) {
    return { current: null, history: [] };
  }
  const positionsMap = await loadPositionsMap([normalized]);
  const current = await enrichEvaluation(currentRow, positionsMap);

  return { current, history };
}
