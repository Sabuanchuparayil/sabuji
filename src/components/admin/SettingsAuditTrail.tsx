'use client';

import { useEffect, useState } from 'react';
import { notify } from '@/lib/notify';
import { Spinner } from '@/components/ui/Spinner';

interface AuditLog {
  id: string;
  settingKey: string;
  settingGroup: string;
  changeType: string;
  changedBy: string;
  changedByName?: string;
  reason?: string;
  oldValue?: string;
  newValue?: string;
  createdAt: string;
}

interface SettingsAuditTrailProps {
  agencyId: string;
}

const CHANGE_TYPE_COLORS = {
  create: 'bg-green-100 text-green-700 dark:bg-green-900/30',
  update: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30',
  delete: 'bg-red-100 text-red-700 dark:bg-red-900/30',
  test: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30',
};

export function SettingsAuditTrail({ agencyId }: SettingsAuditTrailProps) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    fetchAuditLogs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agencyId]);

  const fetchAuditLogs = async () => {
    try {
      const res = await fetch(`/api/admin/agencies/${agencyId}/audit-logs?limit=50`);
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      setLogs(data.logs || []);
    } catch (error) {
      notify.error('Failed to load audit logs');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="flex justify-center p-8"><Spinner /></div>;

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold mb-2">Settings Audit Trail</h3>
        <p className="text-sm text-slate-600 dark:text-slate-400">All changes to settings are logged here</p>
      </div>

      <div className="space-y-2">
        {logs.length === 0 ? (
          <div className="text-center py-8 text-slate-500">No activity yet</div>
        ) : (
          logs.map((log) => (
            <div
              key={log.id}
              className="border rounded-lg p-3 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
              onClick={() => setExpandedId(expandedId === log.id ? null : log.id)}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`px-2 py-0.5 text-xs rounded font-medium ${CHANGE_TYPE_COLORS[log.changeType as keyof typeof CHANGE_TYPE_COLORS] || 'bg-slate-100'}`}>
                      {log.changeType.toUpperCase()}
                    </span>
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate">
                      {log.settingKey}
                    </span>
                    <span className="text-xs text-slate-500 truncate">
                      {log.settingGroup}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-xs text-slate-600 dark:text-slate-400">
                    <span>Changed by: {log.changedByName || log.changedBy}</span>
                    <span>•</span>
                    <span>{new Date(log.createdAt).toLocaleString()}</span>
                  </div>
                  {log.reason && (
                    <p className="text-xs text-slate-600 mt-1 italic">"{log.reason}"</p>
                  )}
                </div>

                <div className="flex-shrink-0">
                  <svg className={`w-4 h-4 text-slate-400 transition-transform ${expandedId === log.id ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                  </svg>
                </div>
              </div>

              {expandedId === log.id && (
                <div className="mt-3 pt-3 border-t dark:border-slate-700 space-y-2 text-xs">
                  {log.oldValue && (
                    <div>
                      <p className="font-medium text-slate-600 dark:text-slate-400">Old Value:</p>
                      <p className="text-slate-600 dark:text-slate-400 font-mono bg-slate-100 dark:bg-slate-800 p-2 rounded break-all">
                        {log.oldValue === 'null' ? '(empty)' : log.oldValue}
                      </p>
                    </div>
                  )}
                  {log.newValue && (
                    <div>
                      <p className="font-medium text-slate-600 dark:text-slate-400">New Value:</p>
                      <p className="text-slate-600 dark:text-slate-400 font-mono bg-slate-100 dark:bg-slate-800 p-2 rounded break-all">
                        {log.newValue === 'null' ? '(empty)' : log.newValue}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
