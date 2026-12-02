import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Users, ScrollText, KeyRound, Database, Server } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { safeGet, formatValue } from '../lib/http';
import { Card, CardHeader, DataState, EmptyState, PageHeader, DataTable } from '../components/ui';

const ROLES = [
  { role: 'Admin', scope: 'Workspace, providers, users, billing, audit' },
  { role: 'Analyst', scope: 'Runs, modules, evidence, reports' },
  { role: 'Executive', scope: 'Overview, deltas, reports, action status' },
  { role: 'Legal / Compliance', scope: 'Risk, disclosure, audit exports' },
  { role: 'Client Viewer', scope: 'Read-only branded deliverables' },
];

export default function Admin() {
  const { meta, selectedBrand, notify } = useApp();
  const [plans, setPlans] = useState<any>(null);
  const [tenant, setTenant] = useState<any>(null);

  useEffect(() => {
    let live = true;
    Promise.all([safeGet<any>('/billing/plans'), safeGet<any>('/billing/tenant')]).then(([p, t]) => {
      if (live) { setPlans(p); setTenant(t); }
    });
    return () => { live = false; };
  }, []);

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title={<>Admin &amp; <span className="gradient-text">governance</span></>}
        subtitle="Security posture, roles, audit principles and tenant configuration. Unwired controls are explicitly marked, never faked."
        actions={<button type="button" className="btn btn-ghost" onClick={() => notify('Audit posture is read-only in this deployment. Configure auth server-side to enforce RBAC.', 'info')}><ScrollText size={15} /> Export audit posture</button>}
      />

      {!selectedBrand && <EmptyState title="No active brand" message="Workspace administration is available, but brand-scoped policy requires a selected brand." action={<Link to="/run" className="btn btn-primary">Add a brand</Link>} />}

      <div className="overview-grid">
        <Card>
          <CardHeader title="Security posture" subtitle="Current deployment truth" icon={ShieldCheck} />
          <div className="metric-tiles">
            <div className="v-metric-tile"><span>Auth enforcement</span><strong>Server-side flag</strong></div>
            <div className="v-metric-tile"><span>Secret storage</span><strong>Environment only</strong></div>
            <div className="v-metric-tile"><span>Product version</span><strong>{meta.version}</strong></div>
            <div className="v-metric-tile"><span>Routers</span><strong>{meta.routers}</strong></div>
          </div>
          <p className="v-muted" style={{ marginTop: 12 }}>Set `REQUIRE_AUTH=true`, a strong `SECRET_KEY`, and restricted `FRONTEND_ORIGINS` in production. API keys must never reach the browser.</p>
        </Card>

        <Card>
          <CardHeader title="RBAC model" subtitle="Roles mapped to least privilege" icon={Users} />
          <DataTable columns={['Role', 'Scope']} rows={ROLES.map((r) => [<strong key={r.role}>{r.role}</strong>, r.scope])} />
        </Card>
      </div>

      <div className="overview-grid">
        <Card>
          <CardHeader title="Tenant & plan" subtitle="Live billing contract" icon={Database} />
          {!plans && !tenant ? <DataState status="unavailable" message="Billing endpoints did not return data." /> : (
            <>
              <p className="v-muted">Plan: <strong>{formatValue(tenant?.plan || tenant?.tier || plans?.default || 'Standard')}</strong></p>
              <p className="v-muted">Tenant: {formatValue(tenant?.name || tenant?.workspace || 'Default workspace')}</p>
              {plans?.plans && <pre className="v-code">{JSON.stringify(plans.plans, null, 2)}</pre>}
            </>
          )}
        </Card>

        <Card>
          <CardHeader title="Audit & retention" subtitle="What is logged, what is not" icon={Server} />
          <ul className="plain-list">
            <li>Runs store config hash, provider chain, module statuses and artifacts.</li>
            <li>Evidence links are preserved with every module finding.</li>
            <li>Provider failures and unavailable states are logged, not masked.</li>
            <li>Set retention and PII policy in deployment config before handling client data.</li>
          </ul>
          <div className="quick-actions">
            <Link className="quick-action" to="/runs">Inspect run history</Link>
            <Link className="quick-action" to="/integrations">Provider health</Link>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Governance checklist" subtitle="Release gates for enterprise use" icon={KeyRound} />
        <div className="checklist">
          {[
            'Strong SECRET_KEY configured',
            'REQUIRE_AUTH enabled',
            'CORS locked to known origins',
            'SSO / SAML / OIDC configured server-side',
            'API key vault and rotation policy',
            'Audit log retention defined',
            'PII redaction rules reviewed',
            'Legal / FTC disclosure review completed',
          ].map((item) => (
            <label key={item} className="checklist-row">
              <input type="checkbox" />
              <span>{item}</span>
            </label>
          ))}
        </div>
        <p className="v-muted">These checkboxes are a local readiness aid. They do not claim server-side enforcement.</p>
      </Card>
    </>
  );
}
