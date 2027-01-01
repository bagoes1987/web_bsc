-- ============================================================
-- Belitang Swimming Club — Supabase PostgreSQL Schema
-- Jalankan SQL ini di Supabase Dashboard -> SQL Editor saat
-- siap deploy online ke Vercel.
-- ============================================================

create table if not exists public.students (
  id text primary key,
  nama text not null,
  wali text default '',
  no_wa text default '',
  kelas text default 'Reguler',
  hadir_bulan_ini integer default 0,
  sisa_pertemuan integer default 0,
  catatan text default '',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.invoices (
  inv_number text primary key,
  student_id text references public.students(id) on delete set null,
  student_name text not null,
  parent_name text default '',
  parent_phone text default '',
  lesson_period text default '',
  inv_date text not null,
  inv_due_date text default '',
  show_due_date boolean default true,
  status text default 'Belum Lunas',
  items jsonb default '[]'::jsonb,
  subtotal numeric default 0,
  discount numeric default 0,
  grand_total numeric default 0,
  dp_amount numeric default 0,
  balance_due numeric default 0,
  bank_name text default 'SeaBank',
  bank_account text default '901596221990',
  bank_holder text default 'Arianto',
  bank_name2 text default 'BRI',
  bank_account2 text default '015201037660501',
  bank_holder2 text default 'Arianto',
  coach_signature text default 'Pengurus Belitang Swimming Club',
  club_website text default '',
  notes text default '',
  quota_added integer default 0,
  saved_at timestamptz default now()
);

create table if not exists public.attendance (
  id text primary key,
  student_id text references public.students(id) on delete set null,
  nama text not null,
  tanggal text not null,
  jam text not null,
  keterangan text default '',
  created_at timestamptz default now()
);

-- Enable Row Level Security with permissive policy for internal admin app
-- (Untuk keamanan produksi, bisa ditambahkan Supabase Auth nanti)
alter table public.students enable row level security;
alter table public.invoices enable row level security;
alter table public.attendance enable row level security;

create policy "Allow all students" on public.students for all using (true) with check (true);
create policy "Allow all invoices" on public.invoices for all using (true) with check (true);
create policy "Allow all attendance" on public.attendance for all using (true) with check (true);
