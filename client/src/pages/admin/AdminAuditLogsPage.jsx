import { useState, useEffect } from 'react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { ADMIN_NAV } from './AdminDashboard';
import { api } from '../../services/api';
import { formatDateTime } from '../../utils/format';

export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    api.get('/admin/audit-logs?limit=60').then(({ data }) => setLogs(data.logs || [])).catch(() => {});
  }, []);

  return (
    <DashboardLayout title="Security & Administrative Audit Logs" subtitle="Immutable trail of logins, account provisioning, approvals, billing & overrides" navItems={ADMIN_NAV}>
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-cream-50 text-left uppercase tracking-wider text-slate-500 border-b border-cream-200">
              <tr>
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-5 py-3">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {logs.map((log) => (
                <tr key={log._id} className="hover:bg-cream-50/40">
                  <td className="px-5 py-3 whitespace-nowrap text-slate-500">{formatDateTime(log.createdAt)}</td>
                  <td className="px-4 py-3"><span className="badge bg-brand-50 text-brand-900">{log.action}</span></td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-brand-950">{log.actorEmail || 'SYSTEM'}</p>
                    <p className="text-[10px] text-slate-400">{log.actorRole}</p>
                  </td>
                  <td className="px-5 py-3 text-slate-700">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
}
