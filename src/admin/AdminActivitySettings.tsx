import { CheckCircle2, AlertTriangle, Lock, Globe } from 'lucide-react';
import { formatLagosDate, type AdminActivity } from './adminTypes';

export function AdminActivityView({ activity }: { activity: AdminActivity[] }) {
  return (
    <section className="dbd-admin-panel">
      <div className="dbd-admin-panel-head">
        <div>
          <h2>Activity audit log</h2>
          <p>Chronological record of owner and intake operations in Africa/Lagos time (secrets never logged).</p>
        </div>
      </div>
      {activity.length === 0 ? (
        <p className="dbd-admin-empty">No activity events recorded yet.</p>
      ) : (
        <ul className="dbd-admin-activity-list">
          {activity.map((act) => (
            <li key={act.id}>
              <span className="dbd-admin-activity-dot" aria-hidden="true" />
              <div>
                <strong>{act.summary}</strong>
                <small>
                  {act.action} · {act.actor_email} · {formatLagosDate(act.created_at, true)}
                </small>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function AdminSettingsView({
  ownerEmail,
  allowlistHints,
  integrations,
  isSandbox,
}: {
  ownerEmail: string;
  allowlistHints: string[];
  integrations: {
    supabaseConfigured: boolean;
    ownerAuthConfigured: boolean;
    paystackMode: 'test' | 'live';
    paystackTestConfigured: boolean;
    paystackLiveConfigured?: boolean;
    paystackLiveEnabled: boolean;
    smtpConfigured?: boolean;
    geminiConfigured: boolean;
  };
  isSandbox: boolean;
}) {
  return (
    <div className="dbd-admin-stack">
      <section className="dbd-admin-panel">
        <div className="dbd-admin-panel-head">
          <div>
            <h2>Workspace configuration &amp; security</h2>
            <p>Read-only operational readiness status. API keys and secrets remain isolated on the server.</p>
          </div>
          <span className="dbd-admin-pill is-ok">
            <Globe size={13} aria-hidden="true" /> Africa/Lagos · NGN
          </span>
        </div>

        <div className="dbd-admin-settings-grid">
          <div className="dbd-admin-setting-card">
            <h3>Active owner session</h3>
            <p>{isSandbox ? 'Isolated Sandbox Preview (Not authenticated)' : ownerEmail}</p>
            <small>
              Allowlisted owner hints:{' '}
              {allowlistHints.length > 0 ? allowlistHints.join(', ') : 'Set OWNER_ALLOWLIST_EMAILS on server'}
            </small>
          </div>

          <div className="dbd-admin-setting-card">
            <h3>
              {integrations.supabaseConfigured ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />} Supabase
              Postgres &amp; RLS
            </h3>
            <p>{integrations.supabaseConfigured ? 'Connected (Server service role + RLS active)' : 'Not configured'}</p>
            <small>
              Apply migrations 001–004 under /supabase/migrations and set SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY.
            </small>
          </div>

          <div className="dbd-admin-setting-card">
            <h3>
              <Lock size={16} /> Paystack Payment Gateway
            </h3>
            <p>
              Active mode: <strong>{integrations.paystackMode.toUpperCase()}</strong> · Test:{' '}
              {integrations.paystackTestConfigured ? 'active' : 'unset'} · Live:{' '}
              {integrations.paystackLiveEnabled ? 'enabled' : integrations.paystackLiveConfigured ? 'keyed (gated off)' : 'disabled'}
            </p>
            <small>
              Server-side Transaction Initialize + raw HMAC-SHA512 webhook verification with mode-isolated settlement.
            </small>
          </div>

          <div className="dbd-admin-setting-card">
            <h3>Ask Dara AI &amp; Email Outbox</h3>
            <p>
              AI: {integrations.geminiConfigured ? 'Configured' : 'FAQ fallback'} · SMTP:{' '}
              {integrations.smtpConfigured ? 'Configured' : 'Not configured'}
            </p>
            <small>
              Automatic inquiry alerts, customer invoice PDFs, and verified receipt PDFs via durable outbox tracking.
            </small>
          </div>
        </div>
      </section>
    </div>
  );
}
