import { handlePaystackInvoiceLookup } from '../../server/paystackService.js';
import { extractClientIp, sendJson, type ServerlessRequest } from '../../server/httpHelpers.js';

export default async function handler(req: ServerlessRequest, res: import('node:http').ServerResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, { error: 'method_not_allowed', message: 'Use GET for /api/paystack/invoice.' });
    return;
  }

  const url = new URL(req.url || '/', 'http://localhost');
  const rawRef = req.query?.ref ?? url.searchParams.get('ref') ?? '';
  const rawToken = req.query?.token ?? url.searchParams.get('token') ?? '';
  const ref = Array.isArray(rawRef) ? rawRef[0] : rawRef;
  const scopedToken = Array.isArray(rawToken) ? rawToken[0] : rawToken;
  const result = await handlePaystackInvoiceLookup(ref, extractClientIp(req), fetch, { scopedToken });
  sendJson(res, result.status, result.body, result.headers);
}
