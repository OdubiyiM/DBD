import nodemailer from 'nodemailer';
import type { DbInquiry } from './supabaseAdapter.js';

export const DEFAULT_REQUEST_RECEIVER = 'odubiyidarasimi.work@gmail.com';

const SINGLE_EMAIL_RE = /^[^\s@<>",;:\\/()[\]]+@[^\s@<>",;:\\/()[\]]+\.[A-Za-z]{2,63}$/;

export interface RequestJsonAttachment {
  reference: string;
  createdAt: string;
  businessName: string;
  contactName: string;
  contactInfo: string;
  planId: string;
  existingUrl: string | null;
  targetDate: string | null;
  desiredFeatures: string[];
  brief: string;
}

export interface MailAttachment {
  filename: string;
  content: string;
  contentType: string;
}

export interface MailSendOptions {
  from: string;
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
  attachments: MailAttachment[];
}

export interface MailSendResult {
  messageId?: string;
  accepted?: unknown[];
  rejected?: unknown[];
}

export interface MailTransporterLike {
  sendMail(options: MailSendOptions): Promise<MailSendResult>;
}

export interface SmtpConfigState {
  configured: boolean;
  user?: string;
  appPassword?: string;
  receiver: string;
  receiverValid: boolean;
}

export function stripHeaderControl(value: string): string {
  return String(value ?? '')
    .replace(/[\r\n\0]+/g, ' ')
    .replace(/[\x00-\x1f\x7f]/g, '')
    .trim();
}

export function extractValidSingleEmail(value: string): string | null {
  const raw = String(value ?? '');
  if (/[\r\n\0]/.test(raw)) return null;
  const cleaned = raw.trim();
  if (!cleaned || cleaned.length > 254) return null;
  if (!SINGLE_EMAIL_RE.test(cleaned)) return null;
  return cleaned;
}

export function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getSmtpConfigState(): SmtpConfigState {
  const rawUser = (process.env.DBD_SMTP_USER || '').trim();
  const rawPass = (process.env.DBD_SMTP_APP_PASSWORD || '').trim().replace(/\s+/g, '');
  const rawReceiver = (process.env.DBD_REQUEST_RECEIVER || '').trim();

  const userEmail = extractValidSingleEmail(rawUser);
  const receiver = rawReceiver ? extractValidSingleEmail(rawReceiver) : DEFAULT_REQUEST_RECEIVER;
  const receiverValid = Boolean(receiver);
  const configured = Boolean(userEmail && rawPass.length >= 8 && receiverValid);

  return {
    configured,
    user: userEmail || undefined,
    appPassword: rawPass || undefined,
    receiver: receiver || DEFAULT_REQUEST_RECEIVER,
    receiverValid,
  };
}

export function buildSanitizedInquiryJson(inquiry: DbInquiry): RequestJsonAttachment {
  return {
    reference: stripHeaderControl(inquiry.reference),
    createdAt: inquiry.created_at,
    businessName: inquiry.business_name,
    contactName: inquiry.contact_name,
    contactInfo: inquiry.contact_info,
    planId: inquiry.plan_id,
    existingUrl: inquiry.existing_url ?? null,
    targetDate: inquiry.target_date ?? null,
    desiredFeatures: Array.isArray(inquiry.desired_features) ? [...inquiry.desired_features] : [],
    brief: inquiry.brief,
  };
}

function formatLagosTimestamp(iso: string): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    return (
      new Intl.DateTimeFormat('en-NG', {
        timeZone: 'Africa/Lagos',
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(dt) + ' WAT'
    );
  } catch {
    return iso;
  }
}

function sanitizeSafeHttpUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function buildInquiryNotificationEmail(
  inquiry: DbInquiry,
  fromAddress: string,
  recipientEmail: string,
): MailSendOptions {
  const payload = buildSanitizedInquiryJson(inquiry);
  const safeRef = stripHeaderControl(payload.reference).replace(/[^A-Za-z0-9_-]/g, '') || 'DBD-INQ';
  const safePlan = stripHeaderControl(payload.planId).slice(0, 40) || 'Basic';
  const safeUrl = sanitizeSafeHttpUrl(payload.existingUrl);
  const replyToEmail = extractValidSingleEmail(payload.contactInfo) || undefined;
  const lagosTime = formatLagosTimestamp(payload.createdAt);
  const featuresText = payload.desiredFeatures.length > 0 ? payload.desiredFeatures.join(', ') : 'None selected';

  const subject = `[DBD Request] ${safeRef} — ${safePlan}`;

  const text = [
    'Dara Digital Build — New Website Project Request',
    '================================================',
    `Reference:        ${payload.reference}`,
    `Submitted At:     ${lagosTime} (${payload.createdAt})`,
    `Plan:             ${payload.planId}`,
    `Business Name:    ${payload.businessName}`,
    `Contact Name:     ${payload.contactName}`,
    `Email / Phone:    ${payload.contactInfo}`,
    `Existing Website: ${safeUrl || 'None provided'}`,
    `Target Launch:    ${payload.targetDate || 'Flexible'}`,
    `Desired Features: ${featuresText}`,
    '',
    'Project Brief:',
    payload.brief,
    '',
    `Attachment: ${safeRef}.json (sanitized structured request record)`,
  ].join('\n');

  const featuresHtml =
    payload.desiredFeatures.length > 0
      ? payload.desiredFeatures
          .map(
            (feat) =>
              `<li style="margin:0 0 4px 0;color:#1E293B;font-size:14px;">${escapeHtml(feat)}</li>`,
          )
          .join('')
      : '<li style="margin:0;color:#64748B;font-size:14px;">None selected</li>';

  const urlCellHtml = safeUrl
    ? `<a href="${escapeHtml(safeUrl)}" style="color:#0369A1;text-decoration:underline;word-break:break-all;">${escapeHtml(safeUrl)}</a>`
    : '<span style="color:#64748B;">None provided</span>';

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:24px 12px;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="padding:24px 28px;background:linear-gradient(135deg,#0B1220 0%,#101827 65%,#0369A1 100%);color:#FFFFFF;">
        <div style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#38BDF8;margin-bottom:6px;">
          Dara Digital Build · Website Request
        </div>
        <h1 style="margin:0;font-size:21px;line-height:1.3;font-weight:700;color:#FFFFFF;">
          New Project Request (${escapeHtml(payload.planId)})
        </h1>
        <p style="margin:8px 0 0 0;font-size:13px;color:#CBD5E1;">
          Reference: <strong style="color:#FFFFFF;">${escapeHtml(payload.reference)}</strong> &middot; ${escapeHtml(lagosTime)}
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 28px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
          <tr>
            <td style="padding:9px 0;border-bottom:1px solid #F1F5F9;width:36%;font-size:13px;font-weight:600;color:#64748B;vertical-align:top;">Reference</td>
            <td style="padding:9px 0;border-bottom:1px solid #F1F5F9;font-size:14px;font-weight:700;color:#0F172A;">${escapeHtml(payload.reference)}</td>
          </tr>
          <tr>
            <td style="padding:9px 0;border-bottom:1px solid #F1F5F9;font-size:13px;font-weight:600;color:#64748B;vertical-align:top;">Created At</td>
            <td style="padding:9px 0;border-bottom:1px solid #F1F5F9;font-size:14px;color:#1E293B;">${escapeHtml(lagosTime)}<br /><span style="font-size:12px;color:#64748B;">${escapeHtml(payload.createdAt)}</span></td>
          </tr>
          <tr>
            <td style="padding:9px 0;border-bottom:1px solid #F1F5F9;font-size:13px;font-weight:600;color:#64748B;vertical-align:top;">Business Name</td>
            <td style="padding:9px 0;border-bottom:1px solid #F1F5F9;font-size:14px;font-weight:600;color:#0F172A;">${escapeHtml(payload.businessName)}</td>
          </tr>
          <tr>
            <td style="padding:9px 0;border-bottom:1px solid #F1F5F9;font-size:13px;font-weight:600;color:#64748B;vertical-align:top;">Contact Name</td>
            <td style="padding:9px 0;border-bottom:1px solid #F1F5F9;font-size:14px;color:#1E293B;">${escapeHtml(payload.contactName)}</td>
          </tr>
          <tr>
            <td style="padding:9px 0;border-bottom:1px solid #F1F5F9;font-size:13px;font-weight:600;color:#64748B;vertical-align:top;">Email / Phone</td>
            <td style="padding:9px 0;border-bottom:1px solid #F1F5F9;font-size:14px;color:#1E293B;">${escapeHtml(payload.contactInfo)}</td>
          </tr>
          <tr>
            <td style="padding:9px 0;border-bottom:1px solid #F1F5F9;font-size:13px;font-weight:600;color:#64748B;vertical-align:top;">Selected Plan</td>
            <td style="padding:9px 0;border-bottom:1px solid #F1F5F9;font-size:14px;font-weight:600;color:#0369A1;">${escapeHtml(payload.planId)}</td>
          </tr>
          <tr>
            <td style="padding:9px 0;border-bottom:1px solid #F1F5F9;font-size:13px;font-weight:600;color:#64748B;vertical-align:top;">Existing Website</td>
            <td style="padding:9px 0;border-bottom:1px solid #F1F5F9;font-size:14px;">${urlCellHtml}</td>
          </tr>
          <tr>
            <td style="padding:9px 0;border-bottom:1px solid #F1F5F9;font-size:13px;font-weight:600;color:#64748B;vertical-align:top;">Target Launch Date</td>
            <td style="padding:9px 0;border-bottom:1px solid #F1F5F9;font-size:14px;color:#1E293B;">${escapeHtml(payload.targetDate || 'Flexible')}</td>
          </tr>
          <tr>
            <td style="padding:9px 0;border-bottom:1px solid #F1F5F9;font-size:13px;font-weight:600;color:#64748B;vertical-align:top;">Desired Features</td>
            <td style="padding:9px 0;border-bottom:1px solid #F1F5F9;">
              <ul style="margin:0;padding-left:18px;">${featuresHtml}</ul>
            </td>
          </tr>
        </table>

        <div style="margin-top:20px;padding:16px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#475569;margin-bottom:8px;">
            Project Brief
          </div>
          <div style="font-size:14px;line-height:1.6;color:#0F172A;white-space:pre-wrap;">${escapeHtml(payload.brief)}</div>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 28px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:12px;color:#64748B;">
        Structured request data attached as <strong>${escapeHtml(safeRef)}.json</strong>. Stored safely in DBD Studio Owner Dashboard.
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    from: `"Dara Digital Build" <${fromAddress}>`,
    to: recipientEmail,
    ...(replyToEmail ? { replyTo: replyToEmail } : {}),
    subject,
    text,
    html,
    attachments: [
      {
        filename: `${safeRef}.json`,
        content: JSON.stringify(payload, null, 2),
        contentType: 'application/json; charset=utf-8',
      },
    ],
  };
}

