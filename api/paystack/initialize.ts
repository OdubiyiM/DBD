import { handlePaystackInitialize } from '../../server/paystackService.js';
import {
  extractClientIp,
  extractSafeOrigin,
  readJsonBody,
  sendJson,
  type ServerlessRequest,
} from '../../server/httpHelpers.js';

export default async function handler(req: ServerlessRequest, res: import('node:http').ServerResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'method_not_allowed', message: 'Use POST for /api/paystack/initialize.' });
    return;
  }

  let body: unknown;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: 'invalid_json', message: 'Invalid JSON request body.' });
    return;
  }

  const result = await handlePaystackInitialize(body, extractClientIp(req), fetch, {
    requestOrigin: extractSafeOrigin(req),
  });
  sendJson(res, result.status, result.body, result.headers);
}
