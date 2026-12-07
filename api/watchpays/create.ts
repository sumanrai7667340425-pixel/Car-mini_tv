import crypto from 'crypto';

function generateWatchPaysSignature(params: Record<string, string>, apiKey: string): string {
  const cleaned: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      cleaned[k] = v;
    }
  }
  const sortedKeys = Object.keys(cleaned).sort();
  let signStr = '';
  for (const k of sortedKeys) {
    signStr += `${k}=${cleaned[k]}&`;
  }
  signStr += `key=${apiKey}`;
  return crypto.createHash('md5').update(signStr).digest('hex');
}

function readEnv(...keys: string[]): string {
  for (const key of keys) {
    const raw = process.env[key];
    if (raw && raw.trim()) {
      return raw.trim().replace(/^["']|["']$/g, '').trim();
    }
  }
  return '';
}

export default async function handler(req: any, res: any) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const merchant_id = readEnv('WATCHPAYS_MERCHANT_ID', 'MERCHANT_ID', 'VITE_WATCHPAYS_MERCHANT_ID');
  const api_key = readEnv(
    'WATCHPAYS_API_KEY',
    'WATCHPAYS_PAYIN_API_KEY',
    'PAYIN_API_KEY',
    'VITE_WATCHPAYS_API_KEY'
  );

  if (!merchant_id || !api_key) {
    return res.status(500).json({
      success: false,
      error:
        'WatchPays credentials missing on Vercel. Add WATCHPAYS_MERCHANT_ID and WATCHPAYS_API_KEY in Vercel Settings → Environment Variables, then click Redeploy.',
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const amountNum = Number(body.amount);
    const userId = String(body.userId || 'guest').trim();

    if (!Number.isFinite(amountNum) || amountNum < 290) {
      return res.status(400).json({ success: false, error: 'Minimum recharge amount is ₹290.' });
    }
    if (amountNum > 500000) {
      return res.status(400).json({ success: false, error: 'Maximum single recharge is ₹5,00,000.' });
    }

    const amount = amountNum.toFixed(2);
    const merchant_order_no = `ORD${Date.now()}${Math.floor(100 + Math.random() * 900)}`;

    const proto =
      (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || 'https';
    const host =
      (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() ||
      req.headers.host ||
      'localhost:3000';
    const callback_url = `${proto}://${host}/api/watchpays/callback`;

    const signParams = {
      merchant_id,
      amount,
      merchant_order_no,
      callback_url,
    };

    const signature = generateWatchPaysSignature(signParams, api_key);

    const wpRes = await fetch('https://api.watchpays.com/v1/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        merchant_id,
        api_key,
        amount,
        merchant_order_no,
        callback_url,
        extra: userId,
        signature,
      }),
    });

    const wpText = await wpRes.text();
    let wpData: any = {};
    try {
      wpData = JSON.parse(wpText);
    } catch {
      return res.status(502).json({
        success: false,
        error: `Invalid response from WatchPays gateway (HTTP ${wpRes.status}).`,
      });
    }

    if (!wpData || !wpData.success || !wpData.payment_url) {
      return res.status(400).json({
        success: false,
        error: wpData?.message || wpData?.error || 'WatchPays failed to create payment order.',
      });
    }

    return res.status(200).json({
      success: true,
      merchant_order_no: wpData.merchant_order_no || merchant_order_no,
      order_no: wpData.order_no || '',
      amount: wpData.amount || amount,
      payment_url: wpData.payment_url,
      status: wpData.status || 'created',
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to reach WatchPays payment gateway.',
    });
  }
}
