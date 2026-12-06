import { handlePaystackWebhook } from '../../server/paystackService.js';
import { extractSafeOrigin, readRawBody, sendJson, type ServerlessRequest } from '../../server/httpHelpers.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req: ServerlessRequest, res: import('node:http').ServerResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'method_not_allowed', message: 'Use POST for /api/paystack/webhook.' });
    return;
  }

  let rawBody: Buffer;
  try {
    rawBody = await readRawBody(req);
  } catch {
    sendJson(res, 413, { error: 'payload_too_large', message: 'Webhook body exceeds limit.' });
    return;
  }

  const result = await handlePaystackWebhook(rawBody, req.headers['x-paystack-signature'], {
    requestOrigin: extractSafeOrigin(req),
  });
  sendJson(res, result.status, result.body, result.headers);
}
