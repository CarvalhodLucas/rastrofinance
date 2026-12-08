import { Router } from 'express';
import {
  getCurrentEvaluations,
  getEvaluationByTicker,
} from '../services/evaluationsService.js';

export const evaluationsRouter = Router();

/**
 * GET /api/evaluations — Lista todas as avaliações atuais (is_current = true) ordenadas por overall_score desc.
 */
evaluationsRouter.get('/', async (_req, res) => {
  try {
    const evaluations = await getCurrentEvaluations();
    res.json({ evaluations });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao buscar avaliações.';
    console.error('[Evaluations] Erro em GET /api/evaluations:', message);
    res.status(500).json({ error: message });
  }
});

/**
 * GET /api/evaluations/:ticker — Retorna a avaliação atual enriquecida e o histórico completo do ativo.
 */
evaluationsRouter.get('/:ticker', async (req, res) => {
  try {
    const ticker = String(req.params.ticker || '').trim();
    if (!ticker) {
      res.status(400).json({ error: 'Ticker é obrigatório.' });
      return;
    }

    const result = await getEvaluationByTicker(ticker);
    if (!result.current && result.history.length === 0) {
      res.status(404).json({ error: `Nenhuma avaliação encontrada para ${ticker.toUpperCase()}.` });
      return;
    }

    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao buscar avaliação do ativo.';
    console.error('[Evaluations] Erro em GET /api/evaluations/:ticker:', message);
    res.status(500).json({ error: message });
  }
});
