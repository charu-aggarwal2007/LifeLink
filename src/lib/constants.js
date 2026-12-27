export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const CITIES = ['Mumbai', 'Delhi', 'Bengaluru', 'Hyderabad', 'Pune', 'Chennai'];

export const COMPATIBILITY = {
  'O-': { donateTo: ['All Groups'], receiveFrom: ['O-'], label: 'Universal Donor' },
  'O+': { donateTo: ['O+', 'A+', 'B+', 'AB+'], receiveFrom: ['O+', 'O-'], label: 'Most Common' },
  'A-': { donateTo: ['A+', 'A-', 'AB+', 'AB-'], receiveFrom: ['A-', 'O-'], label: 'Rare Type' },
  'A+': { donateTo: ['A+', 'AB+'], receiveFrom: ['A+', 'A-', 'O+', 'O-'], label: 'High Demand' },
  'B-': { donateTo: ['B+', 'B-', 'AB+', 'AB-'], receiveFrom: ['B-', 'O-'], label: 'Rare Type' },
  'B+': { donateTo: ['B+', 'AB+'], receiveFrom: ['B+', 'B-', 'O+', 'O-'], label: 'High Demand' },
  'AB-': { donateTo: ['AB+', 'AB-'], receiveFrom: ['AB-', 'A-', 'B-', 'O-'], label: 'Rarest Type' },
  'AB+': { donateTo: ['AB+'], receiveFrom: ['All Groups'], label: 'Universal Recipient' },
};

export const EMERGENCY_META = {
  normal: {
    label: 'Normal',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    dotClass: 'bg-slate-400',
  },
  urgent: {
    label: 'Urgent',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  critical: {
    label: 'Critical',
    badgeClass: 'bg-crimson-50 text-crimson-700 border-crimson-200',
    dotClass: 'bg-crimson-600 animate-pulse',
  },
};

export const REQUEST_STATUS_META = {
  pending: {
    label: 'Pending',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  approved: {
    label: 'Approved',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  donor_found: {
    label: 'Donor Found',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  completed: {
    label: 'Completed',
    badgeClass: 'bg-sage-50 text-sage-700 border-sage-100',
  },
  cancelled: {
    label: 'Cancelled',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

export const STOCK_STATUS_META = {
  healthy: {
    label: 'Healthy Stock',
    badgeClass: 'bg-sage-50 text-sage-700 border-sage-100',
    barClass: 'bg-sage-600',
  },
  low: {
    label: 'Low Stock',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    barClass: 'bg-amber-500',
  },
  critical: {
    label: 'Critical',
    badgeClass: 'bg-crimson-50 text-crimson-700 border-crimson-200',
    barClass: 'bg-crimson-600',
  },
};

export const FAQS = [
  {
    q: 'Who is eligible to donate blood?',
    a: 'Healthy individuals aged 18 to 65 years, weighing at least 50 kg (110 lbs), with hemoglobin levels above 12.5 g/dL can donate whole blood every 90 days (men) or 120 days (women).',
  },
  {
    q: 'How does LifeLink verify blood banks and donors?',
    a: 'Partner hospitals and blood banks are license-verified before appearing with a green Verified badge. Individual donors complete email, mobile OTP, and administrator review. Unverified donor listings are clearly labeled for transparency.',
  },
  {
    q: 'How quickly are emergency blood requests broadcasted?',
    a: 'When a request is marked Urgent or Critical, LifeLink immediately alerts compatible donors in the same city and notifies partner blood banks and admins in real time.',
  },
  {
    q: 'How long does a blood donation appointment take?',
    a: 'The actual blood draw takes only 8 to 10 minutes. Including registration, quick medical screening, and post-donation refreshments, expect about 35 to 45 minutes total.',
  },
  {
    q: 'Can I download a certificate after donating?',
    a: 'Yes. Every completed donation logged in LifeLink automatically generates a verifiable digital Donation Certificate in your Donation History tab, ready to print or save as PDF.',
  },
];

export const TESTIMONIALS = [
  {
    name: 'Dr. Kavita Sundaram',
    role: 'Chief Medical Officer, Apollo Blood Centre',
    quote: 'LifeLink cut our emergency O-Negative sourcing time from nearly four hours to under 25 minutes. The inventory expiry alerts alone prevent critical wastage.',
  },
  {
    name: 'Rohan Kulkarni',
    role: 'Verified O+ Donor • 8 Donations',
    quote: 'Instead of random group messages, I get notified only when someone nearby genuinely needs my blood type. The digital certificates and eligibility tracking make giving effortless.',
  },
  {
    name: 'Meera Nair',
    role: 'Patient Family Member, Mumbai',
    quote: 'During my son’s emergency surgery, LifeLink clearly showed verified hospital stock and matched us with two donors within minutes. It truly saved us in a terrifying moment.',
  },
];

export const DEMO_ACCOUNTS = [
  { role: 'admin', label: 'Admin', email: 'admin@lifelink.org', pass: 'Admin@123', desc: 'Dr. Ananya Deshmukh' },
  { role: 'donor', label: 'Donor', email: 'donor@lifelink.org', pass: 'Donor@123', desc: 'Rohan Kulkarni (O+)' },
  { role: 'patient', label: 'Patient', email: 'patient@lifelink.org', pass: 'Patient@123', desc: 'Meera Nair (A-)' },
];

export const EMERGENCY_HELPLINES = [
  { number: '108', label: 'National Ambulance', desc: '24/7 free emergency medical response', priority: 'primary' },
  { number: '112', label: 'Unified Emergency', desc: 'Police, Fire & Ambulance dispatch', priority: 'primary' },
  { number: '102', label: 'Maternal & Infant', desc: 'Dedicated pregnancy & newborn transport', priority: 'secondary' },
  { number: '104', label: 'Blood & Health Desk', desc: 'Blood bank directory & medical advice', priority: 'secondary' },
  { number: '+9118001205433', display: '+91 1800-120-LIFE', label: 'LifeLink Rapid Desk', desc: '24/7 blood courier & hospital coordination', priority: 'secondary' },
];

export const AMBULANCE_TYPES = [
  { id: 'ALS', label: 'ALS — Advanced Life Support', desc: 'Ventilator, cardiac monitor & paramedic', eta: '8–12 min' },
  { id: 'BLS', label: 'BLS — Basic Life Support', desc: 'Oxygen, stretcher & EMT crew', eta: '6–10 min' },
  { id: 'Cardiac', label: 'Cardiac / ICU Mobile', desc: 'Critical trauma & defibrillator care', eta: '10–14 min' },
  { id: 'BloodCourier', label: 'Blood Transport Express', desc: 'Cold-chain unit courier to hospital', eta: '12–18 min' },
];

export const DISPATCH_STATUS_META = {
  dispatched: { label: 'Dispatched', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  en_route: { label: 'En Route', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
  arrived: { label: 'Arrived', badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  completed: { label: 'Completed', badgeClass: 'bg-sage-50 text-sage-700 border-sage-100' },
  cancelled: { label: 'Cancelled', badgeClass: 'bg-slate-100 text-slate-600 border-slate-200' },
};
