const paidOrders: Record<string, { orderNo: string; amount: number; status: string; paidAt: string }> =
  (globalThis as any).__WATCHPAYS_PAID_ORDERS__ || ((globalThis as any).__WATCHPAYS_PAID_ORDERS__ = {});

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).send('Method not allowed');
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const { orderNo, merchantOrder, status, amount } = body;

    if (!orderNo || !merchantOrder || !amount) {
      return res.status(400).send('invalid payload');
    }

    if (String(status).toLowerCase() === 'success' && !paidOrders[merchantOrder]) {
      paidOrders[merchantOrder] = {
        orderNo: String(orderNo),
        amount: Number(amount),
        status: 'success',
        paidAt: new Date().toISOString(),
      };
      console.log('[WatchPays Callback Success]', { orderNo, merchantOrder, amount });
    }

    return res.status(200).send('success');
  } catch {
    return res.status(400).send('error');
  }
}
