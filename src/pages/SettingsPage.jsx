import React, { useState, useEffect } from 'react';
import { Save, ShieldCheck, Mail, Phone, CheckCircle2, KeyRound } from 'lucide-react';
import { Card, Button, Badge, Input, Select } from '../components/ui/Primitives.jsx';
import { BLOOD_GROUPS, CITIES } from '../lib/constants.js';
import { api } from '../lib/api.js';
import { useToast } from '../components/ui/Toast.jsx';

export function SettingsPage({ user, onUserUpdate }) {
  const toast = useToast();
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    age: user?.age || '',
    blood_group: user?.blood_group || 'O+',
    city: user?.city || 'Mumbai',
    location: user?.location || '',
    availability: user?.availability || 'available',
  });
  const [saving, setSaving] = useState(false);

  const [otpTarget, setOtpTarget] = useState(null); // email_verify | phone_verify
  const [otpDemo, setOtpDemo] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        phone: user.phone || '',
        age: user.age || '',
        blood_group: user.blood_group || 'O+',
        city: user.city || 'Mumbai',
        location: user.location || '',
        availability: user.availability || 'available',
      });
    }
  }, [user]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/users/profile', {
        ...form,
        age: form.age ? Number(form.age) : null,
      });
      onUserUpdate?.(res.user);
      toast.success('Profile saved', 'Your details have been updated.');
    } catch (err) {
      toast.error('Update failed', err.message);
    } finally {
      setSaving(false);
    }
  }

  async function sendOtp(purpose) {
    try {
      const res = await api.post('/auth/send-otp', { purpose });
      setOtpTarget(purpose);
      setOtpDemo(res.demo_code);
      setOtpInput(res.demo_code);
      toast.info('Verification code generated', `Demo code: ${res.demo_code}`);
    } catch (err) {
      toast.error('Could not generate code', err.message);
    }
  }

  async function verifyOtp() {
    if (!otpTarget || !otpInput.trim()) return;
    setVerifying(true);
    try {
      const res = await api.post('/auth/verify-otp', { purpose: otpTarget, code: otpInput.trim() });
      onUserUpdate?.(res.user);
      setOtpTarget(null);
      setOtpInput('');
      setOtpDemo('');
      toast.success('Verified!', 'Your verification status is now updated.');
    } catch (err) {
      toast.error('Verification failed', err.message);
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-ink tracking-tight">Profile & Settings</h1>
        <p className="text-sm text-ink-muted mt-0.5">
          Keep your blood group, location, availability, and verification status up to date.
        </p>
      </div>

      {/* Verification Status Card */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-[15px] font-bold text-ink">Account Verification</h2>
            <p className="text-xs text-ink-muted">Verified accounts earn a green trust badge across searches.</p>
          </div>
          <Badge className={user?.is_verified ? 'bg-sage-50 text-sage-700 border-sage-100' : 'bg-amber-50 text-amber-800 border-amber-200'}>
            <ShieldCheck className="w-3.5 h-3.5" />
            {user?.is_verified ? 'Verified Account' : 'Verification Pending'}
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-surface-border bg-surface/60 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white border border-surface-border flex items-center justify-center text-ink-secondary"><Mail className="w-4 h-4" /></div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-ink">Email Address</div>
                <div className="text-[11px] text-ink-muted truncate">{user?.email}</div>
              </div>
            </div>
            {user?.email_verified ? (
              <CheckCircle2 className="w-5 h-5 text-sage-600 shrink-0" />
            ) : (
              <Button size="xs" variant="soft" onClick={() => sendOtp('email_verify')}>Verify</Button>
            )}
          </div>

          <div className="rounded-xl border border-surface-border bg-surface/60 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white border border-surface-border flex items-center justify-center text-ink-secondary"><Phone className="w-4 h-4" /></div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-ink">Mobile Number</div>
                <div className="text-[11px] text-ink-muted truncate">{user?.phone}</div>
              </div>
            </div>
            {user?.phone_verified ? (
              <CheckCircle2 className="w-5 h-5 text-sage-600 shrink-0" />
            ) : (
              <Button size="xs" variant="soft" onClick={() => sendOtp('phone_verify')}>Verify</Button>
            )}
          </div>
        </div>

        {otpTarget && (
          <div className="rounded-xl bg-sage-50 border border-sage-100 p-4 flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1">
              <div className="text-xs font-semibold text-sage-700 mb-1.5">
                Enter 6-digit code for {otpTarget === 'email_verify' ? 'email' : 'mobile'} (Demo: <span className="font-mono font-bold">{otpDemo}</span>)
              </div>
              <Input icon={KeyRound} value={otpInput} onChange={(e) => setOtpInput(e.target.value)} placeholder="6-digit OTP" />
            </div>
            <Button onClick={verifyOtp} loading={verifying}>Confirm OTP</Button>
          </div>
        )}
      </Card>

      {/* Profile Form */}
      <Card className="p-6">
        <h2 className="text-[15px] font-bold text-ink mb-4">Personal & Medical Details</h2>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <Input label="Phone Number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select label="Blood Group" value={form.blood_group} onChange={(e) => setForm({ ...form, blood_group: e.target.value })}>
              {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
            </Select>
            <Input label="Age" type="number" min="18" max="65" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} />
            <Select label="Donor Availability" value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value })}>
              <option value="available">Available</option>
              <option value="unavailable">Unavailable</option>
            </Select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })}>
              {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            <Input label="Neighborhood / Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="e.g., Bandra West" />
          </div>
          <div className="flex justify-end pt-2">
            <Button type="submit" icon={Save} loading={saving}>Save Changes</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
