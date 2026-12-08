function readEnv(...keys: string[]): string {
  for (const key of keys) {
    const raw = process.env[key];
    if (raw && raw.trim()) {
      return raw.trim().replace(/^["']|["']$/g, '').trim();
    }
  }
  return '';
}

const payoutStatuses: Record<
  string,
  { transaction_id: string; amount: number; status: 'SUCCESS' | 'FAILED'; timestamp: string }
> =
  (globalThis as any).__WATCHPAYS_PAYOUT_STATUSES__ ||
  ((globalThis as any).__WATCHPAYS_PAYOUT_STATUSES__ = {});

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).send('Method not allowed');
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const { merchant_id, transaction_id, amount, status, timestamp } = body;

    if (!transaction_id || !status) {
      return res.status(400).send('invalid payload');
    }

    const expectedMerchantId = readEnv('WATCHPAYS_MERCHANT_ID', 'MERCHANT_ID');
    if (expectedMerchantId && merchant_id && String(merchant_id).trim() !== expectedMerchantId) {
      return res.status(403).send('invalid merchant');
    }

    const normalizedStatus = String(status).toUpperCase();
    if (normalizedStatus === 'SUCCESS' || normalizedStatus === 'FAILED') {
      payoutStatuses[String(transaction_id)] = {
        transaction_id: String(transaction_id),
        amount: Number(amount || 0),
        status: normalizedStatus,
        timestamp: String(timestamp || new Date().toISOString()),
      };
    }

    return res.status(200).send('success');
  } catch {
    return res.status(400).send('error');
  }
}
