import React, { useState, useEffect, useCallback } from 'react';
import {
  PhoneCall,
  Ambulance,
  AlertTriangle,
  Droplets,
  MapPin,
  Search,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ArrowRight,
  Navigation,
} from 'lucide-react';
import { Modal, Button, Badge, Input, Select } from '../ui/Primitives.jsx';
import {
  AMBULANCE_TYPES,
  BLOOD_GROUPS,
  CITIES,
  DISPATCH_STATUS_META,
  EMERGENCY_HELPLINES,
} from '../../lib/constants.js';
import { api } from '../../lib/api.js';
import { useToast } from '../ui/Toast.jsx';

export function EmergencyHubModal({
  open,
  onClose,
  user,
  initialTab = 'ambulance', // ambulance | options
  onOpenBloodRequest,
  onFindUniversalDonor,
  onOpenMap,
}) {
  const toast = useToast();
  const [tab, setTab] = useState(initialTab);
  const [dispatches, setDispatches] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(null);

  const [form, setForm] = useState({
    patient_name: '',
    contact_phone: '',
    ambulance_type: 'ALS',
    emergency_reason: 'Medical Emergency',
    pickup_address: '',
    city: 'Mumbai',
    destination_hospital: '',
    blood_needed: '',
  });

  const loadDispatches = useCallback(async () => {
    try {
      const res = await api.get('/ambulance-requests');
      setDispatches(res.dispatches || []);
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setConfirmed(null);
      setForm((f) => ({
        ...f,
        patient_name: f.patient_name || '',
        contact_phone: f.contact_phone || user?.phone || '',
        city: user?.city || f.city || 'Mumbai',
      }));
      loadDispatches();
    }
  }, [open, initialTab, user, loadDispatches]);

  async function handleDispatch(e) {
    e.preventDefault();
    if (!form.patient_name.trim() || !form.contact_phone.trim() || !form.pickup_address.trim()) {
      toast.error('Required fields missing', 'Enter patient name, phone number, and pickup address.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/ambulance-requests', form);
      setConfirmed(res.dispatch);
      toast.success(
        `Ambulance ${res.dispatch.dispatch_code} Dispatched`,
        `Unit ${res.dispatch.assigned_unit} • ETA ${res.dispatch.eta_minutes} mins.`
      );
      loadDispatches();
    } catch (err) {
      toast.error('Dispatch failed', err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Emergency Response & Ambulance"
      subtitle="LifeLink 24/7 Rapid Dispatch • Call 108 / 112 immediately for life-threatening emergencies"
      size="lg"
    >
      {/* Prominent One-Tap Call Banner */}
      <div className="rounded-2xl bg-crimson-700 text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <PhoneCall className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-crimson-100">Immediate Voice Helpline</div>
            <div className="text-base sm:text-lg font-extrabold tracking-tight mt-0.5">
              Call an Ambulance Now (Free 24/7)
            </div>
            <div className="text-xs text-white/80 mt-0.5">
              Connects directly to emergency medical services from your phone.
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <a
            href="tel:108"
            className="h-11 px-4 rounded-xl bg-white text-crimson-700 hover:bg-crimson-50 font-extrabold text-sm inline-flex items-center gap-2 shadow-sm transition-colors"
          >
            <PhoneCall className="w-4 h-4" /> Call 108
          </a>
          <a
            href="tel:112"
            className="h-11 px-4 rounded-xl bg-crimson-800 hover:bg-crimson-900 border border-white/25 text-white font-bold text-sm inline-flex items-center gap-2 transition-colors"
          >
            Call 112
          </a>
        </div>
      </div>

      {/* Mode Switch Tabs */}
      <div className="grid grid-cols-2 gap-2 p-1 bg-surface rounded-xl border border-surface-border mb-5">
        <button
          type="button"
          onClick={() => setTab('ambulance')}
          className={`h-9 rounded-lg text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-all ${
            tab === 'ambulance' ? 'bg-white text-crimson-700 shadow-sm border border-surface-border' : 'text-ink-secondary hover:text-ink'
          }`}
        >
          <Ambulance className="w-4 h-4" /> Dispatch Ambulance
        </button>
        <button
          type="button"
          onClick={() => setTab('options')}
          className={`h-9 rounded-lg text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-all ${
            tab === 'options' ? 'bg-white text-crimson-700 shadow-sm border border-surface-border' : 'text-ink-secondary hover:text-ink'
          }`}
        >
          <AlertTriangle className="w-4 h-4" /> Emergency Options
        </button>
      </div>

      {/* TAB 1: AMBULANCE DISPATCH */}
      {tab === 'ambulance' && (
        <div className="space-y-5">
          {confirmed ? (
            <div className="rounded-2xl bg-sage-50 border border-sage-100 p-6 space-y-4">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-sage-600 text-white flex items-center justify-center">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-sage-700">Dispatch Confirmed</div>
                    <h4 className="text-xl font-extrabold text-ink">{confirmed.dispatch_code}</h4>
                  </div>
                </div>
                <Badge className="bg-white text-sage-700 border-sage-200 px-3 py-1 text-xs">
                  <Clock className="w-3.5 h-3.5" /> ETA {confirmed.eta_minutes} mins
                </Badge>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white rounded-xl border border-sage-100 p-4 text-xs">
                <div>
                  <div className="text-ink-muted font-medium">Assigned Unit</div>
                  <div className="font-mono font-bold text-ink mt-0.5">{confirmed.assigned_unit}</div>
                </div>
                <div>
                  <div className="text-ink-muted font-medium">Ambulance Type</div>
                  <div className="font-bold text-ink mt-0.5">{confirmed.ambulance_type}</div>
                </div>
                <div>
                  <div className="text-ink-muted font-medium">Pickup City</div>
                  <div className="font-bold text-ink mt-0.5">{confirmed.city}</div>
                </div>
              </div>
              <p className="text-xs text-sage-700 leading-relaxed">
                Pickup: <strong>{confirmed.pickup_address}</strong> • Contact: <strong>{confirmed.contact_phone}</strong>.
                Keep your phone clear for the paramedic crew call.
                {confirmed.blood_needed && ` Matching ${confirmed.blood_needed} donors have also been alerted on standby.`}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => setConfirmed(null)}>
                  Request Another Ambulance
                </Button>
                <Button
                  size="sm"
                  icon={Droplets}
                  onClick={() => {
                    onClose();
                    onOpenBloodRequest?.();
                  }}
                >
                  Also Request Emergency Blood
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleDispatch} className="space-y-4">
              <div>
                <span className="block text-[13px] font-semibold text-ink mb-2">Select Ambulance Type</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {AMBULANCE_TYPES.map((t) => {
                    const active = form.ambulance_type === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setForm({ ...form, ambulance_type: t.id })}
                        className={`p-3 rounded-xl border text-left transition-all flex items-start justify-between gap-2 ${
                          active
                            ? 'border-crimson-600 bg-crimson-50/70 ring-2 ring-crimson-600/10'
                            : 'border-surface-border bg-white hover:bg-surface'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold text-ink">{t.label}</div>
                          <div className="text-[11px] text-ink-muted mt-0.5">{t.desc}</div>
                        </div>
                        <span className="text-[10.5px] font-bold text-crimson-700 bg-crimson-100/70 px-2 py-0.5 rounded-full shrink-0">
                          {t.eta}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Input
                  label="Patient Name *"
                  value={form.patient_name}
                  onChange={(e) => setForm({ ...form, patient_name: e.target.value })}
                  placeholder="Full name or 'Unknown trauma'"
                  required
                />
                <Input
                  label="Callback Phone Number *"
                  value={form.contact_phone}
                  onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                  placeholder="+91 98xxx xxxxx"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="sm:col-span-2">
                  <Input
                    label="Pickup Address / Landmark *"
                    icon={Navigation}
                    value={form.pickup_address}
                    onChange={(e) => setForm({ ...form, pickup_address: e.target.value })}
                    placeholder="Street, building, or highway marker"
                    required
                  />
                </div>
                <Select label="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })}>
                  {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <Select label="Emergency Reason" value={form.emergency_reason} onChange={(e) => setForm({ ...form, emergency_reason: e.target.value })}>
                  <option>Medical Emergency</option>
                  <option>Road Accident / Trauma</option>
                  <option>Cardiac / Breathing Distress</option>
                  <option>Severe Blood Loss</option>
                  <option>Inter-Hospital Transfer</option>
                  <option>Emergency Blood Courier</option>
                </Select>
                <Input
                  label="Destination Hospital"
                  value={form.destination_hospital}
                  onChange={(e) => setForm({ ...form, destination_hospital: e.target.value })}
                  placeholder="Optional / Nearest ER"
                />
                <Select label="Blood Needed? (Alerts Donors)" value={form.blood_needed} onChange={(e) => setForm({ ...form, blood_needed: e.target.value })}>
                  <option value="">Not sure / None</option>
                  {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g} Standby</option>)}
                </Select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <span className="text-[11px] text-ink-muted flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5 text-crimson-600" /> Demo dispatch logged in LifeLink database.
                </span>
                <Button type="submit" size="lg" icon={Ambulance} loading={submitting}>
                  Request Ambulance Now
                </Button>
              </div>
            </form>
          )}

          {/* Recent Live Dispatches */}
          {dispatches.length > 0 && (
            <div className="pt-4 border-t border-surface-border">
              <div className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-2.5">
                Recent Dispatch Queue
              </div>
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {dispatches.slice(0, 4).map((d) => (
                  <div key={d.id} className="rounded-xl border border-surface-border bg-surface/60 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-ink truncate">
                        {d.patient_name} <span className="font-mono font-semibold text-ink-muted ml-1">{d.dispatch_code}</span>
                      </div>
                      <div className="text-[11px] text-ink-muted truncate">{d.ambulance_type} • {d.pickup_address}, {d.city}</div>
                    </div>
                    <Badge className={DISPATCH_STATUS_META[d.status]?.badgeClass || 'bg-slate-100 text-slate-600'}>
                      {DISPATCH_STATUS_META[d.status]?.label || d.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: EMERGENCY OPTIONS */}
      {tab === 'options' && (
        <div className="space-y-5">
          {/* Quick Action Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                title: 'Critical Blood Request',
                desc: 'Broadcast urgent blood need to donors & banks',
                icon: Droplets,
                onClick: () => { onClose(); onOpenBloodRequest?.(); },
                accent: 'bg-crimson-50 text-crimson-600',
              },
              {
                title: 'Find Universal O−',
                desc: 'Locate verified O− stock & donors instantly',
                icon: Search,
                onClick: () => { onClose(); onFindUniversalDonor?.(); },
                accent: 'bg-amber-50 text-amber-700',
              },
              {
                title: '24/7 Blood Banks Map',
                desc: 'Open live OpenStreetMap centres & directions',
                icon: MapPin,
                onClick: () => { onClose(); onOpenMap?.(); },
                accent: 'bg-sage-50 text-sage-700',
              },
            ].map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.title}
                  onClick={act.onClick}
                  className="text-left p-4 rounded-2xl border border-surface-border bg-white hover:border-crimson-300 hover:shadow-card transition-all flex flex-col justify-between gap-3"
                >
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${act.accent}`}>
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-ink flex items-center justify-between gap-1">
                      {act.title} <ArrowRight className="w-3.5 h-3.5 text-ink-subtle" />
                    </div>
                    <div className="text-[11px] text-ink-muted mt-0.5">{act.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Emergency Helplines */}
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-2.5">
              Direct Emergency Helplines
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {EMERGENCY_HELPLINES.map((h) => (
                <a
                  key={h.number}
                  href={`tel:${h.number}`}
                  className="p-3.5 rounded-xl border border-surface-border bg-surface/60 hover:bg-white hover:border-crimson-300 transition-all flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-ink">{h.label}</div>
                    <div className="text-[11px] text-ink-muted truncate">{h.desc}</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-crimson-600 text-white font-extrabold text-xs shrink-0 inline-flex items-center gap-1">
                    <PhoneCall className="w-3 h-3" /> {h.display || h.number}
                  </span>
                </a>
              ))}
            </div>
          </div>

          {/* First-Aid Checklist */}
          <div className="rounded-2xl bg-surface border border-surface-border p-4">
            <div className="text-xs font-bold text-ink mb-2">While Waiting for the Ambulance</div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-ink-secondary list-disc list-inside">
              <li>Keep the patient calm, warm, and lying flat if dizzy.</li>
              <li>Apply firm, continuous pressure to any active bleeding.</li>
              <li>Do not give food or water to unconscious or trauma patients.</li>
              <li>Keep entry gates open and send someone to wave in the crew.</li>
            </ul>
          </div>
        </div>
      )}
    </Modal>
  );
}
