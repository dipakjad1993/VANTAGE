import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Users, ScrollText, KeyRound, Database, Server } from 'lucide-react';
import { ADMIN_ROLES, PROVENANCE_COPY } from '../config/app';
import { useApp } from '../context/AppContext';
import { safeGet, formatValue } from '../lib/http';
import { Badge, Card, CardHeader, CopyButton, DataState, DataTable, EmptyState, PageHeader } from '../components/ui';

type Posture = {
  auth_required: boolean;
  secret_is_default: boolean;
  cors_origins: string[];
  credential_vault_configured: boolean;
  product_version: string;
  retrieved_at: string;
};

const CHECKLIST_KEY = 'vantage-governance-checklist';
const CHECKLIST_ITEMS = [
  'Strong SECRET_KEY configured',
  'REQUIRE_AUTH enabled',
  'CORS locked to known origins',
  'SSO / SAML / OIDC configured server-side',
  'API key vault and rotation policy',
  'Audit log retention defined',
  'PII redaction rules reviewed',
  'Legal / FTC disclosure review completed',
];

function readChecklist(): Record<string, boolean> {
  try {
    return JSON.parse(window.localStorage.getItem(CHECKLIST_KEY) || '{}') as Record<string, boolean>;
  } catch {
    return {};
  }
}

