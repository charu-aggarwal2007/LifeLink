import React, { useState, useEffect } from 'react';
import { Mail, Lock, User, Phone, MapPin, ShieldCheck, KeyRound, ArrowRight, Heart, Activity } from 'lucide-react';
import { Modal, Button, Input, Select } from '../ui/Primitives.jsx';
import { Logo } from '../ui/Logo.jsx';
import { BLOOD_GROUPS, CITIES, DEMO_ACCOUNTS } from '../../lib/constants.js';
import { api, setToken } from '../../lib/api.js';
import { useToast } from '../ui/Toast.jsx';

export function AuthModal({ open, onClose, initialMode = 'login', initialRole = 'donor', onSuccess }) {
  const toast = useToast();
  const [mode, setMode] = useState(initialMode); // login | register | verify | forgot | reset
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Login
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register
  const [role, setRole] = useState(initialRole);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState('25');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [city, setCity] = useState('Mumbai');
  const [location, setLocation] = useState('');

  // OTP Verification
  const [demoCodes, setDemoCodes] = useState(null);
  const [emailOtp, setEmailOtp] = useState('');
  const [phoneOtp, setPhoneOtp] = useState('');
  const [pendingUser, setPendingUser] = useState(null);

  // Forgot/Reset
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetDemoCode, setResetDemoCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setRole(initialRole);
      setError('');
    }
  }, [open, initialMode, initialRole]);

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.post('/auth/login', { email, password });
      setToken(data.token);
      toast.success(`Welcome back, ${data.user.name.split(' ')[0]}`, `Signed in as ${data.user.role}.`);
      onSuccess?.(data.user);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function quickDemoLogin(acc) {
    setEmail(acc.email);
    setPassword(acc.pass);
    setError('');
    setLoading(true);
    try {
      const data = await api.post('/auth/login', { email: acc.email, password: acc.pass });
      setToken(data.token);
      toast.success(`Signed in as ${acc.label}`, acc.desc);
      onSuccess?.(data.user);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.post('/auth/register', {
        name,
        email,
        phone,
        password,
        role,
        age: role === 'donor' ? Number(age) : null,
        blood_group: bloodGroup,
        city,
        location: location || city,
      });
      setToken(data.token);
      setPendingUser(data.user);
      setDemoCodes(data.demo_verification_codes);
      setEmailOtp(data.demo_verification_codes?.email_code || '');
      setPhoneOtp(data.demo_verification_codes?.phone_code || '');
      setMode('verify');
      toast.info('Account created', 'Please verify your email and mobile number.');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      let latestUser = pendingUser;
      if (emailOtp.trim()) {
        const res1 = await api.post('/auth/verify-otp', { purpose: 'email_verify', code: emailOtp.trim() });
        latestUser = res1.user;
      }
      if (phoneOtp.trim()) {
        const res2 = await api.post('/auth/verify-otp', { purpose: 'phone_verify', code: phoneOtp.trim() });
        latestUser = res2.user;
      }
      toast.success('Verification complete', 'Your email and mobile number are verified.');
      onSuccess?.(latestUser);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleForgot(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.post('/auth/forgot-password', { email: resetEmail });
      setResetDemoCode(data.demo_code);
      setResetCode(data.demo_code);
      setMode('reset');
      toast.info('Reset code sent', 'Demo reset code has been auto-filled below.');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleReset(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/reset-password', {
        email: resetEmail,
        code: resetCode,
        newPassword,
      });
      toast.success('Password updated', 'Sign in using your new password.');
      setEmail(resetEmail);
      setPassword('');
      setMode('login');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} size="sm">
      <div className="mb-5 text-center flex flex-col items-center">
        <Logo size="md" />
        <h3 className="text-xl font-bold text-ink mt-4 tracking-tight">
          {mode === 'login' && 'Sign in to LifeLink'}
          {mode === 'register' && 'Create your account'}
          {mode === 'verify' && 'Verify email & mobile'}
          {mode === 'forgot' && 'Reset your password'}
          {mode === 'reset' && 'Set a new password'}
        </h3>
        <p className="text-xs text-ink-muted mt-1">
          {mode === 'login' && 'Access your donor, patient, or administrator dashboard.'}
          {mode === 'register' && 'Join our verified network connecting donors and hospitals.'}
          {mode === 'verify' && 'Enter the 6-digit verification codes issued for your account.'}
          {mode === 'forgot' && 'Enter your email to receive a 6-digit recovery code.'}
          {mode === 'reset' && 'Confirm your code and choose a strong new password.'}
        </p>
      </div>

      {error && (
        <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-crimson-50 border border-crimson-200 text-xs font-semibold text-crimson-700">
          {error}
        </div>
      )}

      {mode === 'login' && (
        <form onSubmit={handleLogin} className="space-y-3.5">
          <Input
            label="Email address"
            type="email"
            icon={Mail}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
          <Input
            label="Password"
            type="password"
            icon={Lock}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
            required
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setResetEmail(email);
                setError('');
                setMode('forgot');
              }}
              className="text-xs font-semibold text-crimson-600 hover:text-crimson-700"
            >
              Forgot password?
            </button>
          </div>
          <Button type="submit" className="w-full" size="lg" loading={loading} icon={ArrowRight}>
            Sign In
          </Button>

          <div className="pt-3 border-t border-surface-border">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted text-center mb-2.5">
              One-Click Demo Access
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.role}
                  type="button"
                  onClick={() => quickDemoLogin(acc)}
                  className="px-2.5 py-2 rounded-xl border border-surface-border bg-surface hover:border-crimson-300 hover:bg-crimson-50/60 transition-all text-center"
                >
                  <div className="text-xs font-bold text-ink">{acc.label}</div>
                  <div className="text-[10px] text-ink-muted truncate mt-0.5">
                    {acc.role === 'admin' ? 'Manage all' : acc.role === 'donor' ? 'O+ Donor' : 'A- Patient'}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <p className="text-center text-xs text-ink-muted pt-2">
            New to LifeLink?{' '}
            <button
              type="button"
              onClick={() => {
                setError('');
                setMode('register');
              }}
              className="font-semibold text-crimson-600 hover:text-crimson-700"
            >
              Create an account
            </button>
          </p>
        </form>
      )}

      {mode === 'register' && (
        <form onSubmit={handleRegister} className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5 mb-1">
            {[
              { id: 'donor', label: 'Blood Donor', icon: Heart, desc: 'Donate & respond' },
              { id: 'patient', label: 'Patient / Seeker', icon: Activity, desc: 'Request & track' },
            ].map((item) => {
              const Icon = item.icon;
              const active = role === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRole(item.id)}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                    active
                      ? 'border-crimson-600 bg-crimson-50/70'
                      : 'border-surface-border bg-white hover:bg-surface'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      active ? 'bg-crimson-600 text-white' : 'bg-surface-muted text-ink-muted'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-ink">{item.label}</div>
                    <div className="text-[10px] text-ink-muted">{item.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <Input label="Full Name" icon={User} value={name} onChange={(e) => setName(e.target.value)} placeholder="Aarav Sharma" required />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Email" type="email" icon={Mail} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@email.com" required />
            <Input label="Mobile Number" icon={Phone} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98xxx xxxxx" required />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <Select label="Blood Group" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </Select>
            <Input label="Age" type="number" min="18" max="65" value={age} onChange={(e) => setAge(e.target.value)} required={role === 'donor'} />
            <Select label="City" value={city} onChange={(e) => setCity(e.target.value)}>
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <Input label="Area / Location" icon={MapPin} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g., Bandra West" />
          <Input label="Password" type="password" icon={Lock} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min. 6 characters" required />

          <Button type="submit" className="w-full mt-1" size="lg" loading={loading}>
            Create Account
          </Button>
          <p className="text-center text-xs text-ink-muted pt-1">
            Already registered?{' '}
            <button type="button" onClick={() => setMode('login')} className="font-semibold text-crimson-600 hover:text-crimson-700">
              Sign in
            </button>
          </p>
        </form>
      )}

      {mode === 'verify' && (
        <form onSubmit={handleVerify} className="space-y-4">
          {demoCodes && (
            <div className="rounded-xl bg-sage-50 border border-sage-100 p-3 text-xs text-sage-700">
              <div className="font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> Demo OTP Generated
              </div>
              <div className="mt-1 font-mono">
                Email: <strong>{demoCodes.email_code}</strong> • Mobile: <strong>{demoCodes.phone_code}</strong>
              </div>
            </div>
          )}
          <Input label="Email Verification Code" icon={Mail} value={emailOtp} onChange={(e) => setEmailOtp(e.target.value)} placeholder="6-digit code" required />
          <Input label="Mobile Verification Code" icon={Phone} value={phoneOtp} onChange={(e) => setPhoneOtp(e.target.value)} placeholder="6-digit code" required />
          <Button type="submit" className="w-full" size="lg" loading={loading}>
            Verify & Continue
          </Button>
          <button
            type="button"
            onClick={() => {
              onSuccess?.(pendingUser);
              onClose();
            }}
            className="w-full text-xs text-ink-muted hover:text-ink font-medium"
          >
            Skip for now (verify later in Settings)
          </button>
        </form>
      )}

      {mode === 'forgot' && (
        <form onSubmit={handleForgot} className="space-y-4">
          <Input label="Registered Email" type="email" icon={Mail} value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} placeholder="you@example.com" required />
          <Button type="submit" className="w-full" size="lg" loading={loading}>
            Send Reset Code
          </Button>
          <button type="button" onClick={() => setMode('login')} className="w-full text-xs font-semibold text-ink-muted hover:text-ink">
            Back to Sign In
          </button>
        </form>
      )}

      {mode === 'reset' && (
        <form onSubmit={handleReset} className="space-y-3.5">
          {resetDemoCode && (
            <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 text-xs text-blue-700 font-medium">
              Demo recovery code: <strong className="font-mono">{resetDemoCode}</strong>
            </div>
          )}
          <Input label="6-Digit Recovery Code" icon={KeyRound} value={resetCode} onChange={(e) => setResetCode(e.target.value)} required />
          <Input label="New Password" type="password" icon={Lock} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Min. 6 characters" required />
          <Button type="submit" className="w-full" size="lg" loading={loading}>
            Update Password
          </Button>
        </form>
      )}
    </Modal>
  );
}
