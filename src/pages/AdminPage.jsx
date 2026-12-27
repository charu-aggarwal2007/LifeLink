import React, { useEffect, useState, useCallback } from 'react';
import {
  Users,
  Droplets,
  Database,
  CheckCircle2,
  ShieldCheck,
  Building2,
  Download,
  Plus,
  Trash2,
  Clock,
  Mail,
  Ambulance,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { Card, Button, Badge, Modal, Input, Select, Skeleton, AnimatedNumber } from '../components/ui/Primitives.jsx';
import { api } from '../lib/api.js';
import { CITIES, DISPATCH_STATUS_META, EMERGENCY_META, REQUEST_STATUS_META } from '../lib/constants.js';
import { exportToCsv, formatDate } from '../lib/utils.js';
import { useToast } from '../components/ui/Toast.jsx';

const PIE_COLORS = ['#D97706', '#2563EB', '#4F46E5', '#1F7A52', '#94A3B8'];

export function AdminPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('analytics'); // analytics | donors | requests | hospitals | messages
  const [addHospOpen, setAddHospOpen] = useState(false);
  const [hospForm, setHospForm] = useState({
    name: '',
    type: 'Hospital Blood Bank',
    city: 'Mumbai',
    address: '',
    phone: '',
    email: '',
    hours: 'Open 24/7',
  });

  const load = useCallback(async () => {
    try {
      const res = await api.get('/admin/overview');
      setData(res);
    } catch (err) {
      toast.error('Admin load failed', err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleVerify(userId, next) {
    try {
      await api.put(`/admin/users/${userId}/verify`, { is_verified: next });
      toast.success(next ? 'Donor verified' : 'Verification revoked');
      load();
    } catch (err) {
      toast.error('Update failed', err.message);
    }
  }

  async function deleteUser(userId) {
    try {
      await api.delete(`/admin/users/${userId}`);
      toast.success('User removed');
      load();
    } catch (err) {
      toast.error('Delete failed', err.message);
    }
  }

  async function updateReqStatus(id, status) {
    try {
      await api.put(`/requests/${id}/status`, { status });
      toast.success('Request updated', `Status changed to ${REQUEST_STATUS_META[status].label}.`);
      load();
    } catch (err) {
      toast.error('Failed', err.message);
    }
  }

  async function updateDispatchStatus(id, status) {
    try {
      await api.put(`/ambulance-requests/${id}/status`, { status });
      toast.success('Dispatch updated', `Ambulance marked ${DISPATCH_STATUS_META[status].label}.`);
      load();
    } catch (err) {
      toast.error('Failed', err.message);
    }
  }

  async function handleAddHospital(e) {
    e.preventDefault();
    try {
      await api.post('/hospitals', hospForm);
      toast.success('Blood bank added', hospForm.name);
      setAddHospOpen(false);
      setHospForm({ name: '', type: 'Hospital Blood Bank', city: 'Mumbai', address: '', phone: '', email: '', hours: 'Open 24/7' });
      load();
    } catch (err) {
      toast.error('Could not add hospital', err.message);
    }
  }

  async function handleDeleteHospital(id) {
    try {
      await api.delete(`/hospitals/${id}`);
      toast.success('Hospital removed');
      load();
    } catch (err) {
      toast.error('Delete failed', err.message);
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-12 w-60" />
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  const m = data?.metrics || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-ink tracking-tight">Admin Console</h1>
          <p className="text-sm text-ink-muted mt-0.5">
            Verify donors & requests, manage partner blood banks, and export operational reports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={Download}
            onClick={() => exportToCsv('lifelink-requests-report.csv', data?.requests || [])}
          >
            Export Requests CSV
          </Button>
          <Button
            size="sm"
            icon={Download}
            onClick={() => exportToCsv('lifelink-inventory-report.csv', data?.inventory_batches || [])}
          >
            Export Inventory CSV
          </Button>
        </div>
      </div>

      {/* Executive KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total Donors', value: m.total_donors, sub: `${m.unverified_donors} awaiting verify`, icon: Users, cls: 'bg-crimson-50 text-crimson-600' },
          { label: 'Blood Requests', value: m.total_requests, sub: `${m.total_patients} patients`, icon: Droplets, cls: 'bg-blue-50 text-blue-600' },
          { label: 'Available Units', value: m.available_units, sub: 'Active screened stock', icon: Database, cls: 'bg-sage-50 text-sage-600' },
          { label: 'Completed Donations', value: m.completed_donations, sub: 'Certificates issued', icon: CheckCircle2, cls: 'bg-indigo-50 text-indigo-600' },
          { label: 'Pending Approvals', value: m.pending_approvals, sub: 'Action required', icon: Clock, cls: 'bg-amber-50 text-amber-600' },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <Card key={k.label} className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-ink-muted">{k.label}</span>
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${k.cls}`}>
                  <Icon className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="text-2xl font-extrabold text-ink"><AnimatedNumber value={k.value || 0} /></div>
              <div className="text-[10.5px] text-ink-subtle mt-1">{k.sub}</div>
            </Card>
          );
        })}
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-surface-border pb-3">
        {[
          { id: 'analytics', label: 'Analytics & Reports' },
          { id: 'donors', label: `Donors (${data?.donors?.length || 0})` },
          { id: 'requests', label: `Requests (${data?.requests?.length || 0})` },
          { id: 'hospitals', label: `Blood Banks (${data?.hospitals?.length || 0})` },
          { id: 'ambulance', label: `Ambulance (${data?.ambulance_requests?.length || 0})` },
          { id: 'messages', label: `Inquiries (${data?.contact_messages?.length || 0})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`h-9 px-4 rounded-xl text-[13px] font-semibold transition-all ${
              tab === t.id
                ? 'bg-crimson-600 text-white shadow-sm'
                : 'bg-white border border-surface-border text-ink-secondary hover:bg-surface'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB: Analytics */}
      {tab === 'analytics' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <Card className="xl:col-span-7 p-6">
            <h3 className="text-[15px] font-bold text-ink">Supply vs Demand by Blood Group</h3>
            <p className="text-xs text-ink-muted mb-5">Active available units compared with open/completed request demand</p>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.demand_vs_supply || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECEFF3" vertical={false} />
                  <XAxis dataKey="blood_group" tick={{ fontSize: 12, fontWeight: 700, fill: '#202124' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#7B8190' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #E6E8EC', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="supply" name="Available Units" fill="#1F7A52" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="demand" name="Requested Units" fill="#C62838" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="xl:col-span-5 p-6">
            <h3 className="text-[15px] font-bold text-ink">Requests by Status</h3>
            <p className="text-xs text-ink-muted mb-3">Distribution across the fulfillment pipeline</p>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={(data?.status_breakdown || []).filter((x) => x.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={95}
                    paddingAngle={3}
                  >
                    {(data?.status_breakdown || []).filter((x) => x.value > 0).map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #E6E8EC', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* TAB: Donors Verification & Management */}
      {tab === 'donors' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface text-left text-[11px] font-semibold uppercase tracking-wider text-ink-muted border-b border-surface-border">
                  <th className="py-3 px-5">Donor</th>
                  <th className="py-3 px-3">Group</th>
                  <th className="py-3 px-3">City</th>
                  <th className="py-3 px-3">Donations</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {(data?.donors || []).map((d) => (
                  <tr key={d.id} className="hover:bg-surface/60">
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-ink">{d.name}</div>
                      <div className="text-[11px] text-ink-muted">{d.email} • {d.phone}</div>
                    </td>
                    <td className="py-3.5 px-3"><span className="px-2 py-0.5 rounded-lg bg-crimson-50 text-crimson-700 font-bold text-xs">{d.blood_group}</span></td>
                    <td className="py-3.5 px-3 text-xs text-ink-secondary">{d.city}</td>
                    <td className="py-3.5 px-3 text-xs font-bold">{d.total_donations}</td>
                    <td className="py-3.5 px-3">
                      {d.is_verified ? (
                        <Badge className="bg-sage-50 text-sage-700 border-sage-100"><ShieldCheck className="w-3 h-3" /> Verified</Badge>
                      ) : (
                        <Badge className="bg-amber-50 text-amber-800 border-amber-200">Unverified</Badge>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button
                          size="xs"
                          variant={d.is_verified ? 'secondary' : 'success'}
                          onClick={() => toggleVerify(d.id, !d.is_verified)}
                        >
                          {d.is_verified ? 'Revoke' : 'Verify'}
                        </Button>
                        <button onClick={() => deleteUser(d.id)} className="p-1.5 rounded-lg text-ink-subtle hover:text-crimson-600 hover:bg-crimson-50">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB: Requests Management */}
      {tab === 'requests' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface text-left text-[11px] font-semibold uppercase tracking-wider text-ink-muted border-b border-surface-border">
                  <th className="py-3 px-5">Request</th>
                  <th className="py-3 px-3">Blood</th>
                  <th className="py-3 px-3">Urgency</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-5 text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {(data?.requests || []).map((r) => (
                  <tr key={r.id} className="hover:bg-surface/60">
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-ink">{r.patient_name}</div>
                      <div className="text-[11px] text-ink-muted">{r.request_code} • {r.hospital_name}</div>
                    </td>
                    <td className="py-3.5 px-3 font-bold text-crimson-700">{r.blood_group} ({r.units}u)</td>
                    <td className="py-3.5 px-3">
                      <Badge className={EMERGENCY_META[r.emergency_level].badgeClass}>{EMERGENCY_META[r.emergency_level].label}</Badge>
                    </td>
                    <td className="py-3.5 px-3">
                      <Badge className={REQUEST_STATUS_META[r.status].badgeClass}>{REQUEST_STATUS_META[r.status].label}</Badge>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {r.status === 'pending' && <Button size="xs" onClick={() => updateReqStatus(r.id, 'approved')}>Approve</Button>}
                        {['approved', 'donor_found'].includes(r.status) && <Button size="xs" variant="success" onClick={() => updateReqStatus(r.id, 'completed')}>Complete</Button>}
                        {!['completed', 'cancelled'].includes(r.status) && <Button size="xs" variant="danger" onClick={() => updateReqStatus(r.id, 'cancelled')}>Cancel</Button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB: Partner Hospitals */}
      {tab === 'hospitals' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button icon={Plus} onClick={() => setAddHospOpen(true)}>Add Partner Blood Bank</Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(data?.hospitals || []).map((h) => (
              <Card key={h.id} className="p-5 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-crimson-600" />
                    <span className="font-bold text-ink text-sm">{h.name}</span>
                  </div>
                  <div className="text-xs text-ink-muted">{h.type} • {h.city}</div>
                  <div className="text-xs text-ink-secondary">{h.address}</div>
                  <div className="text-[11px] text-ink-muted pt-1">{h.phone} • {h.hours}</div>
                </div>
                <button onClick={() => handleDeleteHospital(h.id)} className="p-1.5 rounded-lg text-ink-subtle hover:text-crimson-600 hover:bg-crimson-50">
                  <Trash2 className="w-4 h-4" />
                </button>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB: Ambulance Dispatches */}
      {tab === 'ambulance' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface text-left text-[11px] font-semibold uppercase tracking-wider text-ink-muted border-b border-surface-border">
                  <th className="py-3 px-5">Dispatch / Patient</th>
                  <th className="py-3 px-3">Unit & Type</th>
                  <th className="py-3 px-3">Pickup</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {(data?.ambulance_requests || []).map((a) => (
                  <tr key={a.id} className="hover:bg-surface/60">
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-ink flex items-center gap-1.5">
                        <Ambulance className="w-3.5 h-3.5 text-crimson-600" /> {a.patient_name}
                      </div>
                      <div className="text-[11px] text-ink-muted font-mono">{a.dispatch_code} • {a.contact_phone}</div>
                    </td>
                    <td className="py-3.5 px-3 text-xs">
                      <div className="font-bold text-ink">{a.ambulance_type}</div>
                      <div className="font-mono text-ink-muted">{a.assigned_unit}</div>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-ink-secondary">
                      <div>{a.pickup_address}</div>
                      <div className="text-ink-muted">{a.city} {a.blood_needed ? `• Needs ${a.blood_needed}` : ''}</div>
                    </td>
                    <td className="py-3.5 px-3">
                      <Badge className={DISPATCH_STATUS_META[a.status]?.badgeClass}>{DISPATCH_STATUS_META[a.status]?.label}</Badge>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {a.status === 'dispatched' && <Button size="xs" onClick={() => updateDispatchStatus(a.id, 'en_route')}>En Route</Button>}
                        {a.status === 'en_route' && <Button size="xs" onClick={() => updateDispatchStatus(a.id, 'arrived')}>Arrived</Button>}
                        {['dispatched', 'en_route', 'arrived'].includes(a.status) && <Button size="xs" variant="success" onClick={() => updateDispatchStatus(a.id, 'completed')}>Complete</Button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB: Contact Inquiries */}
      {tab === 'messages' && (
        <div className="space-y-3">
          {(data?.contact_messages || []).length === 0 ? (
            <Card className="p-8 text-center text-sm text-ink-muted">No support inquiries received yet.</Card>
          ) : (
            data.contact_messages.map((msg) => (
              <Card key={msg.id} className="p-5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-sm text-ink">
                    <Mail className="w-4 h-4 text-crimson-600" /> {msg.name} — {msg.topic}
                  </div>
                  <span className="text-xs text-ink-muted">{formatDate(msg.created_at)}</span>
                </div>
                <div className="text-xs text-ink-muted">{msg.email} {msg.phone && `• ${msg.phone}`}</div>
                <p className="text-sm text-ink-secondary">{msg.message}</p>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Add Hospital Modal */}
      <Modal open={addHospOpen} onClose={() => setAddHospOpen(false)} title="Add Partner Blood Bank" size="md">
        <form onSubmit={handleAddHospital} className="space-y-3.5">
          <Input label="Blood Bank / Hospital Name" value={hospForm.name} onChange={(e) => setHospForm({ ...hospForm, name: e.target.value })} required />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Type" value={hospForm.type} onChange={(e) => setHospForm({ ...hospForm, type: e.target.value })}>
              <option>Hospital Blood Bank</option>
              <option>Government Blood Bank</option>
              <option>Charitable Blood Bank</option>
              <option>National Blood Centre</option>
            </Select>
            <Select label="City" value={hospForm.city} onChange={(e) => setHospForm({ ...hospForm, city: e.target.value })}>
              {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </div>
          <Input label="Full Address" value={hospForm.address} onChange={(e) => setHospForm({ ...hospForm, address: e.target.value })} required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Phone" value={hospForm.phone} onChange={(e) => setHospForm({ ...hospForm, phone: e.target.value })} required />
            <Input label="Email" type="email" value={hospForm.email} onChange={(e) => setHospForm({ ...hospForm, email: e.target.value })} />
          </div>
          <Input label="Operating Hours" value={hospForm.hours} onChange={(e) => setHospForm({ ...hospForm, hours: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddHospOpen(false)}>Cancel</Button>
            <Button type="submit">Add Blood Bank</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
