import { handlePublicInquiryCreate } from '../server/adminService.js';
import {
  extractClientIp,
  readJsonBody,
  sendJson,
  type ServerlessRequest,
} from '../server/httpHelpers.js';

export default async function handler(req: ServerlessRequest, res: import('node:http').ServerResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { ok: false, error: 'method_not_allowed', message: 'Use POST for /api/inquiries.' });
    return;
  }

  let body: unknown;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { ok: false, error: 'invalid_json', message: 'Invalid JSON request body.' });
    return;
  }

  const result = await handlePublicInquiryCreate(body, extractClientIp(req));
  sendJson(res, result.status, result.body, result.headers);
}
