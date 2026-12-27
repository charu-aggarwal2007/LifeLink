import React, { useEffect, useState, useCallback } from 'react';
import {
  AlertTriangle,
  Plus,
  Trash2,
  CalendarClock,
  Clock,
  CheckCircle2,
  Package,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { Card, Button, Badge, Modal, Input, Select, Skeleton } from '../components/ui/Primitives.jsx';
import { api } from '../lib/api.js';
import { BLOOD_GROUPS, STOCK_STATUS_META } from '../lib/constants.js';
import { formatDate, timeAgo } from '../lib/utils.js';
import { useToast } from '../components/ui/Toast.jsx';

export function InventoryPage({ user }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [addOpen, setAddOpen] = useState(false);

  const [form, setForm] = useState({
    hospital_id: '',
    blood_group: 'O+',
    units: '10',
    batch_code: '',
    collection_date: new Date().toISOString().slice(0, 10),
    expiry_date: new Date(Date.now() + 35 * 86400000).toISOString().slice(0, 10),
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [inv, hosp] = await Promise.all([api.get('/inventory'), api.get('/hospitals')]);
      setData(inv);
      setHospitals(hosp.hospitals || []);
      if (!form.hospital_id && hosp.hospitals?.[0]) {
        setForm((prev) => ({ ...prev, hospital_id: String(hosp.hospitals[0].id) }));
      }
    } catch (err) {
      toast.error('Failed to load inventory', err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAddBatch(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/inventory', {
        ...form,
        hospital_id: Number(form.hospital_id),
        units: Number(form.units),
      });
      toast.success('Batch added', `${form.units} units of ${form.blood_group} recorded.`);
      setAddOpen(false);
      setForm((prev) => ({ ...prev, batch_code: '', notes: '' }));
      load();
    } catch (err) {
      toast.error('Could not add batch', err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteBatch(id) {
    try {
      await api.delete(`/inventory/${id}`);
      toast.success('Batch removed', 'Inventory updated.');
      load();
    } catch (err) {
      toast.error('Delete failed', err.message);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-64" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => <Skeleton key={i} className="h-40" />)}
        </div>
      </div>
    );
  }

  const filteredBatches = (data?.batches || []).filter((b) => {
    if (groupFilter !== 'ALL' && b.blood_group !== groupFilter) return false;
    if (statusFilter !== 'ALL' && b.derived_status !== statusFilter) return false;
    return true;
  });

  const totalUnits = (data?.summary || []).reduce((acc, s) => acc + s.units, 0);
  const expiredCount = (data?.batches || []).filter((b) => b.derived_status === 'expired').length;
  const expiringCount = (data?.batches || []).filter((b) => b.derived_status === 'expiring_soon').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-ink tracking-tight">Blood Inventory</h1>
          <p className="text-sm text-ink-muted mt-0.5">
            {totalUnits} active units across all 8 blood groups • Real-time expiry & low-stock monitoring.
          </p>
        </div>
        {user?.role === 'admin' && (
          <Button icon={Plus} onClick={() => setAddOpen(true)}>
            Add Blood Batch
          </Button>
        )}
      </div>

      {/* Alert Banners */}
      {data?.alerts?.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.alerts.slice(0, 4).map((a, i) => (
            <div
              key={i}
              className={`rounded-xl border px-4 py-3 flex items-start gap-2.5 text-xs sm:text-[13px] ${
                a.severity === 'critical'
                  ? 'bg-crimson-50 border-crimson-200 text-crimson-800'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-medium">{a.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* 8 Blood Group Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {(data?.summary || []).map((item) => {
          const meta = STOCK_STATUS_META[item.stock_status];
          const selected = groupFilter === item.blood_group;
          return (
            <button
              key={item.blood_group}
              onClick={() => setGroupFilter(selected ? 'ALL' : item.blood_group)}
              className={`text-left bg-white rounded-2xl border p-5 shadow-card transition-all hover:shadow-card-hover ${
                selected ? 'border-crimson-600 ring-2 ring-crimson-600/15' : 'border-surface-border'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="w-12 h-12 rounded-xl bg-crimson-100 text-crimson-700 font-extrabold text-lg flex items-center justify-center">
                  {item.blood_group}
                </div>
                <Badge className={meta.badgeClass + ' text-[10.5px]'}>{meta.label}</Badge>
              </div>
              <div className="mt-4 flex items-baseline justify-between">
                <div>
                  <span className="text-3xl font-extrabold text-ink tabular-nums">{item.units}</span>
                  <span className="text-xs text-ink-muted font-medium ml-1.5">units</span>
                </div>
                <span className="text-xs font-semibold text-ink-secondary">{item.batch_count} batches</span>
              </div>
              <div className="mt-3 h-2 w-full bg-surface-muted rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${meta.barClass}`}
                  style={{ width: `${Math.max(6, item.capacity_pct)}%` }}
                />
              </div>
              <div className="mt-3.5 pt-3 border-t border-surface-border flex items-center justify-between text-[11px] text-ink-muted">
                <span className="flex items-center gap-1">
                  <CalendarClock className="w-3.5 h-3.5" />
                  Exp: {item.nearest_expiry ? formatDate(item.nearest_expiry) : '—'}
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {timeAgo(item.last_updated)}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Inventory Visualization Chart */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-[15px] font-bold text-ink">Inventory Distribution & Status</h2>
            <p className="text-xs text-ink-muted">Green: Healthy (23+ units) • Amber: Low (11–22) • Crimson: Critical (≤10)</p>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <span className="text-amber-700">{expiringCount} expiring soon</span>
            <span className="text-crimson-700">{expiredCount} expired</span>
          </div>
        </div>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.summary || []} margin={{ top: 5, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ECEFF3" vertical={false} />
              <XAxis dataKey="blood_group" tick={{ fontSize: 12, fill: '#202124', fontWeight: 700 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#7B8190' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #E6E8EC', fontSize: '12px' }} />
              <Bar dataKey="units" name="Active Units" radius={[8, 8, 0, 0]} maxBarSize={48}>
                {(data?.summary || []).map((entry) => (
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

      {/* Batch-Level Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-surface-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-bold text-ink flex items-center gap-2">
              <Package className="w-4 h-4 text-crimson-600" /> Batch-Level Expiry Monitoring
            </h2>
            <p className="text-xs text-ink-muted">Collection dates, expiry tracking, and quarantine flags</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Select value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)} className="w-28 h-9 text-xs">
              <option value="ALL">All Groups</option>
              {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
            </Select>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-36 h-9 text-xs">
              <option value="ALL">All Statuses</option>
              <option value="active">Active</option>
              <option value="expiring_soon">Expiring Soon</option>
              <option value="expired">Expired</option>
            </Select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-surface/80 text-left text-[11px] font-semibold uppercase tracking-wider text-ink-muted border-b border-surface-border">
                <th className="py-3 px-5">Batch Code</th>
                <th className="py-3 px-3">Blood Group</th>
                <th className="py-3 px-3">Blood Bank</th>
                <th className="py-3 px-3">Units</th>
                <th className="py-3 px-3">Collected</th>
                <th className="py-3 px-3">Expiry Date</th>
                <th className="py-3 px-5 text-right">Status</th>
                {user?.role === 'admin' && <th className="py-3 px-4 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {filteredBatches.map((b) => (
                <tr key={b.id} className="hover:bg-surface/50 transition-colors">
                  <td className="py-3 px-5 font-mono text-xs font-bold text-ink">{b.batch_code}</td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 rounded-lg bg-crimson-50 text-crimson-700 font-bold text-xs">{b.blood_group}</span>
                  </td>
                  <td className="py-3 px-3">
                    <div className="text-[13px] font-medium text-ink">{b.hospital_name}</div>
                    <div className="text-[11px] text-ink-muted">{b.hospital_city}</div>
                  </td>
                  <td className="py-3 px-3 font-bold tabular-nums">{b.units}</td>
                  <td className="py-3 px-3 text-xs text-ink-secondary">{formatDate(b.collection_date)}</td>
                  <td className="py-3 px-3 text-xs">
                    <div className="font-semibold text-ink">{formatDate(b.expiry_date)}</div>
                    <div className={`text-[10.5px] ${b.days_to_expiry < 0 ? 'text-crimson-600 font-semibold' : b.days_to_expiry <= 7 ? 'text-amber-700 font-semibold' : 'text-ink-muted'}`}>
                      {b.days_to_expiry < 0 ? `${Math.abs(b.days_to_expiry)}d overdue` : `${b.days_to_expiry}d left`}
                    </div>
                  </td>
                  <td className="py-3 px-5 text-right">
                    {b.derived_status === 'expired' ? (
                      <Badge className="bg-crimson-50 text-crimson-700 border-crimson-200">Expired</Badge>
                    ) : b.derived_status === 'expiring_soon' ? (
                      <Badge className="bg-amber-50 text-amber-800 border-amber-200">Expiring Soon</Badge>
                    ) : (
                      <Badge className="bg-sage-50 text-sage-700 border-sage-100">
                        <CheckCircle2 className="w-3 h-3" /> Active
                      </Badge>
                    )}
                  </td>
                  {user?.role === 'admin' && (
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleDeleteBatch(b.id)}
                        className="p-1.5 rounded-lg text-ink-subtle hover:text-crimson-600 hover:bg-crimson-50 transition-colors"
                        title="Remove batch"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add Batch Modal (Admin) */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Blood Inventory Batch" subtitle="Record a newly screened collection batch" size="md">
        <form onSubmit={handleAddBatch} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Select label="Partner Blood Bank" value={form.hospital_id} onChange={(e) => setForm({ ...form, hospital_id: e.target.value })} required>
              {hospitals.map((h) => <option key={h.id} value={h.id}>{h.name} ({h.city})</option>)}
            </Select>
            <Select label="Blood Group" value={form.blood_group} onChange={(e) => setForm({ ...form, blood_group: e.target.value })}>
              {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
            </Select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input label="Units" type="number" min="1" max="200" value={form.units} onChange={(e) => setForm({ ...form, units: e.target.value })} required />
            <Input label="Batch Code (optional)" value={form.batch_code} onChange={(e) => setForm({ ...form, batch_code: e.target.value })} placeholder="Auto-generated if blank" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input label="Collection Date" type="date" value={form.collection_date} onChange={(e) => setForm({ ...form, collection_date: e.target.value })} required />
            <Input label="Expiry Date" type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} required />
          </div>
          <Input label="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="e.g., Whole blood screened, Packed RBC" />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Save Batch</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
