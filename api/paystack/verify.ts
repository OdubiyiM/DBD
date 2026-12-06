import { handlePaystackVerify } from '../../server/paystackService.js';
import {
  extractClientIp,
  extractSafeOrigin,
  readJsonBody,
  sendJson,
  type ServerlessRequest,
} from '../../server/httpHelpers.js';

export default async function handler(req: ServerlessRequest, res: import('node:http').ServerResponse) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    res.setHeader('Allow', 'GET, POST');
    sendJson(res, 405, { error: 'method_not_allowed', message: 'Use GET or POST for /api/paystack/verify.' });
    return;
  }

  let target: unknown;
  if (req.method === 'GET') {
    const url = new URL(req.url || '/', 'http://localhost');
    const qRef = req.query?.reference ?? url.searchParams.get('reference') ?? '';
    const qReqCode = req.query?.requestCode ?? url.searchParams.get('request_code') ?? '';
    const qInv = req.query?.invoiceNumber ?? url.searchParams.get('invoice') ?? '';
    const qTok = req.query?.token ?? url.searchParams.get('token') ?? '';
    target = {
      reference: Array.isArray(qRef) ? qRef[0] : qRef,
      requestCode: Array.isArray(qReqCode) ? qReqCode[0] : qReqCode,
      invoiceNumber: Array.isArray(qInv) ? qInv[0] : qInv,
      token: Array.isArray(qTok) ? qTok[0] : qTok,
    };
  } else {
    try {
      target = await readJsonBody(req);
    } catch {
      sendJson(res, 400, { error: 'invalid_json', message: 'Invalid JSON request body.' });
      return;
    }
  }

  const result = await handlePaystackVerify(target, extractClientIp(req), fetch, {
    requestOrigin: extractSafeOrigin(req),
  });
  sendJson(res, result.status, result.body, result.headers);
}
