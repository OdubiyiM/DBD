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
  const rawFormat = req.query?.format ?? url.searchParams.get('format') ?? '';
  const rawDoc = req.query?.doc ?? url.searchParams.get('doc') ?? '';
  const ref = Array.isArray(rawRef) ? rawRef[0] : rawRef;
  const scopedToken = Array.isArray(rawToken) ? rawToken[0] : rawToken;
  const format = Array.isArray(rawFormat) ? rawFormat[0] : rawFormat;
  const doc = Array.isArray(rawDoc) ? rawDoc[0] : rawDoc;
  const result = await handlePaystackInvoiceLookup(ref, extractClientIp(req), fetch, {
    scopedToken,
    format,
    doc,
  });

  if (result.rawBuffer) {
    if (result.headers) {
      for (const [k, v] of Object.entries(result.headers)) {
        res.setHeader(k, v);
      }
    }
    res.statusCode = result.status;
    res.end(result.rawBuffer);
    return;
  }

  sendJson(res, result.status, result.body, result.headers);
}
