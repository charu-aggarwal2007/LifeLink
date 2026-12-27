import React, { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Check,
  X,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Droplets,
  User,
  Building2,
  Phone,
  ClipboardCheck,
  MapPin,
  Clock,
} from 'lucide-react';
import { Card, Button, Badge, BloodGroupPill, Input, Select, Textarea, EmptyState } from '../components/ui/Primitives.jsx';
import { BLOOD_GROUPS, CITIES, EMERGENCY_META, REQUEST_STATUS_META } from '../lib/constants.js';
import { api } from '../lib/api.js';
import { formatDate } from '../lib/utils.js';
import { useToast } from '../components/ui/Toast.jsx';

const WIZARD_STEPS = [
  { num: 1, title: 'Patient Info', icon: User },
  { num: 2, title: 'Blood Needs', icon: Droplets },
  { num: 3, title: 'Hospital', icon: Building2 },
  { num: 4, title: 'Contact', icon: Phone },
  { num: 5, title: 'Review', icon: ClipboardCheck },
];

export function BloodRequestsPage({ user, openWizardInitially = false, onWizardConsumed, emergencyPreset = false }) {
  const toast = useToast();
  const [view, setView] = useState(openWizardInitially ? 'wizard' : 'list');
  const [step, setStep] = useState(1);
  const [requests, setRequests] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    patient_name: '',
    patient_age: '32',
    patient_gender: 'Female',
    blood_group: 'O+',
    units: '2',
    emergency_level: emergencyPreset ? 'critical' : 'normal',
    required_date: new Date().toISOString().slice(0, 10),
    hospital_id: '',
    hospital_name: '',
    city: user?.city || 'Mumbai',
    location: '',
    contact_name: user?.name || '',
    contact_phone: user?.phone || '',
    contact_email: user?.email || '',
    notes: '',
  });

  useEffect(() => {
    if (openWizardInitially) {
      setView('wizard');
      setStep(1);
      if (emergencyPreset) setForm((f) => ({ ...f, emergency_level: 'critical' }));
      onWizardConsumed?.();
    }
  }, [openWizardInitially, emergencyPreset, onWizardConsumed]);

  const load = useCallback(async () => {
    try {
      const [reqData, hospData] = await Promise.all([
        api.get('/requests', { status: statusFilter, blood_group: groupFilter }),
        api.get('/hospitals'),
      ]);
      setRequests(reqData.requests || []);
      setHospitals(hospData.hospitals || []);
    } catch (err) {
      toast.error('Failed to load requests', err.message);
    }
  }, [statusFilter, groupFilter, toast]);

  useEffect(() => {
    load();
  }, [load]);

  function handleSelectHospital(id) {
    if (!id) {
      setForm((f) => ({ ...f, hospital_id: '', hospital_name: '' }));
      return;
    }
    const h = hospitals.find((x) => String(x.id) === String(id));
    if (h) {
      setForm((f) => ({
        ...f,
        hospital_id: String(h.id),
        hospital_name: h.name,
        city: h.city,
        location: h.address,
      }));
    }
  }

  function validateStep(s) {
    if (s === 1 && !form.patient_name.trim()) {
      toast.error('Patient name required', 'Please enter the patient’s full name.');
      return false;
    }
    if (s === 2 && (!form.blood_group || Number(form.units) < 1 || !form.required_date)) {
      toast.error('Blood details required', 'Select blood group, units (1+), and required date.');
      return false;
    }
    if (s === 3 && (!form.hospital_name.trim() || !form.city.trim())) {
      toast.error('Hospital info required', 'Select or enter a hospital name and city.');
      return false;
    }
    if (s === 4 && (!form.contact_name.trim() || !form.contact_phone.trim())) {
      toast.error('Contact info required', 'Enter a reachable contact name and phone number.');
      return false;
    }
    return true;
  }

  async function handleSubmit() {
    setSubmitting(true);
    try {
      const res = await api.post('/requests', {
        ...form,
        units: Number(form.units),
        patient_age: Number(form.patient_age) || null,
        hospital_id: form.hospital_id ? Number(form.hospital_id) : null,
      });
      toast.success('Blood request submitted', `Tracking ID: ${res.request.request_code}. Alerts dispatched.`);
      setView('list');
      setStep(1);
      setForm((f) => ({ ...f, patient_name: '', notes: '' }));
      load();
    } catch (err) {
      toast.error('Submission failed', err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function updateStatus(id, status) {
    try {
      await api.put(`/requests/${id}/status`, { status });
      toast.success('Status updated', `Request marked as ${REQUEST_STATUS_META[status].label}.`);
      load();
    } catch (err) {
      toast.error('Action failed', err.message);
    }
  }

  async function donorRespond(id, response) {
    try {
      await api.post(`/requests/${id}/respond`, { response });
      toast.success(response === 'accepted' ? 'Accepted request' : 'Declined request', response === 'accepted' ? 'Thank you! Status moved to Donor Found.' : '');
      load();
    } catch (err) {
      toast.error('Action failed', err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-ink tracking-tight">Blood Requests</h1>
          <p className="text-sm text-ink-muted mt-0.5">
            {view === 'wizard'
              ? 'Complete the guided 5-step request to alert blood banks and verified donors.'
              : 'Track pending, approved, matched, and completed blood requests in real time.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {view === 'wizard' ? (
            <Button variant="secondary" icon={ArrowLeft} onClick={() => setView('list')}>
              Back to Requests
            </Button>
          ) : (
            <Button icon={Plus} onClick={() => { setStep(1); setView('wizard'); }}>
              New Blood Request
            </Button>
          )}
        </div>
      </div>

      {/* 5-STEP WIZARD */}
      {view === 'wizard' && (
        <Card className="p-6 sm:p-8 max-w-4xl mx-auto">
          {/* Progress Indicator */}
          <div className="mb-8">
            <div className="flex items-center justify-between relative">
              <div className="absolute left-0 right-0 top-5 h-0.5 bg-surface-border -z-0" />
              <div
                className="absolute left-0 top-5 h-0.5 bg-crimson-600 transition-all duration-300 -z-0"
                style={{ width: `${((step - 1) / (WIZARD_STEPS.length - 1)) * 100}%` }}
              />
              {WIZARD_STEPS.map((s) => {
                const Icon = s.icon;
                const active = step === s.num;
                const done = step > s.num;
                return (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => s.num < step && setStep(s.num)}
                    className="relative z-10 flex flex-col items-center gap-2 bg-white px-2"
                  >
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all ${
                        done
                          ? 'bg-crimson-600 border-crimson-600 text-white'
                          : active
                            ? 'bg-white border-crimson-600 text-crimson-600 ring-4 ring-crimson-50'
                            : 'bg-white border-surface-border text-ink-subtle'
                      }`}
                    >
                      {done ? <Check className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                    </div>
                    <span className={`text-[11px] font-semibold hidden sm:block ${active || done ? 'text-ink' : 'text-ink-subtle'}`}>
                      {s.title}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 1: Patient Information */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-ink">Step 1: Patient Information</h2>
                <p className="text-xs text-ink-muted">Provide basic details of the person requiring blood transfusion.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <Input label="Patient Full Name *" value={form.patient_name} onChange={(e) => setForm({ ...form, patient_name: e.target.value })} placeholder="e.g., Aarav Nair" />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Age" type="number" min="0" max="120" value={form.patient_age} onChange={(e) => setForm({ ...form, patient_age: e.target.value })} />
                  <Select label="Gender" value={form.patient_gender} onChange={(e) => setForm({ ...form, patient_gender: e.target.value })}>
                    <option>Female</option>
                    <option>Male</option>
                    <option>Other</option>
                  </Select>
                </div>
              </div>
              <Textarea label="Clinical / Surgery Notes (optional)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Reason for transfusion, ward number, or doctor reference..." />
            </div>
          )}

          {/* Step 2: Blood Requirements */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-ink">Step 2: Blood Requirements</h2>
                <p className="text-xs text-ink-muted">Select required blood group, number of units, and urgency level.</p>
              </div>
              <div>
                <span className="block text-[13px] font-semibold text-ink mb-2">Required Blood Group *</span>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                  {BLOOD_GROUPS.map((bg) => (
                    <button
                      key={bg}
                      type="button"
                      onClick={() => setForm({ ...form, blood_group: bg })}
                      className={`h-11 rounded-xl font-extrabold text-sm border transition-all ${
                        form.blood_group === bg
                          ? 'bg-crimson-600 text-white border-crimson-600 shadow-sm'
                          : 'bg-surface border-surface-border text-ink hover:border-crimson-300'
                      }`}
                    >
                      {bg}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Units Required *" type="number" min="1" max="15" value={form.units} onChange={(e) => setForm({ ...form, units: e.target.value })} />
                <Input label="Required Date *" type="date" value={form.required_date} onChange={(e) => setForm({ ...form, required_date: e.target.value })} />
              </div>
              <div>
                <span className="block text-[13px] font-semibold text-ink mb-2">Emergency Level *</span>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { id: 'normal', title: 'Normal', desc: 'Planned within days' },
                    { id: 'urgent', title: 'Urgent', desc: 'Needed within 24 hrs' },
                    { id: 'critical', title: 'Critical', desc: 'Immediate life-saving' },
                  ].map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setForm({ ...form, emergency_level: lvl.id })}
                      className={`p-3.5 rounded-xl border text-left transition-all ${
                        form.emergency_level === lvl.id
                          ? lvl.id === 'critical'
                            ? 'border-crimson-600 bg-crimson-50 ring-2 ring-crimson-600/15'
                            : lvl.id === 'urgent'
                              ? 'border-amber-500 bg-amber-50'
                              : 'border-ink bg-surface'
                          : 'border-surface-border bg-white hover:bg-surface'
                      }`}
                    >
                      <div className="text-sm font-bold text-ink">{lvl.title}</div>
                      <div className="text-[11px] text-ink-muted mt-0.5">{lvl.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Hospital Information */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-ink">Step 3: Hospital Information</h2>
                <p className="text-xs text-ink-muted">Choose a verified partner blood bank or enter another hospital.</p>
              </div>
              <Select label="Quick-select Partner Hospital" value={form.hospital_id} onChange={(e) => handleSelectHospital(e.target.value)}>
                <option value="">— Or enter custom hospital below —</option>
                {hospitals.map((h) => (
                  <option key={h.id} value={h.id}>{h.name} ({h.city})</option>
                ))}
              </Select>
              <Input label="Hospital Name *" value={form.hospital_name} onChange={(e) => setForm({ ...form, hospital_name: e.target.value })} placeholder="Hospital or medical center name" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select label="City *" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })}>
                  {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
                <Input label="Area / Address *" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Street, ward, or landmark" />
              </div>
            </div>
          )}

          {/* Step 4: Contact Information */}
          {step === 4 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-ink">Step 4: Contact Information</h2>
                <p className="text-xs text-ink-muted">Reachable attendant or coordinator details for donors and blood banks.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Contact Person Name *" value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} placeholder="Full name" />
                <Input label="Phone Number *" value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} placeholder="+91 98xxx xxxxx" />
              </div>
              <Input label="Email Address (optional)" type="email" value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} placeholder="For instant status updates" />
            </div>
          )}

          {/* Step 5: Review & Submit */}
          {step === 5 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-ink">Step 5: Review & Submit</h2>
                <p className="text-xs text-ink-muted">Confirm everything is accurate before broadcasting alerts.</p>
              </div>
              <div className="rounded-2xl bg-surface border border-surface-border p-5 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-3 pb-4 border-b border-surface-border">
                  <div className="flex items-center gap-3">
                    <BloodGroupPill group={form.blood_group} size="lg" active />
                    <div>
                      <div className="text-lg font-extrabold text-ink">{form.patient_name}</div>
                      <div className="text-xs text-ink-muted">{form.units} unit(s) • Age {form.patient_age || '—'} • {form.patient_gender}</div>
                    </div>
                  </div>
                  <Badge dot dotClass={EMERGENCY_META[form.emergency_level].dotClass} className={EMERGENCY_META[form.emergency_level].badgeClass}>
                    {EMERGENCY_META[form.emergency_level].label} Priority
                  </Badge>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-xs font-semibold text-ink-muted">Hospital & City</div>
                    <div className="font-semibold text-ink mt-0.5">{form.hospital_name}</div>
                    <div className="text-xs text-ink-secondary">{form.location || form.city}, {form.city}</div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-ink-muted">Required Date</div>
                    <div className="font-semibold text-ink mt-0.5">{formatDate(form.required_date)}</div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-ink-muted">Contact Person</div>
                    <div className="font-semibold text-ink mt-0.5">{form.contact_name}</div>
                    <div className="text-xs text-ink-secondary">{form.contact_phone}</div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-ink-muted">Notes</div>
                    <div className="text-xs text-ink-secondary mt-0.5">{form.notes || 'None provided'}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Wizard Footer Controls */}
          <div className="flex items-center justify-between pt-6 mt-6 border-t border-surface-border">
            <Button
              variant="secondary"
              icon={ArrowLeft}
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
            >
              Previous
            </Button>
            {step < 5 ? (
              <Button
                icon={ArrowRight}
                onClick={() => {
                  if (validateStep(step)) setStep((s) => s + 1);
                }}
              >
                Continue
              </Button>
            ) : (
              <Button icon={CheckCircle2} loading={submitting} onClick={handleSubmit}>
                Submit Blood Request
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* REQUESTS TRACKER LIST */}
      {view === 'list' && (
        <>
          <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {['ALL', 'pending', 'approved', 'donor_found', 'completed', 'cancelled'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`h-8 px-3 rounded-lg text-xs font-semibold border transition-all ${
                    statusFilter === st
                      ? 'bg-ink text-white border-ink'
                      : 'bg-white text-ink-secondary border-surface-border hover:bg-surface'
                  }`}
                >
                  {st === 'ALL' ? 'All' : REQUEST_STATUS_META[st].label}
                </button>
              ))}
            </div>
            <Select value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)} className="w-32 h-8 text-xs">
              <option value="ALL">All Groups</option>
              {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
            </Select>
          </Card>

          {requests.length === 0 ? (
            <Card>
              <EmptyState
                icon={Droplets}
                title="No requests match your filters"
                description="Reset filters or submit a new blood request to alert donors."
                action={<Button icon={Plus} onClick={() => setView('wizard')}>New Blood Request</Button>}
              />
            </Card>
          ) : (
            <div className="space-y-3">
              {requests.map((r) => (
                <Card key={r.id} hover className="p-5">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start gap-4 min-w-0">
                      <BloodGroupPill group={r.blood_group} size="md" active={r.emergency_level === 'critical'} />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[15px] font-bold text-ink">{r.patient_name}</span>
                          <span className="text-[11px] font-mono text-ink-muted">{r.request_code}</span>
                          <Badge dot dotClass={EMERGENCY_META[r.emergency_level].dotClass} className={EMERGENCY_META[r.emergency_level].badgeClass}>
                            {EMERGENCY_META[r.emergency_level].label}
                          </Badge>
                          <Badge className={REQUEST_STATUS_META[r.status].badgeClass}>
                            {REQUEST_STATUS_META[r.status].label}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
                          <span className="font-semibold text-ink">{r.units} unit(s) required</span>
                          <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-ink-subtle" /> {r.hospital_name}, {r.city}</span>
                          <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-ink-subtle" /> Needed {formatDate(r.required_date)}</span>
                          <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-ink-subtle" /> {r.contact_phone}</span>
                        </div>
                        {r.assigned_donor_name && (
                          <div className="text-xs text-sage-700 font-semibold pt-0.5">
                            Matched Donor: {r.assigned_donor_name} ({r.assigned_donor_phone})
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Role-Based Actions */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {user?.role === 'donor' && ['pending', 'approved'].includes(r.status) && (
                        r.my_response ? (
                          <Badge className={r.my_response === 'accepted' ? 'bg-sage-50 text-sage-700 border-sage-100' : 'bg-slate-100 text-slate-600 border-slate-200'}>
                            You {r.my_response}
                          </Badge>
                        ) : (
                          <>
                            <Button size="sm" variant="success" icon={Check} onClick={() => donorRespond(r.id, 'accepted')}>Accept</Button>
                            <Button size="sm" variant="secondary" icon={X} onClick={() => donorRespond(r.id, 'rejected')}>Decline</Button>
                          </>
                        )
                      )}

                      {user?.role === 'admin' && r.status === 'pending' && (
                        <Button size="sm" onClick={() => updateStatus(r.id, 'approved')}>Verify & Approve</Button>
                      )}
                      {user?.role === 'admin' && ['approved', 'donor_found'].includes(r.status) && (
                        <Button size="sm" variant="success" onClick={() => updateStatus(r.id, 'completed')}>Mark Completed</Button>
                      )}
                      {((user?.role === 'admin' && !['completed', 'cancelled'].includes(r.status)) ||
                        (user?.role === 'patient' && r.requester_id === user.id && r.status === 'pending')) && (
                        <Button size="sm" variant="danger" onClick={() => updateStatus(r.id, 'cancelled')}>Cancel</Button>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
