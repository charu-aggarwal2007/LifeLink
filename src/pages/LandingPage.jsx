import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Search,
  Heart,
  ShieldCheck,
  Clock,
  Activity,
  Building2,
  Users,
  ArrowRight,
  ChevronDown,
  PhoneCall,
  CheckCircle2,
  Droplets,
  MapPin,
  Mail,
  AlertTriangle,
  Send,
  Sparkles,
  Ambulance,
} from 'lucide-react';
import { Logo } from '../components/ui/Logo.jsx';
import { Button, Badge, Card, AnimatedNumber, Input, Textarea } from '../components/ui/Primitives.jsx';
import { api } from '../lib/api.js';
import { BLOOD_GROUPS, COMPATIBILITY, FAQS, STOCK_STATUS_META, TESTIMONIALS } from '../lib/constants.js';
import { useToast } from '../components/ui/Toast.jsx';

export function LandingPage({
  user,
  onOpenAuth,
  onEnterApp,
  onSearchBlood,
  onEmergencyRequest,
  onOpenEmergencyHub,
}) {
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [openFaq, setOpenFaq] = useState(0);
  const [contact, setContact] = useState({ name: '', email: '', phone: '', topic: 'General Inquiry', message: '' });
  const [sending, setSending] = useState(false);

  // Interactive Eligibility Quick-Check
  const [eligAge, setEligAge] = useState('24');
  const [eligWeight, setEligWeight] = useState('62');
  const [eligDays, setEligDays] = useState('120');

  useEffect(() => {
    api.get('/public/stats').then(setStats).catch(() => {});
  }, []);

  const isEligible = Number(eligAge) >= 18 && Number(eligAge) <= 65 && Number(eligWeight) >= 50 && Number(eligDays) >= 90;

  async function handleContactSubmit(e) {
    e.preventDefault();
    setSending(true);
    try {
      await api.post('/contact', contact);
      toast.success('Message sent', 'Our care coordination team will reach out shortly.');
      setContact({ name: '', email: '', phone: '', topic: 'General Inquiry', message: '' });
    } catch (err) {
      toast.error('Could not send message', err.message);
    } finally {
      setSending(false);
    }
  }

  const metrics = stats?.network_metrics || {
    donors_display: 14835,
    requests_fulfilled_display: 9415,
    blood_banks_display: 128,
    lives_supported_display: 28691,
  };

  return (
    <div className="min-h-screen bg-surface text-ink">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-surface-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Logo size="md" />
          <nav className="hidden md:flex items-center gap-7 text-[13.5px] font-medium text-ink-secondary">
            <a href="#how-it-works" className="hover:text-ink transition-colors">How it works</a>
            <a href="#availability" className="hover:text-ink transition-colors">Availability</a>
            <a href="#eligibility" className="hover:text-ink transition-colors">Eligibility</a>
            <a href="#faq" className="hover:text-ink transition-colors">FAQ</a>
            <a href="#contact" className="hover:text-ink transition-colors">Contact</a>
          </nav>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="danger"
              icon={Ambulance}
              onClick={() => onOpenEmergencyHub?.('ambulance')}
              className="hidden sm:inline-flex"
            >
              Call Ambulance
            </Button>
            {user ? (
              <Button size="sm" onClick={() => onEnterApp('overview')} icon={ArrowRight}>
                Open Dashboard
              </Button>
            ) : (
              <>
                <Button size="sm" variant="ghost" onClick={() => onOpenAuth('login')}>
                  Sign In
                </Button>
                <Button size="sm" onClick={() => onOpenAuth('register', 'donor')}>
                  Become a Donor
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative bg-white border-b border-surface-border overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.35]"
          style={{
            backgroundImage:
              'radial-gradient(#E6E8EC 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 space-y-6"
          >
            <Badge className="bg-crimson-50 text-crimson-700 border-crimson-200 px-3 py-1">
              <span className="w-1.5 h-1.5 rounded-full bg-crimson-600 animate-pulse" />
              Real-Time Verified Blood Network
            </Badge>
            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-extrabold text-ink tracking-[-0.035em] leading-[1.08]">
              Every Drop Has the Power to{' '}
              <span className="text-crimson-600">Save a Life.</span>
            </h1>
            <p className="text-[17px] text-ink-secondary leading-relaxed max-w-xl">
              LifeLink unites verified blood banks, hospitals, patients, emergency ambulances, and voluntary donors on one precision healthcare platform — turning urgent searches into life-saving matches in minutes.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button size="lg" icon={Search} onClick={onSearchBlood}>
                Find Blood
              </Button>
              <Button
                size="lg"
                variant="secondary"
                icon={Heart}
                onClick={() => (user ? onEnterApp('overview') : onOpenAuth('register', 'donor'))}
              >
                Become a Donor
              </Button>
              <Button
                size="lg"
                variant="danger"
                icon={Ambulance}
                onClick={() => onOpenEmergencyHub?.('ambulance')}
              >
                Call Ambulance
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-5 pt-4 text-xs font-medium text-ink-muted">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-sage-600" /> Verified Hospital Inventory
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-crimson-600" /> 24/7 Emergency Dispatch
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-sage-600" /> Zero Cost for Patients
              </span>
            </div>
          </motion.div>

          {/* Right Healthcare Visual — Clean Live Product Preview */}
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <div className="relative bg-surface rounded-3xl border border-surface-border p-4 sm:p-6 shadow-modal">
              {/* Top Window Chrome */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-crimson-500" />
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <div className="w-2.5 h-2.5 rounded-full bg-sage-600" />
                  <span className="ml-2 text-xs font-semibold text-ink-muted">Live Network Inventory</span>
                </div>
                <Badge className="bg-sage-50 text-sage-700 border-sage-100 text-[11px]">
                  <span className="w-1.5 h-1.5 rounded-full bg-sage-600" /> Synced Live
                </Badge>
              </div>

              {/* Hero Live Mini Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
                {(stats?.inventory_summary?.slice(0, 4) || [
                  { blood_group: 'O+', units: 121, stock_status: 'healthy' },
                  { blood_group: 'A+', units: 90, stock_status: 'healthy' },
                  { blood_group: 'B+', units: 111, stock_status: 'healthy' },
                  { blood_group: 'O-', units: 14, stock_status: 'critical' },
                ]).map((g) => (
                  <div key={g.blood_group} className="bg-white rounded-xl border border-surface-border p-3 shadow-card">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-extrabold text-crimson-700">{g.blood_group}</span>
                      <span
                        className={`w-2 h-2 rounded-full ${
                          g.stock_status === 'critical'
                            ? 'bg-crimson-600 animate-pulse'
                            : g.stock_status === 'low'
                              ? 'bg-amber-500'
                              : 'bg-sage-600'
                        }`}
                      />
                    </div>
                    <div className="text-xl font-extrabold text-ink mt-1.5 tabular-nums">{g.units}</div>
                    <div className="text-[10px] text-ink-muted font-medium">units available</div>
                  </div>
                ))}
              </div>

              {/* Simulated Live Match Card */}
              <div className="bg-white rounded-2xl border border-surface-border p-4 shadow-card space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-crimson-50 text-crimson-600 flex items-center justify-center">
                      <Activity className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-ink">Emergency Match • O- Negative</div>
                      <div className="text-[11px] text-ink-muted">Lilavati Hospital Blood Bank, Mumbai</div>
                    </div>
                  </div>
                  <Badge className="bg-crimson-50 text-crimson-700 border-crimson-200 text-[10px]">Critical</Badge>
                </div>
                <div className="h-2 w-full bg-surface-muted rounded-full overflow-hidden">
                  <div className="h-full w-4/5 bg-sage-600 rounded-full" />
                </div>
                <div className="flex items-center justify-between text-[11px] text-ink-secondary font-medium">
                  <span className="flex items-center gap-1 text-sage-700">
                    <CheckCircle2 className="w-3.5 h-3.5" /> 14 verified donors notified
                  </span>
                  <span>Avg. response 18 min</span>
                </div>
              </div>

              {/* Bottom Pill Strip */}
              <div className="grid grid-cols-2 gap-2.5 mt-4">
                <div className="bg-white rounded-xl border border-surface-border p-3 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-sage-50 text-sage-600 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-ink">Expiry Shield</div>
                    <div className="text-[10px] text-ink-muted">Auto 7-day batch alerts</div>
                  </div>
                </div>
                <div className="bg-white rounded-xl border border-surface-border p-3 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-crimson-50 text-crimson-600 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-ink">Live Geo-Map</div>
                    <div className="text-[10px] text-ink-muted">OpenStreetMap banks</div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Live Statistics Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 relative z-10">
        <div className="bg-white rounded-2xl border border-surface-border shadow-card grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-surface-border">
          {[
            { label: 'Registered Donors', value: metrics.donors_display, suffix: '+', icon: Users },
            { label: 'Blood Requests Fulfilled', value: metrics.requests_fulfilled_display, suffix: '+', icon: CheckCircle2 },
            { label: 'Partner Blood Banks', value: metrics.blood_banks_display, suffix: '', icon: Building2 },
            { label: 'Lives Supported', value: metrics.lives_supported_display, suffix: '+', icon: Heart },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="p-6 flex items-center gap-4">
                <div className="w-11 h-11 rounded-xl bg-crimson-50 text-crimson-600 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-ink tracking-tight">
                    <AnimatedNumber value={stat.value} suffix={stat.suffix} />
                  </div>
                  <div className="text-xs font-medium text-ink-muted mt-0.5">{stat.label}</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="text-xs font-bold uppercase tracking-[0.18em] text-crimson-600 mb-2">
            Simple Process
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">
            How LifeLink Works
          </h2>
          <p className="text-sm sm:text-base text-ink-secondary mt-3">
            Designed to remove friction during critical moments — from verified discovery to certificate delivery.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              step: '01',
              icon: Search,
              title: 'Search Verified Blood Stock',
              desc: 'Filter all 8 blood groups across licensed hospitals, regional blood banks, and verified nearby donors with real distance and expiry status.',
            },
            {
              step: '02',
              icon: Droplets,
              title: 'Submit or Respond to Requests',
              desc: 'Patients submit a guided 5-step request with urgency tagging. Matching donors receive instant alerts and accept with one click.',
            },
            {
              step: '03',
              icon: ShieldCheck,
              title: 'Safe Transfusion & Certificate',
              desc: 'Hospitals coordinate collection, admins track real-time inventory, and donors receive a verifiable digital Appreciation Certificate.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.step} hover className="p-7 flex flex-col">
                <div className="flex items-center justify-between mb-6">
                  <div className="w-12 h-12 rounded-2xl bg-crimson-50 text-crimson-600 flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-3xl font-extrabold text-slate-200 tabular-nums">{item.step}</span>
                </div>
                <h3 className="text-lg font-bold text-ink">{item.title}</h3>
                <p className="text-sm text-ink-secondary leading-relaxed mt-2">{item.desc}</p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Live Blood Group Availability */}
      <section id="availability" className="bg-white border-y border-surface-border py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.18em] text-crimson-600 mb-2">
                Live Network Inventory
              </div>
              <h2 className="text-3xl font-extrabold text-ink tracking-tight">Blood Group Availability</h2>
              <p className="text-sm text-ink-secondary mt-1.5">
                Real-time active units aggregated from verified partner blood banks. Click any group to search.
              </p>
            </div>
            <Button variant="secondary" icon={Search} onClick={onSearchBlood}>
              Full Search Directory
            </Button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {BLOOD_GROUPS.map((bg) => {
              const info = stats?.inventory_summary?.find((s) => s.blood_group === bg);
              const meta = STOCK_STATUS_META[info?.stock_status || 'healthy'];
              const units = info?.units ?? 0;
              return (
                <button
                  key={bg}
                  onClick={() => onSearchBlood(bg)}
                  className="text-left group bg-surface hover:bg-white rounded-2xl border border-surface-border hover:border-crimson-300 p-5 transition-all hover:shadow-card-hover"
                >
                  <div className="flex items-start justify-between">
                    <div className="w-12 h-12 rounded-xl bg-crimson-100 text-crimson-700 group-hover:bg-crimson-600 group-hover:text-white font-extrabold text-lg flex items-center justify-center transition-colors">
                      {bg}
                    </div>
                    <Badge className={`${meta.badgeClass} text-[10px] px-2 py-0.5`}>
                      {info?.stock_status === 'critical' ? 'Critical' : info?.stock_status === 'low' ? 'Low' : 'Available'}
                    </Badge>
                  </div>
                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="text-2xl font-extrabold text-ink tabular-nums">{units}</span>
                    <span className="text-xs text-ink-muted font-medium">units active</span>
                  </div>
                  <div className="mt-2.5 h-1.5 w-full bg-slate-200/80 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${meta.barClass}`}
                      style={{ width: `${Math.max(8, info?.capacity_pct ?? 45)}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-ink-muted mt-2 font-medium">
                    {COMPATIBILITY[bg].label}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Emergency Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="rounded-3xl bg-crimson-700 text-white p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8 relative overflow-hidden">
          <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-crimson-600/50 pointer-events-none" />
          <div className="relative space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
              <AlertTriangle className="w-3.5 h-3.5" /> Emergency Blood Dispatch
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Need blood urgently for a patient in critical care?
            </h2>
            <p className="text-sm sm:text-base text-white/85 leading-relaxed">
              Submit an emergency request now. Our platform flags it at the top of the dispatch queue, alerts verified matching donors in your city, and connects you with partner blood banks.
            </p>
          </div>
          <div className="relative flex flex-wrap gap-3 shrink-0">
            <Button
              size="lg"
              className="bg-white text-crimson-700 hover:bg-crimson-50 border-white"
              icon={Ambulance}
              onClick={() => onOpenEmergencyHub?.('ambulance')}
            >
              Call Ambulance (108)
            </Button>
            <Button
              size="lg"
              className="bg-crimson-800 text-white hover:bg-crimson-900 border-white/25"
              icon={PhoneCall}
              onClick={onEmergencyRequest}
            >
              Emergency Blood Request
            </Button>
          </div>
        </div>
      </section>

      {/* Eligibility & Awareness Section */}
      <section id="eligibility" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-5">
            <div className="text-xs font-bold uppercase tracking-[0.18em] text-crimson-600">
              Donation Awareness
            </div>
            <h2 className="text-3xl font-extrabold text-ink tracking-tight">
              Safe, Screened, and Life-Changing.
            </h2>
            <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">
              One whole-blood donation separates into red cells, plasma, and platelets — meaning 45 minutes of your time can save up to three lives across trauma, surgery, and oncology care.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {[
                { title: 'Age 18 to 65 Years', desc: 'Healthy adults with stable blood pressure and pulse.' },
                { title: 'Minimum 50 kg Weight', desc: 'Ensures safe blood volume collection (350–450 mL).' },
                { title: '90-Day Recovery Gap', desc: 'Wait at least 3 months between whole blood donations.' },
                { title: '100% Sterile Screening', desc: 'Single-use disposable kits plus full lab testing.' },
              ].map((item) => (
                <div key={item.title} className="bg-white rounded-xl border border-surface-border p-4 flex gap-3">
                  <CheckCircle2 className="w-5 h-5 text-sage-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-bold text-ink">{item.title}</div>
                    <div className="text-xs text-ink-muted mt-0.5">{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <Card className="lg:col-span-5 p-6 sm:p-7">
            <div className="flex items-center gap-2.5 mb-5">
              <div className="w-9 h-9 rounded-xl bg-crimson-50 text-crimson-600 flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-ink">Quick Eligibility Check</h3>
                <p className="text-xs text-ink-muted">Instant preliminary check</p>
              </div>
            </div>
            <div className="space-y-3.5">
              <Input label="Your Age (years)" type="number" value={eligAge} onChange={(e) => setEligAge(e.target.value)} />
              <Input label="Weight (kg)" type="number" value={eligWeight} onChange={(e) => setEligWeight(e.target.value)} />
              <Input label="Days Since Last Donation" type="number" value={eligDays} onChange={(e) => setEligDays(e.target.value)} />
              <div
                className={`p-4 rounded-xl border text-sm font-semibold flex items-start gap-2.5 mt-2 ${
                  isEligible
                    ? 'bg-sage-50 border-sage-100 text-sage-700'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                {isEligible ? (
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                )}
                <div>
                  <div>{isEligible ? 'You appear eligible to donate today!' : 'Please wait before donating'}</div>
                  <div className="text-xs font-normal mt-0.5 opacity-90">
                    {isEligible
                      ? 'Register as a verified donor to receive matching nearby alerts.'
                      : 'Donors should be aged 18–65, weigh 50+ kg, and wait 90+ days between donations.'}
                  </div>
                </div>
              </div>
              {isEligible && (
                <Button className="w-full" onClick={() => onOpenAuth('register', 'donor')}>
                  Register as a Donor
                </Button>
              )}
            </div>
          </Card>
        </div>
      </section>

      {/* Testimonials */}
      <section className="bg-white border-y border-surface-border py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <div className="text-xs font-bold uppercase tracking-[0.18em] text-crimson-600 mb-2">
              Community Voices
            </div>
            <h2 className="text-3xl font-extrabold text-ink tracking-tight">
              Trusted by Hospitals, Donors & Families
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t) => (
              <Card key={t.name} className="p-6 flex flex-col justify-between">
                <p className="text-sm text-ink-secondary leading-relaxed">“{t.quote}”</p>
                <div className="mt-6 pt-4 border-t border-surface-border">
                  <div className="text-sm font-bold text-ink">{t.name}</div>
                  <div className="text-xs text-ink-muted mt-0.5">{t.role}</div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center mb-10">
          <div className="text-xs font-bold uppercase tracking-[0.18em] text-crimson-600 mb-2">FAQ</div>
          <h2 className="text-3xl font-extrabold text-ink tracking-tight">Frequently Asked Questions</h2>
        </div>
        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="bg-white rounded-2xl border border-surface-border overflow-hidden">
                <button
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left font-semibold text-sm sm:text-[15px] text-ink hover:bg-surface/60 transition-colors"
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`w-4 h-4 text-ink-muted shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-ink-secondary leading-relaxed border-t border-surface-border/60 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Contact & Support */}
      <section id="contact" className="bg-white border-t border-surface-border py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-5">
            <div className="text-xs font-bold uppercase tracking-[0.18em] text-crimson-600">Contact & Support</div>
            <h2 className="text-3xl font-extrabold text-ink tracking-tight">
              We’re here around the clock.
            </h2>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Partner hospital onboarding, blood drive coordination, or urgent transfusion help — reach our medical support desk anytime.
            </p>
            <div className="space-y-3 pt-2 text-sm text-ink-secondary">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-crimson-50 text-crimson-600 flex items-center justify-center"><PhoneCall className="w-4 h-4" /></div>
                <span>+91 1800-120-LIFE (24/7 Helpline & Ambulance)</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-crimson-50 text-crimson-600 flex items-center justify-center"><Mail className="w-4 h-4" /></div>
                <span>support@lifelink.org</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-crimson-50 text-crimson-600 flex items-center justify-center"><MapPin className="w-4 h-4" /></div>
                <span>Parel Medical Corridor, Mumbai 400012</span>
              </div>
            </div>
          </div>

          <Card className="lg:col-span-7 p-6 sm:p-8">
            <form onSubmit={handleContactSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Full Name" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} placeholder="Your name" required />
                <Input label="Email Address" type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} placeholder="you@example.com" required />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Phone Number" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} placeholder="+91 98xxx xxxxx" />
                <Input label="Topic" value={contact.topic} onChange={(e) => setContact({ ...contact, topic: e.target.value })} />
              </div>
              <Textarea label="Message" value={contact.message} onChange={(e) => setContact({ ...contact, message: e.target.value })} placeholder="How can our team help you?" required />
              <Button type="submit" icon={Send} loading={sending}>
                Send Support Message
              </Button>
            </form>
          </Card>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-ink text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <Logo size="md" light showTagline />
            <p className="text-xs text-white/60 mt-3 max-w-sm">
              A modern healthcare platform connecting donors, patients, hospitals, and verified blood banks.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-xs text-white/75 font-medium">
            <button onClick={onSearchBlood} className="hover:text-white">Find Blood</button>
            <button onClick={onEmergencyRequest} className="hover:text-white">Emergency Request</button>
            <a href="#availability" className="hover:text-white">Inventory</a>
            <a href="#eligibility" className="hover:text-white">Eligibility</a>
            <a href="#faq" className="hover:text-white">FAQ</a>
            <button onClick={() => onOpenAuth('login')} className="hover:text-white">Sign In</button>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 pt-6 border-t border-white/10 text-xs text-white/50 flex flex-col sm:flex-row justify-between gap-2">
          <span>© 2026 LifeLink. All rights reserved.</span>
          <span>Built with React, Tailwind CSS, Express & SQLite</span>
        </div>
      </footer>
    </div>
  );
}
