import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CreditCard,
  FileText,
  FolderKanban,
  Inbox,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Plus,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  buildSandboxOverview,
  createInitialSandboxState,
  type SandboxState,
} from './adminSandbox';
import type {
  AdminActivity,
  AdminClient,
  AdminInquiry,
  AdminInvoice,
  AdminPayment,
  AdminProject,
  AdminReceipt,
  AdminSection,
  AuthReadinessStatus,
  DateRangeKey,
  OverviewPayload,
} from './adminTypes';
import { AdminOverview } from './AdminOverview';
import { AdminInquiries } from './AdminInquiries';
import { AdminProjects } from './AdminProjects';
import { AdminInvoices } from './AdminInvoices';
import { AdminPayments } from './AdminPayments';
import { AdminActivityView, AdminSettingsView } from './AdminActivitySettings';

function parseAdminRoute(pathname: string): { isLogin: boolean; section: AdminSection } {
  const clean = pathname.replace(/\/+$/, '') || '/admin';
  if (clean === '/admin/login') return { isLogin: true, section: 'overview' };
  const sub = clean.replace(/^\/admin\/?/, '');
  if (sub === 'inquiries' || sub === 'projects' || sub === 'invoices' || sub === 'payments' || sub === 'activity' || sub === 'settings') {
    return { isLogin: false, section: sub };
  }
  return { isLogin: false, section: 'overview' };
}

const NAV_ITEMS: Array<{ id: AdminSection; label: string; icon: JSX.Element }> = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard size={17} aria-hidden="true" /> },
  { id: 'inquiries', label: 'Inquiries', icon: <Inbox size={17} aria-hidden="true" /> },
  { id: 'projects', label: 'Projects', icon: <FolderKanban size={17} aria-hidden="true" /> },
  { id: 'invoices', label: 'Invoices', icon: <FileText size={17} aria-hidden="true" /> },
  { id: 'payments', label: 'Payments & receipts', icon: <CreditCard size={17} aria-hidden="true" /> },
  { id: 'activity', label: 'Activity', icon: <Activity size={17} aria-hidden="true" /> },
  { id: 'settings', label: 'Settings', icon: <Settings size={17} aria-hidden="true" /> },
];

