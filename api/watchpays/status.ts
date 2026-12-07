// In-memory callback status cache for Vercel serverless warm instances
const paidOrders: Record<string, { orderNo: string; amount: number; status: string; paidAt: string }> =
  (globalThis as any).__WATCHPAYS_PAID_ORDERS__ || ((globalThis as any).__WATCHPAYS_PAID_ORDERS__ = {});

export default async function handler(req: any, res: any) {
  res.setHeader('Content-Type', 'application/json');
  const orderNo = String(req.query?.order || req.query?.merchantOrderNo || '').trim();
  if (!orderNo) {
    return res.status(400).json({ status: 'unknown', credited: false });
  }
  const hit = paidOrders[orderNo];
  if (hit && hit.status === 'success') {
    return res.status(200).json({
      status: 'success',
      credited: true,
      amount: hit.amount,
      order_no: hit.orderNo,
    });
  }
  return res.status(200).json({ status: 'pending', credited: false });
}
