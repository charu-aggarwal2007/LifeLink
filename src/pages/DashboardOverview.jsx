import React, { useEffect, useState, useCallback } from 'react';
import {
  Users,
  Droplets,
  Database,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Plus,
  Search,
  MapPin,
  Clock,
  Heart,
  Check,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { Card, Button, Badge, BloodGroupPill, Skeleton, AnimatedNumber } from '../components/ui/Primitives.jsx';
import { api } from '../lib/api.js';
import { EMERGENCY_META, REQUEST_STATUS_META } from '../lib/constants.js';
import { formatDate } from '../lib/utils.js';
import { useToast } from '../components/ui/Toast.jsx';

export function DashboardOverview({ user, onNavigate, onOpenWizard, onUserUpdate }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const res = await api.get('/dashboard/overview');
      setData(res);
    } catch (err) {
      toast.error('Failed to load dashboard', err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function toggleAvailability() {
    if (!user) return;
    const next = user.availability === 'available' ? 'unavailable' : 'available';
    setToggling(true);
    try {
      const res = await api.put('/users/profile', { availability: next });
      onUserUpdate?.(res.user);
      toast.success('Availability updated', `You are now marked as ${next}.`);
      loadOverview();
    } catch (err) {
      toast.error('Update failed', err.message);
    } finally {
      setToggling(false);
    }
  }

  async function respondToRequest(requestId, response) {
    try {
      await api.post(`/requests/${requestId}/respond`, { response });
      toast.success(
        response === 'accepted' ? 'Request accepted' : 'Request declined',
        response === 'accepted'
          ? 'The patient and admin have been notified.'
          : 'We recorded your response.'
      );
      loadOverview();
    } catch (err) {
      toast.error('Action failed', err.message);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-16 w-full" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <Skeleton className="h-80 xl:col-span-7" />
          <Skeleton className="h-80 xl:col-span-5" />
        </div>
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const firstName = (() => {
    const parts = (user?.name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'there';
    if (['Dr.', 'Mr.', 'Ms.', 'Mrs.', 'Prof.'].includes(parts[0]) && parts[1]) {
      return `${parts[0]} ${parts[1]}`;
    }
    return parts[0];
  })();

  const statCards = [
    {
      label: 'Available Blood Units',
      value: kpis.total_units_available || 0,
      sub: `${kpis.partner_banks || 0} partner blood banks`,
      icon: Database,
      accent: 'bg-crimson-50 text-crimson-600',
    },
    {
      label: 'Registered Donors',
      value: kpis.total_donors || 0,
      sub: `${kpis.available_donors || 0} currently available`,
      icon: Users,
      accent: 'bg-sage-50 text-sage-600',
    },
    {
      label: 'Active Blood Requests',
      value: kpis.total_requests || 0,
      sub: `${kpis.pending_requests || 0} pending review`,
      icon: Droplets,
      accent: 'bg-amber-50 text-amber-600',
    },
    {
      label: user?.role === 'donor' ? 'My Completed Donations' : 'Completed Donations',
      value: user?.role === 'donor' ? kpis.my_donations || 0 : kpis.completed_donations || 0,
      sub: user?.role === 'donor' ? 'View digital certificates' : 'Verified transfusions',
      icon: CheckCircle2,
      accent: 'bg-blue-50 text-blue-600',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Personalized Greeting Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-ink tracking-tight">
            Good afternoon, {firstName}
          </h1>
          <p className="text-sm text-ink-muted mt-0.5">
            {user?.role === 'admin' && 'Here is your real-time LifeLink network overview and alert queue.'}
            {user?.role === 'donor' && `Blood Group ${user?.blood_group || '—'} • ${user?.city || 'Network'} donor workspace.`}
            {user?.role === 'patient' && 'Search verified blood banks, manage requests, and track live donor matches.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {user?.role === 'donor' && (
            <button
              onClick={toggleAvailability}
              disabled={toggling}
              className={`h-10 px-4 rounded-xl border text-[13px] font-semibold inline-flex items-center gap-2 transition-all ${
                user?.availability === 'available'
                  ? 'bg-sage-50 border-sage-100 text-sage-700 hover:bg-sage-100'
                  : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  user?.availability === 'available' ? 'bg-sage-600' : 'bg-slate-400'
                }`}
              />
              {user?.availability === 'available' ? 'Available to Donate' : 'Unavailable'}
            </button>
          )}
          <Button variant="secondary" icon={Search} onClick={() => onNavigate('find')}>
            Find Blood
          </Button>
          <Button icon={Plus} onClick={onOpenWizard}>
            New Request
          </Button>
        </div>
      </div>

      {/* Critical Stock / Expiry Alerts */}
      {data?.alerts?.length > 0 && (
        <div className="bg-crimson-50/80 border border-crimson-200/80 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-crimson-600 shrink-0 mt-0.5 sm:mt-0" />
            <div className="text-xs sm:text-[13px] text-crimson-800 font-medium">
              <strong className="font-bold">{data.alerts.length} Active Alert(s):</strong>{' '}
              {data.alerts[0].message}
            </div>
          </div>
          <Button
            size="xs"
            variant="soft"
            onClick={() => onNavigate('inventory')}
            className="bg-white border border-crimson-200 shrink-0"
          >
            Inspect Inventory
          </Button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label} hover className="p-5 flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-ink-muted">{s.label}</div>
                <div className="text-3xl font-extrabold text-ink tracking-tight mt-2">
                  <AnimatedNumber value={s.value} />
                </div>
                <div className="text-[11.5px] font-medium text-ink-subtle mt-1.5">{s.sub}</div>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${s.accent}`}>
                <Icon className="w-5 h-5" />
              </div>
            </Card>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Donation Activity Area Chart */}
        <Card className="xl:col-span-7 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-[15px] font-bold text-ink">Donation & Request Activity</h2>
              <p className="text-xs text-ink-muted mt-0.5">6-month trend across the LifeLink network</p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-semibold text-ink-muted">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-crimson-600" /> Donations</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-sage-600" /> Fulfilled</span>
            </div>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.monthly_activity || []} margin={{ top: 5, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="bcRedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#C62838" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#C62838" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="bcGreenFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1F7A52" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#1F7A52" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEFF3" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#7B8190' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#7B8190' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E6E8EC',
                    boxShadow: '0 8px 24px rgba(16,24,40,0.08)',
                    fontSize: '12px',
                  }}
                />
                <Area type="monotone" dataKey="donations" name="Donations" stroke="#C62838" strokeWidth={2.5} fill="url(#bcRedFill)" />
                <Area type="monotone" dataKey="fulfilled" name="Fulfilled" stroke="#1F7A52" strokeWidth={2} fill="url(#bcGreenFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Blood Availability Bar Chart */}
        <Card className="xl:col-span-5 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-[15px] font-bold text-ink">Blood Group Stock</h2>
              <p className="text-xs text-ink-muted mt-0.5">Active verified units by group</p>
            </div>
            <button
              onClick={() => onNavigate('inventory')}
              className="text-xs font-semibold text-crimson-600 hover:text-crimson-700 inline-flex items-center gap-1"
            >
              Details <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.inventory_summary || []} margin={{ top: 5, right: 6, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEFF3" vertical={false} />
                <XAxis dataKey="blood_group" tick={{ fontSize: 12, fill: '#202124', fontWeight: 600 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#7B8190' }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: '#F8F9FB' }}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E6E8EC',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="units" name="Units" radius={[8, 8, 0, 0]} maxBarSize={36}>
                  {(data?.inventory_summary || []).map((entry) => (
                    <Cell
                      key={entry.blood_group}
                      fill={
                        entry.stock_status === 'critical'
                          ? '#C62838'
                          : entry.stock_status === 'low'
                            ? '#D97706'
                            : '#1F7A52'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Donor Nearby Matches Section (only for Donor role) */}
      {user?.role === 'donor' && data?.my_matches?.length > 0 && (
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-crimson-50 text-crimson-600 flex items-center justify-center">
                <Heart className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-[15px] font-bold text-ink">Nearby Matching Requests</h2>
                <p className="text-xs text-ink-muted">Accept a request to notify the patient and hospital immediately</p>
              </div>
            </div>
            <button onClick={() => onNavigate('requests')} className="text-xs font-semibold text-crimson-600 hover:underline">
              View all
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {data.my_matches.slice(0, 4).map((r) => (
              <div key={r.id} className="rounded-xl border border-surface-border bg-surface/60 p-4 flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <BloodGroupPill group={r.blood_group} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-ink truncate">{r.patient_name}</div>
                      <div className="text-xs text-ink-muted truncate flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3" /> {r.hospital_name}, {r.city}
                      </div>
                    </div>
                  </div>
                  <Badge dot dotClass={EMERGENCY_META[r.emergency_level].dotClass} className={EMERGENCY_META[r.emergency_level].badgeClass}>
                    {EMERGENCY_META[r.emergency_level].label}
                  </Badge>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-surface-border/80">
                  <span className="text-xs text-ink-secondary font-medium">
                    {r.units} unit(s) • Due {formatDate(r.required_date)}
                  </span>
                  {r.my_response ? (
                    <Badge className={r.my_response === 'accepted' ? 'bg-sage-50 text-sage-700 border-sage-100' : 'bg-slate-100 text-slate-600 border-slate-200'}>
                      {r.my_response === 'accepted' ? 'Accepted' : 'Declined'}
                    </Badge>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <Button size="xs" variant="success" icon={Check} onClick={() => respondToRequest(r.id, 'accepted')}>
                        Accept
                      </Button>
                      <Button size="xs" variant="secondary" icon={X} onClick={() => respondToRequest(r.id, 'rejected')}>
                        Decline
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Recent Requests Table + Emergency Spotlight */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-8 overflow-hidden">
          <div className="px-5 py-4 border-b border-surface-border flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-bold text-ink">Recent Blood Requests</h2>
              <p className="text-xs text-ink-muted">Live status across patient and hospital submissions</p>
            </div>
            <button
              onClick={() => onNavigate('requests')}
              className="text-xs font-semibold text-crimson-600 hover:text-crimson-700 inline-flex items-center gap-1"
            >
              Manage all <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface/80 text-left text-[11px] font-semibold uppercase tracking-wider text-ink-muted border-b border-surface-border">
                  <th className="py-3 px-5">Patient</th>
                  <th className="py-3 px-3">Group</th>
                  <th className="py-3 px-3">Hospital</th>
                  <th className="py-3 px-3">Urgency</th>
                  <th className="py-3 px-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {(data?.recent_requests || []).map((r) => (
                  <tr key={r.id} className="hover:bg-surface/60 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-ink">{r.patient_name}</div>
                      <div className="text-[11px] text-ink-muted font-mono">{r.request_code}</div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-lg bg-crimson-50 text-crimson-700 font-bold text-xs">
                        {r.blood_group} • {r.units}u
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="text-[13px] text-ink truncate max-w-[190px]">{r.hospital_name}</div>
                      <div className="text-[11px] text-ink-muted">{r.city}</div>
                    </td>
                    <td className="py-3.5 px-3">
                      <Badge dot dotClass={EMERGENCY_META[r.emergency_level].dotClass} className={EMERGENCY_META[r.emergency_level].badgeClass}>
                        {EMERGENCY_META[r.emergency_level].label}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <Badge className={REQUEST_STATUS_META[r.status].badgeClass}>
                        {REQUEST_STATUS_META[r.status].label}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Emergency Requests Spotlight */}
        <Card className="xl:col-span-4 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[15px] font-bold text-ink flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-crimson-600 animate-pulse" />
              Emergency Queue
            </h2>
            <span className="text-xs font-semibold text-crimson-600">
              {data?.emergency_requests?.length || 0} active
            </span>
          </div>
          <div className="space-y-3 flex-1">
            {(data?.emergency_requests || []).map((r) => (
              <div key={r.id} className="rounded-xl border border-surface-border p-3.5 bg-surface/50 hover:bg-white transition-colors">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <BloodGroupPill group={r.blood_group} size="sm" />
                    <div>
                      <div className="text-xs font-bold text-ink">{r.patient_name}</div>
                      <div className="text-[11px] text-ink-muted">{r.city} • {r.units} unit(s)</div>
                    </div>
                  </div>
                  <Badge className={EMERGENCY_META[r.emergency_level].badgeClass + ' text-[10px]'}>
                    {EMERGENCY_META[r.emergency_level].label}
                  </Badge>
                </div>
                <div className="mt-2.5 flex items-center justify-between text-[11px] text-ink-muted">
                  <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {formatDate(r.required_date)}</span>
                  <span className="truncate max-w-[140px]">{r.hospital_name}</span>
                </div>
              </div>
            ))}
          </div>
          <Button variant="soft" className="w-full mt-4" onClick={onOpenWizard} icon={Plus}>
            Submit Emergency Request
          </Button>
        </Card>
      </div>
    </div>
  );
}