export default function AdminApp({ onNavigatePublic }: { onNavigatePublic: (path: string) => void }) {
  const [route, setRoute] = useState(() => parseAdminRoute(window.location.pathname));
  const [readiness, setReadiness] = useState<AuthReadinessStatus | null>(null);
  const [accessToken, setAccessToken] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [sandboxMode, setSandboxMode] = useState(false);
  const [sandbox, setSandbox] = useState<SandboxState>(() => createInitialSandboxState());

  const [range, setRange] = useState<DateRangeKey>('30d');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);

  // Live workspace data
  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [inquiries, setInquiries] = useState<AdminInquiry[]>([]);
  const [clients, setClients] = useState<AdminClient[]>([]);
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [invoices, setInvoices] = useState<AdminInvoice[]>([]);
  const [payments, setPayments] = useState<AdminPayment[]>([]);
  const [receipts, setReceipts] = useState<AdminReceipt[]>([]);
  const [activity, setActivity] = useState<AdminActivity[]>([]);
  const [allowlistHints, setAllowlistHints] = useState<string[]>([]);

  // Invoice modal controls
  const [newInvoiceModal, setNewInvoiceModal] = useState(false);
  const [invoiceProjectPreselect, setInvoiceProjectPreselect] = useState<AdminProject | null>(null);
  const [lastTokenNotice, setLastTokenNotice] = useState<{ invoiceNumber: string; token: string } | null>(null);

  useEffect(() => {
    const onPop = () => setRoute(parseAdminRoute(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    fetch('/api/admin/auth/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: AuthReadinessStatus | null) => {
        if (d) setReadiness(d);
      })
      .catch(() => {
        setReadiness({
          supabaseConfigured: false,
          ownerAuthConfigured: false,
          paystackMode: 'test',
          paystackTestConfigured: false,
          paystackLiveConfigured: false,
          paystackLiveEnabled: false,
          geminiConfigured: false,
        });
      });
  }, []);

  const navigateSection = useCallback((sec: AdminSection) => {
    const nextPath = sec === 'overview' ? '/admin' : `/admin/${sec}`;
    window.history.pushState(null, '', nextPath);
    setRoute({ isLogin: false, section: sec });
    setMobileOpen(false);
  }, []);

  const clearWorkspaceState = useCallback(() => {
    setAccessToken('');
    setOwnerEmail('');
    setOverview(null);
    setInquiries([]);
    setClients([]);
    setProjects([]);
    setInvoices([]);
    setPayments([]);
    setReceipts([]);
    setActivity([]);
    setAllowlistHints([]);
    setLastTokenNotice(null);
    setInvoiceProjectPreselect(null);
    setNewInvoiceModal(false);
    setErrorBanner('');
  }, []);

  const apiFetch = useCallback(
    async (path: string, init: RequestInit = {}) => {
      const res = await fetch(`/api/admin/${path}`, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
          ...(init.headers || {}),
        },
      });
      if (res.status === 401 || res.status === 403) {
        clearWorkspaceState();
        window.history.replaceState(null, '', '/admin/login');
        setRoute({ isLogin: true, section: 'overview' });
        throw new Error('Owner session expired or denied. Sign in again.');
      }
      return res;
    },
    [accessToken, clearWorkspaceState],
  );

  async function readApiJsonOrThrow<T extends { ok?: boolean; message?: string }>(
    res: Response,
    fallbackMsg: string,
  ): Promise<T> {
    const data = (await res.json().catch(() => null)) as T | null;
    if (!res.ok || data?.ok === false) {
      const msg = data?.message || fallbackMsg;
      setErrorBanner(msg);
      throw new Error(msg);
    }
    setErrorBanner('');
    return (data || {}) as T;
  }

  const loadWorkspaceData = useCallback(async () => {
    if (!accessToken || sandboxMode) return;
    setLoading(true);
    setErrorBanner('');
    try {
      const [ovRes, inqRes, prjRes, invRes, payRes, actRes, setRes] = await Promise.all([
        apiFetch(`overview?range=${encodeURIComponent(range)}`),
        apiFetch('inquiries'),
        apiFetch('projects'),
        apiFetch('invoices'),
        apiFetch('payments'),
        apiFetch('activity'),
        apiFetch('settings'),
      ]);

      const [ovJson, inqJson, prjJson, invJson, payJson, actJson, setJson] = await Promise.all([
        ovRes.json(),
        inqRes.json(),
        prjRes.json(),
        invRes.json(),
        payRes.json(),
        actRes.json(),
        setRes.json(),
      ]);

      if (ovJson?.ok) setOverview(ovJson);
      if (inqJson?.ok) setInquiries(inqJson.inquiries || []);
      if (prjJson?.ok) {
        setProjects(prjJson.projects || []);
        setClients(prjJson.clients || []);
      }
      if (invJson?.ok) setInvoices(invJson.invoices || []);
      if (payJson?.ok) {
        setPayments(payJson.payments || []);
        setReceipts(payJson.receipts || []);
      }
      if (actJson?.ok) setActivity(actJson.activity || []);
      if (setJson?.ok) setAllowlistHints(setJson.allowlistHints || []);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to load owner workspace data.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, sandboxMode, apiFetch, range]);

  useEffect(() => {
    if (accessToken && !sandboxMode) {
      void loadWorkspaceData();
    }
  }, [accessToken, sandboxMode, loadWorkspaceData]);

  const activeIntegrations = useMemo<OverviewPayload['integrations']>(
    () => ({
      supabaseConfigured: Boolean(readiness?.supabaseConfigured),
      ownerAuthConfigured: Boolean(readiness?.ownerAuthConfigured),
      allowlistCount: allowlistHints.length,
      paystackMode: readiness?.paystackMode || 'test',
      paystackTestConfigured: Boolean(readiness?.paystackTestConfigured),
      paystackLiveConfigured: Boolean(readiness?.paystackLiveConfigured),
      paystackLiveEnabled: Boolean(readiness?.paystackLiveEnabled),
      smtpConfigured: overview?.integrations?.smtpConfigured,
      geminiConfigured: Boolean(readiness?.geminiConfigured),
    }),
    [readiness, allowlistHints.length, overview?.integrations?.smtpConfigured],
  );

  const effectiveOverview = useMemo(() => {
    if (sandboxMode) return buildSandboxOverview(sandbox, range, activeIntegrations);
    return overview;
  }, [sandboxMode, sandbox, range, activeIntegrations, overview]);

  async function handleLoginSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loginBusy) return;
    setLoginBusy(true);
    setLoginError('');
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        accessToken?: string;
        email?: string;
        message?: string;
      } | null;

      if (!res.ok || !data?.ok || !data.accessToken) {
        setLoginError(data?.message || 'Sign-in rejected. Check owner credentials and allowlist.');
        return;
      }
      setAccessToken(data.accessToken);
      setOwnerEmail(data.email || loginEmail.trim());
      setLoginPassword('');
      setSandboxMode(false);
      window.history.replaceState(null, '', '/admin');
      setRoute({ isLogin: false, section: 'overview' });
    } catch {
      setLoginError('Network error signing in to owner workspace.');
    } finally {
      setLoginBusy(false);
    }
  }

  function handleLogout() {
    clearWorkspaceState();
    setSandboxMode(false);
    window.history.replaceState(null, '', '/admin/login');
    setRoute({ isLogin: true, section: 'overview' });
  }

  // Gate unauthenticated sessions cleanly (Fail Closed)
  if (!accessToken && !sandboxMode) {
    const authConfigured = Boolean(readiness?.ownerAuthConfigured && readiness?.supabaseConfigured);
    return (
      <div className="dbd-admin-auth-shell">
        <div className="dbd-admin-auth-card">
          <div className="dbd-admin-auth-brand">
            <span className="dbd-admin-logo-chip">&lt;D&gt; DBD Studio</span>
            <span>Owner Workspace V1.0</span>
          </div>

          <h1>Owner Sign In</h1>
          <p className="dbd-admin-auth-sub">
            Private administrative workspace for inquiries, approved quotes, Test Mode invoices, and receipts.
          </p>

          {!authConfigured ? (
            <div className="dbd-admin-setup-gate" role="region" aria-label="Setup required">
              <div className="dbd-admin-setup-head">
                <ShieldAlert size={20} aria-hidden="true" />
                <strong>Owner Authentication &amp; Database Setup Required (Fail Closed)</strong>
              </div>
              <p>
                Live sign-in is disabled because Supabase environment variables are not configured on this server. No public bypass exists.
              </p>
              <ul>
                <li>Apply schema &amp; RLS migration: <code>supabase/migrations/001_dbd_owner_v1.sql</code></li>
                <li>
                  Configure server secrets: <code>SUPABASE_URL</code>, <code>SUPABASE_ANON_KEY</code>,{' '}
                  <code>SUPABASE_SERVICE_ROLE_KEY</code>, <code>OWNER_ALLOWLIST_EMAILS</code>
                </li>
              </ul>
              <div className="dbd-admin-auth-actions">
                <button
                  type="button"
                  className="btn btn-blue"
                  onClick={() => {
                    setSandbox(createInitialSandboxState());
                    setSandboxMode(true);
                    window.history.replaceState(null, '', '/admin');
                    setRoute({ isLogin: false, section: 'overview' });
                  }}
                >
                  Preview Workspace Layout (Isolated Sandbox)
                </button>
                <button type="button" className="btn btn-outline-dark" onClick={() => onNavigatePublic('/')}>
                  <ArrowLeft size={15} aria-hidden="true" /> Return to public site
                </button>
              </div>
            </div>
          ) : (
            <form className="dbd-admin-form-grid" onSubmit={handleLoginSubmit}>
              <label>
                Allowlisted owner email
                <input
                  type="email"
                  required
                  autoComplete="username"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                />
              </label>
              {loginError && (
                <p role="alert" className="field-error">
                  {loginError}
                </p>
              )}
              <button type="submit" className="btn btn-blue" disabled={loginBusy}>
                <Lock size={15} aria-hidden="true" /> {loginBusy ? 'Signing in…' : 'Sign in to DBD Studio'}
              </button>
              <button type="button" className="btn btn-outline-dark" onClick={() => onNavigatePublic('/')}>
                <ArrowLeft size={15} aria-hidden="true" /> Return to public site
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const activeInquiries = sandboxMode ? sandbox.inquiries : inquiries;
  const activeClients = sandboxMode ? sandbox.clients : clients;
  const activeProjects = sandboxMode ? sandbox.projects : projects;
  const activeInvoices = sandboxMode ? sandbox.invoices : invoices;
  const activePayments = sandboxMode ? sandbox.payments : payments;
  const activeReceipts = sandboxMode ? sandbox.receipts : receipts;
  const activeActivity = sandboxMode ? sandbox.activity : activity;

  async function handleExportCsv(entity: 'inquiries' | 'invoices' | 'payments') {
    if (sandboxMode) {
      setErrorBanner('CSV download runs on live Supabase storage; inspect sample tables here in Sandbox mode.');
      return;
    }
    try {
      const res = await apiFetch(`export?entity=${entity}`, { method: 'GET' });
      if (!res.ok) {
        const errData = (await res.json().catch(() => null)) as { message?: string } | null;
        throw new Error(errData?.message || `Unable to export ${entity} CSV.`);
      }
      const text = await res.text();
      const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dbd-${entity}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : `Unable to export ${entity} CSV.`);
    }
  }

  async function handleDownloadPdf(invoiceId: string, doc: 'invoice' | 'receipt') {
    if (sandboxMode) {
      setErrorBanner('Real PDF generation runs on live server storage.');
      return;
    }
    try {
      const res = await apiFetch(`invoices/pdf?id=${encodeURIComponent(invoiceId)}&doc=${doc}`, {
        method: 'GET',
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => null)) as { message?: string } | null;
        throw new Error(errData?.message || `Unable to download ${doc} PDF.`);
      }
      const blob = await res.blob();
      const cd = res.headers.get('Content-Disposition') || '';
      const match = /filename="([^"]+)"/i.exec(cd);
      const filename = match ? match[1] : `dbd-${doc}-${invoiceId.slice(0, 8)}.pdf`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : `Unable to download ${doc} PDF.`);
    }
  }

  const sectionLabel = NAV_ITEMS.find((n) => n.id === route.section)?.label || 'Overview';

  return (
    <div className="dbd-admin-shell">
      {mobileOpen && (
        <div className="dbd-admin-drawer-backdrop" onClick={() => setMobileOpen(false)} aria-hidden="true" />
      )}

      <aside className={`dbd-admin-sidebar ${mobileOpen ? 'is-open' : ''}`} aria-label="Workspace navigation">
        <div className="dbd-admin-sidebar-top">
          <div className="dbd-admin-brand-row">
            <strong>&lt;D&gt; DBD Studio</strong>
            <button
              type="button"
              className="dbd-admin-mobile-close"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
            >
              <X size={18} />
            </button>
          </div>
          <span className="dbd-admin-brand-sub">Owner Workspace · V1.0</span>
        </div>

        <nav className="dbd-admin-nav">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`dbd-admin-nav-btn ${route.section === item.id ? 'is-active' : ''}`}
              aria-current={route.section === item.id ? 'page' : undefined}
              onClick={() => navigateSection(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="dbd-admin-sidebar-foot">
          <button type="button" className="dbd-admin-foot-btn" onClick={() => onNavigatePublic('/')}>
            <ArrowLeft size={15} aria-hidden="true" /> Public site
          </button>
          <button type="button" className="dbd-admin-foot-btn" onClick={handleLogout}>
            <LogOut size={15} aria-hidden="true" /> {sandboxMode ? 'Exit sandbox' : 'Sign out'}
          </button>
        </div>
      </aside>

      <div className="dbd-admin-main-col">
        <header className="dbd-admin-topbar">
          <div className="dbd-admin-topbar-left">
            <button
              type="button"
              className="dbd-admin-menu-trigger"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div className="dbd-admin-breadcrumb">
              <span>DBD Studio</span>
              <span>/</span>
              <strong>{sectionLabel}</strong>
            </div>
          </div>

          <div className="dbd-admin-topbar-right">
            <label className="dbd-admin-range-select">
              <span className="sr-only">Date range</span>
              <select value={range} onChange={(e) => setRange(e.target.value as DateRangeKey)}>
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
                <option value="90d">Last 90 days</option>
                <option value="all">All time</option>
              </select>
            </label>
            <button
              type="button"
              className="btn btn-blue"
              onClick={() => {
                setInvoiceProjectPreselect(null);
                setNewInvoiceModal(true);
                navigateSection('invoices');
              }}
            >
              <Plus size={15} aria-hidden="true" /> New invoice
            </button>
          </div>
        </header>

        <main className="dbd-admin-content">
          {sandboxMode && (
            <div className="dbd-admin-sandbox-banner" role="status">
              <AlertTriangle size={18} aria-hidden="true" />
              <div>
                <strong>ISOLATED SANDBOX PREVIEW — NOT CONNECTED TO LIVE AUTH OR DATABASE</strong>
                <p>
                  Showing client-only illustrative workspace data. Configure Supabase env vars and run migration{' '}
                  <code>001_dbd_owner_v1.sql</code> for real persistent records.
                </p>
              </div>
            </div>
          )}

          {errorBanner && (
            <div className="field-error dbd-admin-error-banner" style={{ marginBottom: 14 }} role="alert">
              <span>{errorBanner}</span>
              <button
                type="button"
                className="dbd-admin-link-btn"
                onClick={() => setErrorBanner('')}
                aria-label="Dismiss error message"
              >
                Dismiss
              </button>
            </div>
          )}

          {loading && !effectiveOverview ? (
            <div className="dbd-admin-panel">
              <p className="dbd-admin-empty">Loading workspace…</p>
            </div>
          ) : (
            <>
              {route.section === 'overview' && effectiveOverview && (
                <AdminOverview
                  data={effectiveOverview}
                  onNavigate={navigateSection}
                  onOpenNewInvoice={() => {
                    setInvoiceProjectPreselect(null);
                    setNewInvoiceModal(true);
                    navigateSection('invoices');
                  }}
                />
              )}

              {route.section === 'inquiries' && (
                <AdminInquiries
                  inquiries={activeInquiries}
                  onExportCsv={() => void handleExportCsv('inquiries')}
                  onCreateManual={async (payload) => {
                    if (sandboxMode) {
                      const now = new Date().toISOString();
                      const created: AdminInquiry = {
                        id: `sb-inq-${Date.now()}`,
                        reference: `DBD-INQ-SB-${String(sandbox.inquiries.length + 1).padStart(2, '0')}`,
                        source: payload.source,
                        status: 'new',
                        business_name: payload.businessName,
                        contact_name: payload.contactName,
                        contact_info: payload.contactInfo,
                        plan_id: payload.planId,
                        existing_url: null,
                        target_date: null,
                        desired_features: [],
                        brief: payload.brief,
                        owner_notes: payload.ownerNotes,
                        converted_client_id: null,
                        converted_project_id: null,
                        created_at: now,
                        updated_at: now,
                      };
                      setSandbox((prev) => ({
                        ...prev,
                        inquiries: [created, ...prev.inquiries],
                        activity: [
                          {
                            id: `sb-act-${Date.now()}`,
                            actor_email: 'sandbox-preview',
                            action: 'inquiry.manual_created',
                            entity_type: 'inquiry',
                            entity_id: created.reference,
                            summary: `Logged sample inquiry ${created.reference} (${created.business_name})`,
                            created_at: now,
                          },
                          ...prev.activity,
                        ],
                      }));
                      return;
                    }
                    const res = await apiFetch('inquiries', { method: 'POST', body: JSON.stringify(payload) });
                    await readApiJsonOrThrow(res, 'Could not log inquiry.');
                    await loadWorkspaceData();
                  }}
                  onUpdateStatus={async (id, status, ownerNotes) => {
                    if (sandboxMode) {
                      setSandbox((prev) => ({
                        ...prev,
                        inquiries: prev.inquiries.map((i) =>
                          i.id === id ? { ...i, status, owner_notes: ownerNotes, updated_at: new Date().toISOString() } : i,
                        ),
                      }));
                      return;
                    }
                    const res = await apiFetch('inquiries', { method: 'PATCH', body: JSON.stringify({ id, status, ownerNotes }) });
                    await readApiJsonOrThrow(res, 'Could not update inquiry.');
                    await loadWorkspaceData();
                  }}
                  onConvert={async (payload) => {
                    if (sandboxMode) {
                      const target = sandbox.inquiries.find((i) => i.id === payload.inquiryId);
                      if (!target || target.status === 'converted') return;
                      const now = new Date().toISOString();
                      const cli: AdminClient = {
                        id: `sb-cli-${Date.now()}`,
                        business_name: target.business_name,
                        contact_name: target.contact_name,
                        email: payload.clientEmail || (target.contact_info.includes('@') ? target.contact_info : null),
                        phone: target.contact_info.includes('@') ? null : target.contact_info,
                        notes: target.owner_notes,
                      };
                      const prj: AdminProject = {
                        id: `sb-prj-${Date.now()}`,
                        reference: `DBD-PRJ-SB-${String(sandbox.projects.length + 1).padStart(2, '0')}`,
                        inquiry_id: target.id,
                        client_id: cli.id,
                        title: payload.title,
                        stage: payload.stage,
                        approved_quote_kobo: payload.approvedQuoteKobo,
                        currency: 'NGN',
                        scope_summary: payload.scopeSummary,
                        next_action: payload.nextAction,
                        due_date: payload.dueDate || null,
                        mode: 'test',
                        created_at: now,
                        updated_at: now,
                        client: cli,
                        invoiceCount: 0,
                      };
                      setSandbox((prev) => ({
                        ...prev,
                        clients: [cli, ...prev.clients],
                        projects: [prj, ...prev.projects],
                        inquiries: prev.inquiries.map((i) =>
                          i.id === target.id
                            ? {
                                ...i,
                                status: 'converted',
                                converted_client_id: cli.id,
                                converted_project_id: prj.id,
                                convertedProject: prj,
                                convertedClient: cli,
                              }
                            : i,
                        ),
                      }));
                      if (payload.openInvoiceBuilder) {
                        setInvoiceProjectPreselect(prj);
                        setNewInvoiceModal(true);
                        navigateSection('invoices');
                      }
                      return;
                    }
                    const res = await apiFetch('inquiries/convert', { method: 'POST', body: JSON.stringify(payload) });
                    const converted = await readApiJsonOrThrow<{
                      ok?: boolean;
                      client?: AdminClient | null;
                      project?: AdminProject | null;
                    }>(res, 'Could not convert inquiry.');
                    await loadWorkspaceData();
                    if (payload.openInvoiceBuilder && converted.project) {
                      setInvoiceProjectPreselect({
                        ...converted.project,
                        client: converted.client || null,
                      });
                      setNewInvoiceModal(true);
                      navigateSection('invoices');
                    }
                  }}
                  onCreateInvoiceForConverted={(inq) => {
                    if (!inq.convertedProject) return;
                    const cli =
                      inq.convertedClient ||
                      activeClients.find((c) => c.id === inq.convertedProject?.client_id) ||
                      null;
                    setInvoiceProjectPreselect({
                      ...inq.convertedProject,
                      client: cli,
                    });
                    setNewInvoiceModal(true);
                    navigateSection('invoices');
                  }}
                  onRetryNotification={
                    sandboxMode
                      ? undefined
                      : async (inquiryId, confirmNotInInbox) => {
                          const res = await apiFetch('inquiries/retry-notification', {
                            method: 'POST',
                            body: JSON.stringify({ inquiryId, confirmNotInInbox: Boolean(confirmNotInInbox) }),
                          });
                          await readApiJsonOrThrow(res, 'Could not retry inquiry alert email.');
                          await loadWorkspaceData();
                        }
                  }
                />
              )}

              {route.section === 'projects' && (
                <AdminProjects
                  projects={activeProjects}
                  onUpdateProject={async (id, patch) => {
                    if (sandboxMode) {
                      setSandbox((prev) => ({
                        ...prev,
                        projects: prev.projects.map((p) =>
                          p.id === id
                            ? {
                                ...p,
                                stage: patch.stage ?? p.stage,
                                next_action: patch.nextAction ?? p.next_action,
                                due_date: patch.dueDate || p.due_date,
                                approved_quote_kobo: patch.approvedQuoteKobo ?? p.approved_quote_kobo,
                              }
                            : p,
                        ),
                      }));
                      return;
                    }
                    const res = await apiFetch('projects', { method: 'PATCH', body: JSON.stringify({ id, ...patch }) });
                    await readApiJsonOrThrow(res, 'Could not update project.');
                    await loadWorkspaceData();
                  }}
                  onCreateInvoiceForProject={(proj) => {
                    setInvoiceProjectPreselect(proj);
                    setNewInvoiceModal(true);
                    navigateSection('invoices');
                  }}
                />
              )}

              {route.section === 'invoices' && (
                <AdminInvoices
                  invoices={activeInvoices}
                  clients={activeClients}
                  projects={activeProjects}
                  preselectedProject={invoiceProjectPreselect}
                  showNewModal={newInvoiceModal}
                  paystackMode={activeIntegrations.paystackMode}
                  paystackLiveEnabled={activeIntegrations.paystackLiveEnabled}
                  paystackLiveConfigured={activeIntegrations.paystackLiveConfigured}
                  isSandbox={sandboxMode}
                  onOpenNewModal={() => setNewInvoiceModal(true)}
                  onCloseNewModal={() => setNewInvoiceModal(false)}
                  lastCreatedToken={lastTokenNotice}
                  onExportCsv={() => void handleExportCsv('invoices')}
                  onDownloadPdf={handleDownloadPdf}
                  onRetryEmail={
                    sandboxMode
                      ? undefined
                      : async (invoiceId, emailType, options) => {
                          const res = await apiFetch('invoices/retry-email', {
                            method: 'POST',
                            body: JSON.stringify({
                              invoiceId,
                              emailType,
                              clientEmail: options?.clientEmail,
                              confirmNotInInbox: Boolean(options?.confirmNotInInbox),
                            }),
                          });
                          await readApiJsonOrThrow(res, 'Could not send customer billing email.');
                          await loadWorkspaceData();
                        }
                  }
                  onCreateInvoice={async (payload) => {
                    if (sandboxMode) {
                      const cli = payload.newClient
                        ? {
                            id: 'sb-client-' + Date.now(),
                            business_name: payload.newClient.businessName,
                            contact_name: payload.newClient.contactName,
                            email: payload.newClient.email || null,
                            phone: payload.newClient.phone || null,
                            notes: '',
                            created_at: new Date().toISOString(),
                            updated_at: new Date().toISOString(),
                          }
                        : sandbox.clients.find((c) => c.id === payload.clientId) || sandbox.clients[0];
                      if (!cli) throw new Error('Choose a client.');
                      const totalKobo = payload.lineItems.reduce(
                        (s, it) => s + it.quantity * it.unitAmountKobo,
                        0,
                      );
                      const now = new Date().toISOString();
                      const invNum = `DBD-INV-TEST-SB${String(sandbox.invoices.length + 1).padStart(2, '0')}`;
                      const created: AdminInvoice = {
                        id: `sb-inv-${Date.now()}`,
                        invoice_number: invNum,
                        project_id: payload.projectId || null,
                        client_id: cli.id,
                        quote_ref: payload.quoteRef || 'DBD-Q-SAMPLE',
                        payment_stage: payload.paymentStage,
                        stage_label: payload.stageLabel || 'Owner-Approved Test Milestone',
                        currency: 'NGN',
                        amount_due_kobo: totalKobo,
                        amount_paid_kobo: 0,
                        balance_kobo: totalKobo,
                        status: payload.issueImmediately ? 'issued' : 'draft',
                        owner_approved: true,
                        frozen_at: payload.issueImmediately ? now : null,
                        issued_at: payload.issueImmediately ? now : null,
                        due_date: payload.dueDate || null,
                        paystack_request_code: null,
                        hosted_invoice_url: null,
                        mode: payload.mode,
                        note: payload.note,
                        created_at: now,
                        clientName: cli.business_name,
                        client: cli,
                        items: payload.lineItems.map((it, idx) => ({
                          id: `sb-it-${Date.now()}-${idx}`,
                          invoice_id: '',
                          sort_order: idx,
                          name: it.name,
                          description: it.description,
                          quantity: it.quantity,
                          unit_amount_kobo: it.unitAmountKobo,
                          line_total_kobo: it.quantity * it.unitAmountKobo,
                        })),
                      };
                      setSandbox((prev) => ({
                        ...prev,
                        clients: payload.newClient ? [cli, ...prev.clients] : prev.clients,
                        invoices: [created, ...prev.invoices],
                      }));
                      return;
                    }
                    const res = await apiFetch('invoices', { method: 'POST', body: JSON.stringify(payload) });
                    const data = (await res.json().catch(() => null)) as {
                      invoice?: AdminInvoice;
                      customerAccessToken?: string;
                      invoiceEmail?: { deliveryStatus?: string; sanitizedError?: string };
                      message?: string;
                    } | null;
                    if (!res.ok || !data?.invoice) throw new Error(data?.message || 'Unable to save invoice.');
                    if (data?.invoice && data.customerAccessToken) {
                      setLastTokenNotice({
                        invoiceNumber: data.invoice.invoice_number,
                        token: data.customerAccessToken,
                      });
                    }
                    if (data.invoiceEmail?.deliveryStatus === 'failed') {
                      setErrorBanner(
                        `Invoice ${data.invoice.invoice_number} was issued, but the customer email failed: ${data.invoiceEmail.sanitizedError || 'use Retry email or Share.'}`,
                      );
                    }
                    await loadWorkspaceData();
                  }}
                  onInvoiceAction={async (id, action, extra) => {
                    if (sandboxMode) {
                      setSandbox((prev) => ({
                        ...prev,
                        invoices: prev.invoices.map((inv) => {
                          if (inv.id !== id) return inv;
                          if (action === 'issue') return { ...inv, status: 'issued', issued_at: new Date().toISOString() };
                          if (action === 'void') return { ...inv, status: 'void', balance_kobo: 0 };
                          if (action === 'attach_paystack') {
                            return {
                              ...inv,
                              paystack_request_code: extra?.paystackRequestCode || inv.paystack_request_code,
                              hosted_invoice_url: extra?.hostedInvoiceUrl || inv.hosted_invoice_url,
                            };
                          }
                          return inv;
                        }),
                      }));
                      return action === 'issue_token' ? 'sandbox-preview-token' : null;
                    }
                    const res = await apiFetch('invoices', {
                      method: 'PATCH',
                      body: JSON.stringify({ id, action, ...(extra || {}) }),
                    });
                    const data = (await res.json().catch(() => null)) as { customerAccessToken?: string; message?: string } | null;
                    if (!res.ok) throw new Error(data?.message || 'Unable to update invoice.');
                    await loadWorkspaceData();
                    return data?.customerAccessToken || null;
                  }}
                />
              )}

              {route.section === 'payments' && (
                <AdminPayments
                  payments={activePayments}
                  receipts={activeReceipts}
                  reconciliation={effectiveOverview?.reconciliation || null}
                  isSandbox={sandboxMode}
                  onDownloadReceiptPdf={(invoiceId) => handleDownloadPdf(invoiceId, 'receipt')}
                  onExportCsv={() => void handleExportCsv('payments')}
                  onRecordRefund={async (paymentId, refundKobo) => {
                    if (sandboxMode) {
                      setSandbox((prev) => {
                        const target = prev.payments.find((p) => p.id === paymentId);
                        if (!target) return prev;
                        const nextRef = Math.min(target.amount_kobo, target.refunded_kobo + refundKobo);
                        const fully = nextRef === target.amount_kobo;
                        return {
                          ...prev,
                          payments: prev.payments.map((p) =>
                            p.id === paymentId ? { ...p, refunded_kobo: nextRef, status: fully ? 'refunded' : p.status } : p,
                          ),
                          invoices: prev.invoices.map((inv) =>
                            inv.id === target.invoice_id
                              ? {
                                  ...inv,
                                  amount_paid_kobo: inv.amount_due_kobo - nextRef,
                                  balance_kobo: nextRef,
                                  status: fully ? 'refunded' : inv.status,
                                }
                              : inv,
                          ),
                        };
                      });
                      return;
                    }
                    const res = await apiFetch('payments/refund', {
                      method: 'POST',
                      body: JSON.stringify({ paymentId, refundKobo }),
                    });
                    await readApiJsonOrThrow(res, 'Could not record refund adjustment.');
                    await loadWorkspaceData();
                  }}
                />
              )}

              {route.section === 'activity' && <AdminActivityView activity={activeActivity} />}

              {route.section === 'settings' && (
                <AdminSettingsView
                  ownerEmail={ownerEmail}
                  allowlistHints={allowlistHints}
                  integrations={activeIntegrations}
                  isSandbox={sandboxMode}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
