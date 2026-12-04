import { useState } from 'react';
import { FilePlus2, Search } from 'lucide-react';
import { formatLagosDate, formatNgnFromKobo, type AdminProject } from './adminTypes';

const STAGES: AdminProject['stage'][] = ['agreed', 'in_progress', 'review', 'completed', 'on_hold', 'cancelled'];

export function AdminProjects({
  projects,
  onUpdateProject,
  onCreateInvoiceForProject,
}: {
  projects: AdminProject[];
  onUpdateProject: (id: string, patch: { stage?: AdminProject['stage']; nextAction?: string; dueDate?: string; approvedQuoteKobo?: number }) => Promise<void>;
  onCreateInvoiceForProject: (project: AdminProject) => void;
}) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<AdminProject | null>(null);
  const [stage, setStage] = useState<AdminProject['stage']>('agreed');
  const [nextAction, setNextAction] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [quoteNaira, setQuoteNaira] = useState('0');
  const [busy, setBusy] = useState(false);

  const visible = projects.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${p.reference} ${p.title} ${p.client?.business_name || ''} ${p.stage}`.toLowerCase().includes(q);
  });

  function openEdit(proj: AdminProject) {
    setEditing(proj);
    setStage(proj.stage);
    setNextAction(proj.next_action || '');
    setDueDate(proj.due_date || '');
    setQuoteNaira(String(Math.round(proj.approved_quote_kobo / 100)));
  }

  return (
    <div className="dbd-admin-stack">
      <section className="dbd-admin-panel">
        <div className="dbd-admin-panel-head">
          <div>
            <h2>Clients &amp; Projects</h2>
            <p>Manage owner-approved build scopes, project delivery stages, and quote amounts.</p>
          </div>
        </div>

        <div className="dbd-admin-filters">
          <label className="dbd-admin-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search project ref, client, stage..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        </div>

        {visible.length === 0 ? (
          <p className="dbd-admin-empty">No projects converted yet. Convert an inquiry first to track builds here.</p>
        ) : (
          <div className="dbd-admin-table-wrap">
            <table className="dbd-admin-table">
              <thead>
                <tr>
                  <th>Project / Client</th>
                  <th>Approved Quote</th>
                  <th>Stage</th>
                  <th>Next Action</th>
                  <th>Due</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.title}</strong>
                      <small>
                        {p.reference} · {p.client?.business_name || 'Client'}
                      </small>
                    </td>
                    <td className="dbd-admin-tabular">{formatNgnFromKobo(p.approved_quote_kobo)}</td>
                    <td>
                      <span className={`dbd-admin-status is-${p.stage}`}>{p.stage.replace('_', ' ')}</span>
                    </td>
                    <td>{p.next_action || '—'}</td>
                    <td>{p.due_date ? formatLagosDate(p.due_date) : '—'}</td>
                    <td>
                      <div className="dbd-admin-table-actions">
                        <button type="button" className="dbd-admin-link-btn" onClick={() => openEdit(p)}>
                          Update
                        </button>
                        <button type="button" className="dbd-admin-link-btn" onClick={() => onCreateInvoiceForProject(p)}>
                          <FilePlus2 size={13} aria-hidden="true" /> Invoice
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing && (
        <div className="dbd-admin-modal-backdrop" role="dialog" aria-modal="true" aria-label={`Edit ${editing.reference}`}>
          <div className="dbd-admin-modal">
            <div className="dbd-admin-panel-head">
              <div>
                <h3>{editing.title}</h3>
                <p>{editing.reference}</p>
              </div>
              <button type="button" className="dbd-admin-close" onClick={() => setEditing(null)}>
                Close
              </button>
            </div>
            <div className="dbd-admin-form-grid">
              <label>
                Delivery stage
                <select value={stage} onChange={(e) => setStage(e.target.value as AdminProject['stage'])}>
                  {STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Approved quote total (₦ NGN)
                <input
                  type="number"
                  min={0}
                  step="100"
                  value={quoteNaira}
                  onChange={(e) => setQuoteNaira(e.target.value)}
                />
              </label>
              <label>
                Next action
                <input value={nextAction} onChange={(e) => setNextAction(e.target.value)} maxLength={240} />
              </label>
              <label>
                Due date
                <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </label>
              <button
                type="button"
                className="btn btn-blue"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onUpdateProject(editing.id, {
                      stage,
                      nextAction,
                      dueDate,
                      approvedQuoteKobo: Math.round((Number(quoteNaira) || 0) * 100),
                    });
                    setEditing(null);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Save project changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
