import { Router } from 'express';
import {
  bulkCreateTransactions,
  createTransaction,
  deleteBudget,
  deleteTransaction,
  getDashboardSummary,
  listBudgets,
  listTransactions,
  updateTransaction,
  upsertBudget,
  type TransactionQuery,
} from './store.ts';
import {
  isValidAnyCategory,
  isValidExpenseCategory,
  isValidId,
  isValidIsoDate,
  isValidMonthKey,
  parseCsvTransactions,
  sanitizeText,
  serializeTransactionsToCsv,
  validateBudgetInput,
  validateTransactionInput,
} from './validation.ts';

function parseTransactionQuery(query: Record<string, unknown>): {
  ok: true;
  filters: TransactionQuery;
} | {
  ok: false;
  error: string;
} {
  const filters: TransactionQuery = {};

  if (query.month !== undefined && query.month !== '') {
    if (!isValidMonthKey(query.month)) {
      return { ok: false, error: 'Invalid month parameter. Expected YYYY-MM.' };
    }
    filters.month = query.month;
  }

  if (query.startDate !== undefined && query.startDate !== '') {
    if (!isValidIsoDate(query.startDate)) {
      return { ok: false, error: 'Invalid startDate parameter. Expected YYYY-MM-DD.' };
    }
    filters.startDate = query.startDate;
  }

  if (query.endDate !== undefined && query.endDate !== '') {
    if (!isValidIsoDate(query.endDate)) {
      return { ok: false, error: 'Invalid endDate parameter. Expected YYYY-MM-DD.' };
    }
    filters.endDate = query.endDate;
  }

  if (filters.startDate && filters.endDate && filters.startDate > filters.endDate) {
    return { ok: false, error: 'startDate cannot be after endDate.' };
  }

  if (query.category !== undefined && query.category !== '' && query.category !== 'all') {
    if (!isValidAnyCategory(query.category)) {
      return { ok: false, error: 'Invalid category filter.' };
    }
    filters.category = query.category;
  }

  if (query.type !== undefined && query.type !== '' && query.type !== 'all') {
    if (query.type !== 'income' && query.type !== 'expense') {
      return { ok: false, error: 'Type filter must be "income" or "expense".' };
    }
    filters.type = query.type;
  }

  if (query.search !== undefined && query.search !== '') {
    filters.search = sanitizeText(query.search, 120);
  }

  return { ok: true, filters };
}

export function createApiRouter(): Router {
  const router = Router();

  router.get('/summary', async (req, res) => {
    const now = new Date();
    const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const month = typeof req.query.month === 'string' && req.query.month ? req.query.month : defaultMonth;

    if (!isValidMonthKey(month)) {
      res.status(400).json({ error: 'Invalid month format. Expected YYYY-MM.' });
      return;
    }

    try {
      const summary = await getDashboardSummary(month);
      res.json(summary);
    } catch (err) {
      console.error('Error fetching summary:', err);
      res.status(500).json({ error: 'Failed to compute dashboard summary.' });
    }
  });

  router.get('/transactions', async (req, res) => {
    const parsed = parseTransactionQuery(req.query as Record<string, unknown>);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    try {
      const transactions = await listTransactions(parsed.filters);
      res.json({ transactions });
    } catch (err) {
      console.error('Error listing transactions:', err);
      res.status(500).json({ error: 'Failed to retrieve transactions.' });
    }
  });

  router.get('/transactions/export', async (req, res) => {
    const parsed = parseTransactionQuery(req.query as Record<string, unknown>);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    try {
      const transactions = await listTransactions(parsed.filters);
      const csv = serializeTransactionsToCsv(transactions);
      const stamp = new Date().toISOString().slice(0, 10);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="ledgerline-transactions-${stamp}.csv"`);
      res.send(csv);
    } catch (err) {
      console.error('Error exporting CSV:', err);
      res.status(500).json({ error: 'Failed to export transactions.' });
    }
  });

  router.post('/transactions/import', async (req, res) => {
    const csvText =
      req.body && typeof req.body === 'object' && typeof (req.body as { csv?: unknown }).csv === 'string'
        ? (req.body as { csv: string }).csv
        : '';

    const parsed = parseCsvTransactions(csvText);
    if (parsed.error) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    if (parsed.valid.length === 0) {
      res.status(400).json({
        error: 'No valid transaction rows were found in the CSV file.',
      });
      return;
    }

    try {
      const created = await bulkCreateTransactions(parsed.valid);
      res.status(201).json({
        importedCount: created.length,
        skippedCount: parsed.skipped,
      });
    } catch (err) {
      console.error('Error importing transactions:', err);
      res.status(500).json({ error: 'Failed to import transactions.' });
    }
  });

  router.post('/transactions', async (req, res) => {
    const validation = validateTransactionInput(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    try {
      const transaction = await createTransaction(validation.data);
      res.status(201).json({ transaction });
    } catch (err) {
      console.error('Error creating transaction:', err);
      res.status(500).json({ error: 'Failed to save transaction.' });
    }
  });

  router.put('/transactions/:id', async (req, res) => {
    const { id } = req.params;
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Invalid transaction ID.' });
      return;
    }

    const validation = validateTransactionInput(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    try {
      const transaction = await updateTransaction(id, validation.data);
      if (!transaction) {
        res.status(404).json({ error: 'Transaction not found.' });
        return;
      }
      res.json({ transaction });
    } catch (err) {
      console.error('Error updating transaction:', err);
      res.status(500).json({ error: 'Failed to update transaction.' });
    }
  });

  router.delete('/transactions/:id', async (req, res) => {
    const { id } = req.params;
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Invalid transaction ID.' });
      return;
    }

    try {
      const deleted = await deleteTransaction(id);
      if (!deleted) {
        res.status(404).json({ error: 'Transaction not found.' });
        return;
      }
      res.status(204).send();
    } catch (err) {
      console.error('Error deleting transaction:', err);
      res.status(500).json({ error: 'Failed to delete transaction.' });
    }
  });

  router.get('/budgets', async (req, res) => {
    const now = new Date();
    const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const month = typeof req.query.month === 'string' && req.query.month ? req.query.month : defaultMonth;

    if (!isValidMonthKey(month)) {
      res.status(400).json({ error: 'Invalid month parameter. Expected YYYY-MM.' });
      return;
    }

    try {
      const budgets = await listBudgets(month);
      res.json({ month, budgets });
    } catch (err) {
      console.error('Error listing budgets:', err);
      res.status(500).json({ error: 'Failed to retrieve budgets.' });
    }
  });

  router.put('/budgets', async (req, res) => {
    const validation = validateBudgetInput(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    try {
      const budget = await upsertBudget(
        validation.data.month,
        validation.data.category,
        validation.data.limit
      );
      res.json({ budget });
    } catch (err) {
      console.error('Error saving budget:', err);
      res.status(500).json({ error: 'Failed to save budget limit.' });
    }
  });

  router.delete('/budgets/:month/:category', async (req, res) => {
    const { month, category } = req.params;
    if (!isValidMonthKey(month)) {
      res.status(400).json({ error: 'Invalid month format. Expected YYYY-MM.' });
      return;
    }
    if (!isValidExpenseCategory(category)) {
      res.status(400).json({ error: 'Invalid expense category.' });
      return;
    }

    try {
      await deleteBudget(month, category);
      res.status(204).send();
    } catch (err) {
      console.error('Error deleting budget:', err);
      res.status(500).json({ error: 'Failed to remove budget limit.' });
    }
  });

  return router;
}
