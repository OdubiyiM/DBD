import { handleAdminRequest } from '../server/adminService.js';
import {
  extractSafeOrigin,
  readJsonBody,
  sendJson,
  type ServerlessRequest,
} from '../server/httpHelpers.js';

export default async function handler(req: ServerlessRequest, res: import('node:http').ServerResponse) {
  const url = new URL(req.url || '/', 'http://localhost');
  const queryMap: Record<string, string | undefined> = {};
  for (const [k, v] of url.searchParams.entries()) {
    queryMap[k] = v;
  }
  if (req.query) {
    for (const [k, v] of Object.entries(req.query)) {
      queryMap[k] = Array.isArray(v) ? v[0] : v;
    }
  }

  const rawPathParam = queryMap.path || url.pathname.replace(/^\/api\/admin\/?/, '');
  const routePath = String(rawPathParam || '').replace(/^\/+|\/+$/g, '');

  const method = (req.method || 'GET').toUpperCase();
  let body: unknown;
  if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
    try {
      body = await readJsonBody(req);
    } catch {
      sendJson(res, 400, { ok: false, error: 'invalid_json', message: 'Invalid JSON request body.' });
      return;
    }
  }

  const result = await handleAdminRequest({
    method,
    routePath,
    query: queryMap,
    body,
    headers: req.headers,
    requestOrigin: extractSafeOrigin(req),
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

  if (result.rawText !== undefined) {
    if (result.headers) {
      for (const [k, v] of Object.entries(result.headers)) {
        res.setHeader(k, v);
      }
    }
    res.statusCode = result.status;
    res.end(result.rawText);
    return;
  }

  sendJson(res, result.status, result.body, result.headers);
}