export default function Admin() {
  const { meta, selectedBrand, notify } = useApp();
  const [plans, setPlans] = useState<any>(null);
  const [tenant, setTenant] = useState<any>(null);
  const [posture, setPosture] = useState<Posture | null>(null);
  const [audit, setAudit] = useState<any[] | null>(null);
  const [checklist, setChecklist] = useState<Record<string, boolean>>(readChecklist);

  useEffect(() => {
    let live = true;
    Promise.all([
      safeGet<any>('/billing/plans'),
      safeGet<any>('/billing/tenant'),
      safeGet<Posture>('/admin/posture'),
      safeGet<any>('/enterprise/audit-log?limit=25'),
    ]).then(([p, t, s, a]) => {
      if (live) { setPlans(p); setTenant(t); setPosture(s); setAudit(Array.isArray(a?.events) ? a.events : null); }
    });
    return () => { live = false; };
  }, []);

  const toggleItem = (item: string, checked: boolean) => {
    const next = { ...checklist, [item]: checked };
    setChecklist(next);
    try {
      window.localStorage.setItem(CHECKLIST_KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable */
    }
  };

  const exportPosture = () => {
    const payload = {
      exported_at: new Date().toISOString(),
      product: meta.name,
      version: meta.version,
      server_posture: posture || { status: 'unavailable' },
      roles: ADMIN_ROLES,
      checklist,
      policy: PROVENANCE_COPY,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `vantage-governance-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    notify('Audit posture exported from the values shown on this page.', 'success');
  };

  const plan = tenant?.plan || tenant?.tier || plans?.default;
  const checkedCount = CHECKLIST_ITEMS.filter((item) => checklist[item]).length;

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title={<>Admin &amp; <span className="gradient-text">governance</span></>}
        subtitle="Deployment posture, roles, audit principles and tenant configuration. Unknown values are shown as unavailable."
        actions={<button type="button" className="btn btn-ghost" onClick={exportPosture}><ScrollText size={15} /> Export audit posture</button>}
      />

      {!selectedBrand && <EmptyState title="No active brand" message="Workspace administration is available, but brand-scoped policy requires a selected brand." action={<Link to="/run" className="btn btn-primary">Add a brand</Link>} />}

      <div className="overview-grid">
        <Card>
          <CardHeader title="Security posture" subtitle={posture ? `Read live at ${String(posture.retrieved_at).slice(0, 19).replace('T', ' ')}` : 'Server posture unavailable'} icon={ShieldCheck} />
          {posture ? (
            <>
              <div className="metric-tiles">
                <div className="v-metric-tile"><span>Auth enforcement</span><strong>{posture.auth_required ? 'Enabled' : 'Disabled'}</strong></div>
                <div className="v-metric-tile"><span>Default secret</span><strong>{posture.secret_is_default ? 'In use' : 'Replaced'}</strong></div>
                <div className="v-metric-tile"><span>CORS origins</span><strong>{posture.cors_origins.length}</strong></div>
                <div className="v-metric-tile"><span>Vault key</span><strong>{posture.credential_vault_configured ? 'Configured' : 'Missing'}</strong></div>
              </div>
              <p className="v-muted" style={{ marginTop: 12 }}>
                {posture.auth_required && !posture.secret_is_default ? 'Auth is enforced with a custom secret.' : 'This deployment is not production-hardened. Enforce auth, replace the secret and restrict origins before client data is handled.'}
              </p>
              <CopyButton text={JSON.stringify(posture, null, 2)} label="Copy posture JSON" />
            </>
          ) : <DataState status="unavailable" title="Posture endpoint unavailable" message="GET /api/v1/admin/posture did not respond. No assumptions are shown." requires="Backend API reachable" />}
        </Card>

        <Card>
          <CardHeader title="RBAC model" subtitle="Server roles mapped to least privilege" icon={Users} />
          <DataTable
            columns={['Role', 'Scope']}
            rows={ADMIN_ROLES.map((role) => [<strong key={role.key}>{role.label}</strong>, role.description])}
          />
        </Card>
      </div>

      <div className="overview-grid">
        <Card>
          <CardHeader title="Tenant & plan" subtitle="Live billing contract" icon={Database} />
          {plan ? (
            <>
              <p className="v-muted">Plan: <strong>{formatValue(plan)}</strong></p>
              <p className="v-muted">Tenant: {formatValue(tenant?.name || tenant?.workspace || tenant?.tenant)}</p>
              {plans?.plans && <pre className="v-code">{JSON.stringify(plans.plans, null, 2)}</pre>}
            </>
          ) : <DataState status="unavailable" title="No plan returned by billing" message="The billing API did not return a plan. No fallback plan is presented as measured." requires="GET /api/v1/billing/plans" />}
        </Card>

        <Card>
          <CardHeader title="Audit & retention" subtitle="What is logged, what is not" icon={Server} />
          <ul className="plain-list">
            <li>Runs store config hash, provider chain, module statuses and artifacts.</li>
            <li>Evidence links are preserved with every module finding.</li>
            <li>Provider failures and unavailable states are logged, not masked.</li>
            <li>Retention and PII policy are deployment decisions, not UI settings.</li>
          </ul>
          <Badge tone="good">Evidence-linked claims</Badge>
        </Card>
      </div>

      <Card>
        <CardHeader title="Audit log" subtitle="Newest first · read from /api/v1/enterprise/audit-log" icon={ScrollText} />
        {audit === null ? (
          <DataState status="unavailable" title="Audit log unavailable" message="The enterprise audit endpoint did not return events. Nothing is fabricated." requires="GET /api/v1/enterprise/audit-log" />
        ) : audit.length === 0 ? (
          <p className="v-muted">No audit events recorded yet. Actions, exports and governance writes append here.</p>
        ) : (
          <DataTable
            columns={['When', 'Event', 'Detail']}
            rows={audit.map((event, index) => [
              <span key={`t-${index}`} className="v-muted">{String(event?.at || '').replace('T', ' ').slice(0, 19) || '—'}</span>,
              <strong key={`e-${index}`}>{String(event?.event || 'unknown')}</strong>,
              <code key={`d-${index}`} className="v-muted">{JSON.stringify(event?.detail ?? {}).slice(0, 120)}</code>,
            ])}
          />
        )}
      </Card>

      <Card>
        <CardHeader
          title="Governance checklist"
          subtitle={`${checkedCount}/${CHECKLIST_ITEMS.length} confirmed in this browser — not server enforcement`}
          icon={KeyRound}
        />
        <div className="checklist">
          {CHECKLIST_ITEMS.map((item) => (
            <label key={item} className="checklist-row">
              <input type="checkbox" checked={Boolean(checklist[item])} onChange={(event) => toggleItem(item, event.target.checked)} />
              <span>{item}</span>
            </label>
          ))}
        </div>
        <p className="v-muted">This checklist is a local readiness aid and persists in this browser. It never claims server-side enforcement.</p>
      </Card>
    </>
  );
}
