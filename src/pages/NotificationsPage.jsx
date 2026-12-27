import React, { useState } from 'react';
import { Bell, CheckCheck, AlertTriangle, Droplets, Database, Award, Info } from 'lucide-react';
import { Card, Button, Badge, EmptyState } from '../components/ui/Primitives.jsx';
import { timeAgo } from '../lib/utils.js';

const CATEGORY_META = {
  emergency: { label: 'Emergency', icon: AlertTriangle, color: 'bg-crimson-50 text-crimson-600', badge: 'bg-crimson-50 text-crimson-700 border-crimson-200' },
  request: { label: 'Request', icon: Droplets, color: 'bg-blue-50 text-blue-600', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  inventory: { label: 'Inventory', icon: Database, color: 'bg-amber-50 text-amber-600', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
  donation: { label: 'Donation', icon: Award, color: 'bg-sage-50 text-sage-600', badge: 'bg-sage-50 text-sage-700 border-sage-100' },
  info: { label: 'System', icon: Info, color: 'bg-slate-100 text-slate-600', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
};

export function NotificationsPage({ notifications = [], onMarkRead, onMarkAllRead, onNavigate }) {
  const [filter, setFilter] = useState('all');

  const filtered = notifications.filter((n) => {
    if (filter === 'unread') return !n.is_read;
    if (filter !== 'all') return n.category === filter;
    return true;
  });

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-ink tracking-tight">Notifications</h1>
          <p className="text-sm text-ink-muted mt-0.5">
            {unreadCount} unread alert(s) covering emergencies, requests, inventory, and certificates.
          </p>
        </div>
        {unreadCount > 0 && (
          <Button variant="secondary" icon={CheckCheck} onClick={onMarkAllRead}>
            Mark All Read
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: 'All' },
          { id: 'unread', label: `Unread (${unreadCount})` },
          { id: 'emergency', label: 'Emergency' },
          { id: 'request', label: 'Requests' },
          { id: 'inventory', label: 'Inventory' },
          { id: 'donation', label: 'Donations' },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`h-8 px-3.5 rounded-lg text-xs font-semibold border transition-all ${
              filter === f.id
                ? 'bg-ink text-white border-ink'
                : 'bg-white text-ink-secondary border-surface-border hover:bg-surface'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState icon={Bell} title="You’re all caught up" description="No notifications match this filter right now." />
        </Card>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((n) => {
            const meta = CATEGORY_META[n.category] || CATEGORY_META.info;
            const Icon = meta.icon;
            return (
              <Card
                key={n.id}
                onClick={() => {
                  if (!n.is_read) onMarkRead?.(n.id);
                  if (n.link_tab) onNavigate?.(n.link_tab);
                }}
                className={`p-4 flex items-start gap-3.5 cursor-pointer transition-all hover:shadow-card-hover ${
                  !n.is_read ? 'border-crimson-200 bg-crimson-50/25' : ''
                }`}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${meta.color}`}>
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-ink">{n.title}</span>
                      {!n.is_read && <span className="w-2 h-2 rounded-full bg-crimson-600" />}
                    </div>
                    <span className="text-[11px] text-ink-subtle">{timeAgo(n.created_at)}</span>
                  </div>
                  <p className="text-xs sm:text-[13px] text-ink-secondary mt-1">{n.message}</p>
                  <div className="mt-2">
                    <Badge className={`${meta.badge} text-[10px] px-2 py-0`}>{meta.label}</Badge>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