export type SendNotificationResult =
  | { ok: true; messageId: string; recipient: string }
  | {
      ok: false;
      unconfigured: boolean;
      errorCode: string;
      sanitizedError: string;
      ambiguousDelivery: boolean;
    };

function classifySmtpFailure(err: unknown): {
  errorCode: string;
  sanitizedError: string;
  ambiguousDelivery: boolean;
} {
  const rec = (err && typeof err === 'object' ? err : {}) as {
    code?: unknown;
    command?: unknown;
    responseCode?: unknown;
    message?: unknown;
  };
  const code = typeof rec.code === 'string' ? rec.code.toUpperCase() : 'SMTP_ERROR';
  const command = typeof rec.command === 'string' ? rec.command.toUpperCase() : '';
  const responseCode = typeof rec.responseCode === 'number' ? rec.responseCode : 0;
  const rawMsg = typeof rec.message === 'string' ? rec.message : 'SMTP delivery failed';
  const sanitizedError = stripHeaderControl(rawMsg).slice(0, 240) || 'SMTP delivery failed';

  // Definite pre-transmission or explicit SMTP rejection failures (safe to retry later)
  const definiteCodes = new Set(['EAUTH', 'ECONNECTION', 'ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'EDNS', 'EENVELOPE']);
  const definiteCommands = new Set(['CONN', 'EHLO', 'HELO', 'AUTH', 'AUTH PLAIN', 'AUTH LOGIN', 'MAIL FROM', 'RCPT TO']);

  if (definiteCodes.has(code)) {
    return { errorCode: code, sanitizedError, ambiguousDelivery: false };
  }
  if (command && definiteCommands.has(command) && responseCode >= 400 && responseCode < 600) {
    return { errorCode: code, sanitizedError, ambiguousDelivery: false };
  }

  // Timeouts, socket drops, or DATA-phase errors may have transmitted before failure -> mark ambiguous
  const ambiguousCodes = new Set(['ETIMEDOUT', 'ESOCKET', 'ECONNRESET', 'EPIPE', 'EHOSTUNREACH']);
  if (ambiguousCodes.has(code) || command === 'DATA') {
    return { errorCode: code, sanitizedError, ambiguousDelivery: true };
  }

  // Default unknown transport failures with no pre-DATA rejection are treated as ambiguous to prevent duplicate mail
  return { errorCode: code, sanitizedError, ambiguousDelivery: true };
}

export function createGmailSmtpTransporter(cfg: SmtpConfigState): MailTransporterLike {
  if (!cfg.configured || !cfg.user || !cfg.appPassword) {
    throw new Error('SMTP configuration incomplete');
  }
  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: cfg.user,
      pass: cfg.appPassword,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

export async function sendInquiryNotificationEmail(
  inquiry: DbInquiry,
  options?: {
    transporterOverride?: MailTransporterLike;
    smtpConfigOverride?: SmtpConfigState;
  },
): Promise<SendNotificationResult> {
  const cfg = options?.smtpConfigOverride ?? getSmtpConfigState();

  if (!cfg.receiverValid) {
    return {
      ok: false,
      unconfigured: true,
      errorCode: 'INVALID_RECEIVER',
      sanitizedError: 'DBD_REQUEST_RECEIVER is not a valid single email address.',
      ambiguousDelivery: false,
    };
  }

  if (!options?.transporterOverride && !cfg.configured) {
    return {
      ok: false,
      unconfigured: true,
      errorCode: 'SMTP_UNCONFIGURED',
      sanitizedError: 'SMTP transport credentials are not configured.',
      ambiguousDelivery: false,
    };
  }

  const fromEmail = cfg.user || DEFAULT_REQUEST_RECEIVER;
  const mail = buildInquiryNotificationEmail(inquiry, fromEmail, cfg.receiver);

  try {
    const transporter = options?.transporterOverride ?? createGmailSmtpTransporter(cfg);
    const info = await transporter.sendMail(mail);
    const accepted = Array.isArray(info.accepted) ? info.accepted : [];
    const rejected = Array.isArray(info.rejected) ? info.rejected : [];

    if (rejected.length > 0 && accepted.length === 0) {
      return {
        ok: false,
        unconfigured: false,
        errorCode: 'RECIPIENT_REJECTED',
        sanitizedError: 'SMTP server rejected the recipient address.',
        ambiguousDelivery: false,
      };
    }

    return {
      ok: true,
      messageId: stripHeaderControl(info.messageId || `local-${Date.now()}`).slice(0, 180),
      recipient: cfg.receiver,
    };
  } catch (err) {
    const classified = classifySmtpFailure(err);
    return {
      ok: false,
      unconfigured: false,
      errorCode: classified.errorCode,
      sanitizedError: classified.sanitizedError,
      ambiguousDelivery: classified.ambiguousDelivery,
    };
  }
}
