-- LifeLink PostgreSQL / Supabase Migration Schema
-- Run this in Supabase SQL Editor if migrating from the built-in SQLite backend.

create extension if not exists "pgcrypto";

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  phone text not null,
  name text not null,
  role text not null check (role in ('donor', 'patient', 'admin')),
  password_hash text not null,
  email_verified boolean default false,
  phone_verified boolean default false,
  is_verified boolean default false,
  age int,
  blood_group text check (blood_group in ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  city text,
  location text,
  availability text default 'available' check (availability in ('available', 'unavailable')),
  last_donation_date date,
  total_donations int default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.hospitals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text default 'Blood Bank',
  city text not null,
  address text not null,
  phone text not null,
  email text,
  hours text default '24x7 Open',
  verified boolean default true,
  lat double precision not null,
  lng double precision not null,
  created_at timestamptz default now()
);

create table if not exists public.blood_inventory (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid references public.hospitals(id) on delete cascade,
  blood_group text not null check (blood_group in ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  units int not null default 0,
  batch_code text unique not null,
  collection_date date not null,
  expiry_date date not null,
  status text default 'active' check (status in ('active','reserved','expired','used')),
  updated_at timestamptz default now()
);

create table if not exists public.blood_requests (
  id uuid primary key default gen_random_uuid(),
  request_code text unique not null,
  requester_id uuid references public.users(id) on delete set null,
  patient_name text not null,
  patient_age int,
  patient_gender text,
  blood_group text not null,
  units int not null,
  emergency_level text not null check (emergency_level in ('normal','urgent','critical')),
  hospital_id uuid references public.hospitals(id) on delete set null,
  hospital_name text not null,
  city text not null,
  location text not null,
  contact_name text not null,
  contact_phone text not null,
  contact_email text,
  required_date date not null,
  notes text,
  status text default 'pending' check (status in ('pending','approved','donor_found','completed','cancelled')),
  assigned_donor_id uuid references public.users(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.donation_history (
  id uuid primary key default gen_random_uuid(),
  certificate_code text unique not null,
  donor_id uuid references public.users(id) on delete cascade,
  hospital_id uuid references public.hospitals(id) on delete set null,
  hospital_name text not null,
  blood_group text not null,
  units int default 1,
  donation_date date not null,
  recipient_ref text,
  status text default 'completed',
  created_at timestamptz default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete cascade,
  role_target text,
  title text not null,
  message text not null,
  category text default 'info' check (category in ('emergency','request','inventory','donation','info')),
  is_read boolean default false,
  created_at timestamptz default now()
);
