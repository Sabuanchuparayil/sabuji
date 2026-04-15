'use client';

import { useState } from 'react';
import { SocialIntegrations } from '@/components/admin/SocialIntegrations';
import { WebhookManagement } from '@/components/admin/WebhookManagement';
import { SettingsAuditTrail } from '@/components/admin/SettingsAuditTrail';
import { Button } from '@/components/ui/button';

interface AdminSettingsTabsProps {
  agencyId: string;
}

const TABS = [
  { id: 'social', label: 'Social Integrations', icon: '🔗' },
  { id: 'webhooks', label: 'Webhooks', icon: '🔔' },
  { id: 'audit', label: 'Audit Trail', icon: '📋' },
];

export function AdminSettingsTabs({ agencyId }: AdminSettingsTabsProps) {
  const [activeTab, setActiveTab] = useState('social');

  return (
    <div className="w-full">
      {/* Tab Navigation */}
      <div className="flex gap-2 mb-6 border-b dark:border-slate-700">
        {TABS.map((tab) => (
          <Button
            key={tab.id}
            variant={activeTab === tab.id ? 'default' : 'ghost'}
            onClick={() => setActiveTab(tab.id)}
            className="flex items-center gap-2"
          >
            <span>{tab.icon}</span>
            {tab.label}
          </Button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === 'social' && <SocialIntegrations agencyId={agencyId} />}
        {activeTab === 'webhooks' && <WebhookManagement agencyId={agencyId} />}
        {activeTab === 'audit' && <SettingsAuditTrail agencyId={agencyId} />}
      </div>
    </div>
  );
}
