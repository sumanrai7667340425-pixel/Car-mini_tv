import crypto from 'crypto';

function readEnv(...keys: string[]): string {
  for (const key of keys) {
    const raw = process.env[key];
    if (raw && raw.trim()) {
      return raw.trim().replace(/^["']|["']$/g, '').trim();
    }
  }
  return '';
}

function generateWatchPaysPayoutSignature(
  params: {
    account_number: string;
    amount: string;
    bank_name: string;
    callback_url: string;
    ifsc: string;
    merchant_id: string;
    name: string;
    transaction_id: string;
  },
  payoutKey: string
): string {
  // Exact concatenation order:
  // account_number + amount + bank_name + callback_url + ifsc + merchant_id + name + transaction_id + payout_key
  const signStr =
    params.account_number +
    params.amount +
    params.bank_name +
    params.callback_url +
    params.ifsc +
    params.merchant_id +
    params.name +
    params.transaction_id +
    payoutKey;
  return crypto.createHash('md5').update(signStr).digest('hex');
}

export default async function handler(req: any, res: any) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    return res.status(405).json({ status: 'error', message: 'Method not allowed' });
  }

  const merchant_id = readEnv('WATCHPAYS_MERCHANT_ID', 'MERCHANT_ID');
  const payout_key = readEnv('WATCHPAYS_PAYOUT_API_KEY', 'WATCHPAYS_PAYOUT_KEY', 'PAYOUT_API_KEY', 'PAYOUT_KEY');

  if (!merchant_id || !payout_key) {
    return res.status(500).json({
      status: 'error',
      message:
        'WatchPays payout credentials missing on Vercel. Add WATCHPAYS_MERCHANT_ID and WATCHPAYS_PAYOUT_API_KEY in Vercel Settings → Environment Variables, then Redeploy.',
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const amountNum = Number(body.amount);
    const account_number = String(body.account_number || '').replace(/\s+/g, '').trim();
    const ifsc = String(body.ifsc || '').trim().toUpperCase();
    const name = String(body.name || '').trim();
    const bank_name = String(body.bank_name || '').trim();

    if (!Number.isFinite(amountNum) || amountNum < 100) {
      return res.status(400).json({ status: 'error', message: 'Net payout amount after fee must be at least ₹100.' });
    }
    if (amountNum > 500000) {
      return res.status(400).json({ status: 'error', message: 'Maximum single withdrawal is ₹5,00,000.' });
    }
    if (!account_number || !/^\d{6,24}$/.test(account_number)) {
      return res.status(400).json({ status: 'error', message: 'Please enter a valid bank account number.' });
    }
    if (!ifsc || !/^[A-Z0-9]{11}$/.test(ifsc)) {
      return res.status(400).json({ status: 'error', message: 'Please enter a valid 11-character IFSC code.' });
    }
    if (!name || !bank_name) {
      return res.status(400).json({ status: 'error', message: 'Account holder name and bank name are required.' });
    }

    const amount = String(Math.round(amountNum));
    const transaction_id = `WD_${Math.floor(Date.now() / 1000)}${Math.floor(10 + Math.random() * 89)}`;

    const proto =
      (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || 'https';
    const host =
      (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() ||
      req.headers.host ||
      'localhost:3000';
    const callback_url = `${proto}://${host}/api/watchpays/payout-callback`;

    const signature = generateWatchPaysPayoutSignature(
      {
        account_number,
        amount,
        bank_name,
        callback_url,
        ifsc,
        merchant_id,
        name,
        transaction_id,
      },
      payout_key
    );

    const formBody = new URLSearchParams({
      merchant_id,
      amount,
      transaction_id,
      account_number,
      ifsc,
      name,
      bank_name,
      callback_url,
      signature,
    });

    const wpRes = await fetch('http://api.watchpays.com/payout/payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formBody.toString(),
    });

    const wpText = await wpRes.text();
    let wpData: any = {};
    try {
      wpData = JSON.parse(wpText);
    } catch {
      return res.status(502).json({
        status: 'error',
        message: `Invalid response from WatchPays payout gateway (HTTP ${wpRes.status}).`,
      });
    }

    if (!wpData || String(wpData.status).toLowerCase() !== 'success') {
      return res.status(400).json({
        status: 'error',
        message: wpData?.message || wpData?.error || 'WatchPays payout request failed.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: wpData.message || 'Withdrawal request received',
      transaction_id: wpData?.data?.transaction_id || transaction_id,
      data: wpData.data || {
        transaction_id,
        amount: Number(amount),
      },
    });
  } catch (err) {
    return res.status(500).json({
      status: 'error',
      message: err instanceof Error ? err.message : 'Unable to reach WatchPays payout gateway.',
    });
  }
}
