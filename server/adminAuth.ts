import { getSupabaseEnvConfig, type SupabaseEnvConfig } from './supabaseAdapter.js';

export interface VerifiedOwnerSession {
  userId: string;
  email: string;
}

export interface AuthVerificationResult {
  ok: true;
  session: VerifiedOwnerSession;
}

export interface AuthVerificationError {
  ok: false;
  status: 401 | 403 | 503;
  error: string;
  message: string;
}

export type OwnerVerifier = (
  headers: Record<string, string | string[] | undefined>,
  options?: { isMutation?: boolean },
) => Promise<AuthVerificationResult | AuthVerificationError>;

function readHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string,
): string {
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) {
      return (Array.isArray(v) ? v[0] : v || '').trim();
    }
  }
  return '';
}

function validateMutationOrigin(headers: Record<string, string | string[] | undefined>): boolean {
  const origin = readHeader(headers, 'origin');
  const host = readHeader(headers, 'x-forwarded-host') || readHeader(headers, 'host');
  if (!origin || !host) {
    // Allow non-browser server-to-server Bearer calls that have no Origin header,
    // while strictly enforcing same-origin whenever Origin IS supplied by a browser.
    return !origin;
  }
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

export async function verifyOwnerRequest(
  headers: Record<string, string | string[] | undefined>,
  options: {
    isMutation?: boolean;
    cfg?: SupabaseEnvConfig;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<AuthVerificationResult | AuthVerificationError> {
  const cfg = options.cfg || getSupabaseEnvConfig();
  if (!cfg.configured || !cfg.authConfigured || !cfg.url || !cfg.anonKey) {
    return {
      ok: false,
      status: 503,
      error: 'owner_auth_unconfigured',
      message:
        'Owner workspace authentication requires server-side SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, and OWNER_ALLOWLIST_EMAILS.',
    };
  }

  if (options.isMutation && !validateMutationOrigin(headers)) {
    return {
      ok: false,
      status: 403,
      error: 'origin_mismatch',
      message: 'Cross-origin request rejected.',
    };
  }

  const authHeader = readHeader(headers, 'authorization');
  const token = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || token.length < 16 || token.length > 4096) {
    return {
      ok: false,
      status: 401,
      error: 'unauthorized',
      message: 'Owner authentication required.',
    };
  }

  const fetchImpl = options.fetchImpl || fetch;
  try {
    const userRes = await fetchImpl(`${cfg.url}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${token}`,
      },
    });
    if (!userRes.ok) {
      return {
        ok: false,
        status: 401,
        error: 'invalid_or_expired_session',
        message: 'Session invalid or expired. Please sign in again.',
      };
    }

    const user = (await userRes.json().catch(() => null)) as {
      id?: string;
      email?: string;
      email_confirmed_at?: string | null;
      confirmed_at?: string | null;
    } | null;

    const email = (user?.email || '').trim().toLowerCase();
    const isConfirmed = Boolean(user?.email_confirmed_at || user?.confirmed_at);
    if (!user?.id || !email || !isConfirmed) {
      return {
        ok: false,
        status: 403,
        error: 'unverified_account',
        message: 'Verified owner email is required.',
      };
    }

    if (!cfg.allowlistEmails.includes(email)) {
      return {
        ok: false,
        status: 403,
        error: 'owner_not_allowlisted',
        message: 'Access denied: account is not in the DBD owner allowlist.',
      };
    }

    return {
      ok: true,
      session: {
        userId: user.id,
        email,
      },
    };
  } catch {
    return {
      ok: false,
      status: 503,
      error: 'auth_service_unreachable',
      message: 'Unable to verify owner session with authentication service.',
    };
  }
}

export async function authenticateOwnerPassword(
  emailInput: unknown,
  passwordInput: unknown,
  options: { cfg?: SupabaseEnvConfig; fetchImpl?: typeof fetch } = {},
): Promise<
  | { ok: true; accessToken: string; expiresIn: number; email: string }
  | { ok: false; status: 400 | 401 | 403 | 503; error: string; message: string }
> {
  const cfg = options.cfg || getSupabaseEnvConfig();
  if (!cfg.configured || !cfg.authConfigured || !cfg.url || !cfg.anonKey) {
    return {
      ok: false,
      status: 503,
      error: 'owner_auth_unconfigured',
      message:
        'Supabase owner authentication is not configured yet on this server. Configure SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, and OWNER_ALLOWLIST_EMAILS.',
    };
  }

  const email = typeof emailInput === 'string' ? emailInput.trim().toLowerCase() : '';
  const password = typeof passwordInput === 'string' ? passwordInput : '';
  if (!email || !password || password.length < 6 || !email.includes('@')) {
    return {
      ok: false,
      status: 400,
      error: 'invalid_credentials_input',
      message: 'Enter a valid owner email and password.',
    };
  }

  if (!cfg.allowlistEmails.includes(email)) {
    return {
      ok: false,
      status: 403,
      error: 'owner_not_allowlisted',
      message: 'Access denied: email is not allowlisted for DBD Owner Studio.',
    };
  }

  const fetchImpl = options.fetchImpl || fetch;
  try {
    const authRes = await fetchImpl(`${cfg.url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        apikey: cfg.anonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });

    const data = (await authRes.json().catch(() => null)) as {
      access_token?: string;
      expires_in?: number;
      user?: { email?: string; email_confirmed_at?: string | null; confirmed_at?: string | null };
    } | null;

    if (!authRes.ok || !data?.access_token) {
      return {
        ok: false,
        status: 401,
        error: 'invalid_login',
        message: 'Invalid email or password.',
      };
    }

    const authedEmail = (data.user?.email || email).trim().toLowerCase();
    const isConfirmed = Boolean(data.user?.email_confirmed_at || data.user?.confirmed_at);
    if (!isConfirmed || !cfg.allowlistEmails.includes(authedEmail)) {
      return {
        ok: false,
        status: 403,
        error: 'owner_not_allowlisted',
        message: 'Account email must be verified and allowlisted.',
      };
    }

    return {
      ok: true,
      accessToken: data.access_token,
      expiresIn: Number(data.expires_in) || 3600,
      email: authedEmail,
    };
  } catch {
    return {
      ok: false,
      status: 503,
      error: 'auth_service_unreachable',
      message: 'Authentication provider is temporarily unreachable.',
    };
  }
}
