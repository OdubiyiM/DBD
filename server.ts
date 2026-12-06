import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleChatRequest } from './server/chatService.js';
import {
  getPaystackKeyState,
  handlePaystackInitialize,
  handlePaystackInvoiceLookup,
  handlePaystackVerify,
  handlePaystackWebhook,
} from './server/paystackService.js';
import { handleAdminRequest, handlePublicInquiryCreate } from './server/adminService.js';
import { extractClientIp, extractSafeOrigin } from './server/httpHelpers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Webhook MUST receive raw Buffer before express.json() parses the stream
  app.post(
    '/api/paystack/webhook',
    express.raw({ type: 'application/json', limit: '64kb' }),
    async (req, res) => {
      const rawBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const result = await handlePaystackWebhook(rawBuf, req.headers['x-paystack-signature'], {
        requestOrigin: extractSafeOrigin(req),
      });
      if (result.headers) {
        for (const [k, v] of Object.entries(result.headers)) {
          res.setHeader(k, v);
        }
      }
      res.status(result.status).json(result.body);
    },
  );

  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (_req, res) => {
    const paystack = getPaystackKeyState();
    res.json({
      ok: true,
      aiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
      paystackMode: paystack.activeMode,
      paystackTestConfigured: paystack.testConfigured,
      paystackLiveConfigured: paystack.liveConfigured,
      paystackLiveEnabled: paystack.liveEnabled,
      durableStorageConfigured: paystack.durableStorageConfigured,
      ownerAuthConfigured: paystack.ownerAuthConfigured,
    });
  });

  app.post('/api/chat', async (req, res) => {
    const clientIp = extractClientIp(req);
    const result = await handleChatRequest(req.body, clientIp);
    if (result.headers) {
      for (const [k, v] of Object.entries(result.headers)) {
        res.setHeader(k, v);
      }
    }
    res.status(result.status).json(result.body);
  });

  app.post('/api/inquiries', async (req, res) => {
    const result = await handlePublicInquiryCreate(req.body, extractClientIp(req));
    if (result.headers) {
      for (const [k, v] of Object.entries(result.headers)) {
        res.setHeader(k, v);
      }
    }
    res.status(result.status).json(result.body);
  });

  app.all(['/api/admin', '/api/admin/{*splat}'], async (req, res) => {
    const routePath = req.path.replace(/^\/api\/admin\/?/, '');
    const query: Record<string, string | undefined> = {};
    for (const [k, v] of Object.entries(req.query)) {
      query[k] = Array.isArray(v) ? String(v[0] || '') : typeof v === 'string' ? v : undefined;
    }
    const result = await handleAdminRequest({
      method: req.method,
      routePath,
      query,
      body: req.body,
      headers: req.headers,
      requestOrigin: extractSafeOrigin(req),
    });
    if (result.headers) {
      for (const [k, v] of Object.entries(result.headers)) {
        res.setHeader(k, v);
      }
    }
    if (result.rawBuffer) {
      res.status(result.status).send(result.rawBuffer);
      return;
    }
    if (result.rawText !== undefined) {
      res.status(result.status).send(result.rawText);
      return;
    }
    res.status(result.status).json(result.body);
  });

  app.get('/api/paystack/invoice', async (req, res) => {
    const rawRef = typeof req.query.ref === 'string' ? req.query.ref : '';
    const scopedToken = typeof req.query.token === 'string' ? req.query.token : '';
    const format = typeof req.query.format === 'string' ? req.query.format : '';
    const doc = typeof req.query.doc === 'string' ? req.query.doc : '';
    const result = await handlePaystackInvoiceLookup(rawRef, extractClientIp(req), fetch, {
      scopedToken,
      format,
      doc,
    });
    if (result.headers) {
      for (const [k, v] of Object.entries(result.headers)) {
        res.setHeader(k, v);
      }
    }
    if (result.rawBuffer) {
      res.status(result.status).send(result.rawBuffer);
      return;
    }
    res.status(result.status).json(result.body);
  });

  app.post('/api/paystack/initialize', async (req, res) => {
    const result = await handlePaystackInitialize(req.body, extractClientIp(req), fetch, {
      requestOrigin: extractSafeOrigin(req),
    });
    if (result.headers) {
      for (const [k, v] of Object.entries(result.headers)) {
        res.setHeader(k, v);
      }
    }
    res.status(result.status).json(result.body);
  });

  app.get('/api/paystack/verify', async (req, res) => {
    const target = {
      reference: typeof req.query.reference === 'string' ? req.query.reference : '',
      requestCode:
        typeof req.query.requestCode === 'string'
          ? req.query.requestCode
          : typeof req.query.request_code === 'string'
            ? req.query.request_code
            : '',
      invoiceNumber: typeof req.query.invoice === 'string' ? req.query.invoice : '',
      token: typeof req.query.token === 'string' ? req.query.token : '',
    };
    const result = await handlePaystackVerify(target, extractClientIp(req), fetch, {
      requestOrigin: extractSafeOrigin(req),
    });
    if (result.headers) {
      for (const [k, v] of Object.entries(result.headers)) {
        res.setHeader(k, v);
      }
    }
    res.status(result.status).json(result.body);
  });

  app.post('/api/paystack/verify', async (req, res) => {
    const result = await handlePaystackVerify(req.body, extractClientIp(req), fetch, {
      requestOrigin: extractSafeOrigin(req),
    });
    if (result.headers) {
      for (const [k, v] of Object.entries(result.headers)) {
        res.setHeader(k, v);
      }
    }
    res.status(result.status).json(result.body);
  });

  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DBD server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
