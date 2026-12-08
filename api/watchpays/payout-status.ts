const payoutStatuses: Record<
  string,
  { transaction_id: string; amount: number; status: 'SUCCESS' | 'FAILED'; timestamp: string }
> =
  (globalThis as any).__WATCHPAYS_PAYOUT_STATUSES__ ||
  ((globalThis as any).__WATCHPAYS_PAYOUT_STATUSES__ = {});

export default async function handler(req: any, res: any) {
  res.setHeader('Content-Type', 'application/json');
  const txId = String(req.query?.transaction_id || req.query?.id || '').trim();
  if (!txId) {
    return res.status(400).json({ status: 'UNKNOWN' });
  }
  const hit = payoutStatuses[txId];
  if (hit) {
    return res.status(200).json(hit);
  }
  return res.status(200).json({ transaction_id: txId, status: 'PROCESSING' });
}
