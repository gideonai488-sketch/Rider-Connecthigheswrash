-- ============================================================
-- Highest Wash Rider – Complete Supabase Schema
-- Run this in your Supabase project via SQL Editor
-- ============================================================

-- ─────────────────────────────────────────────────────────────
-- EXTENSIONS
-- ─────────────────────────────────────────────────────────────
create extension if not exists "uuid-ossp";

-- ─────────────────────────────────────────────────────────────
-- ENUM TYPES
-- ─────────────────────────────────────────────────────────────
do $$ begin
  create type order_status as enum (
    'broadcast', 'accepted', 'washing', 'ready_for_rider',
    'assigned', 'picked_up', 'delivered', 'cancelled'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type kyc_kind as enum ('license', 'id', 'vehicle', 'insurance');
exception when duplicate_object then null; end $$;

do $$ begin
  create type document_status as enum ('pending', 'approved', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type payout_status as enum ('pending', 'processing', 'completed', 'failed');
exception when duplicate_object then null; end $$;

-- ─────────────────────────────────────────────────────────────
-- TABLE: profiles
-- Mirrors auth.users; auto-created by trigger on sign-up
-- ─────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  full_name     text,
  email         text,
  phone         text,
  country       text,
  country_code  text,
  city          text,
  area          text,
  currency      text default 'USD',
  avatar_url    text,
  created_at    timestamptz default now() not null,
  updated_at    timestamptz default now() not null
);

alter table public.profiles enable row level security;
create policy "Users can view own profile"   on public.profiles for select using (auth.uid() = id);
create policy "Users can insert own profile" on public.profiles for insert with check (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);

-- ─────────────────────────────────────────────────────────────
-- TABLE: riders
-- Extended rider data; auto-created alongside profile
-- ─────────────────────────────────────────────────────────────
create table if not exists public.riders (
  id                       uuid primary key references auth.users(id) on delete cascade,
  vehicle_type             text,
  plate_number             text,
  country_code             text,
  city                     text,
  area                     text,
  lat                      double precision,
  lng                      double precision,
  is_online                boolean default false not null,
  rating                   numeric(3,2) default 5.00,
  bank_code                text,
  bank_account             text,
  bank_name                text,
  paystack_subaccount_code text,
  push_token               text,
  created_at               timestamptz default now() not null,
  updated_at               timestamptz default now() not null
);

alter table public.riders enable row level security;
create policy "Riders can view own record"   on public.riders for select using (auth.uid() = id);
create policy "Riders can update own record" on public.riders for update using (auth.uid() = id);
create policy "Riders can insert own record" on public.riders for insert with check (auth.uid() = id);

-- ─────────────────────────────────────────────────────────────
-- TABLE: rider_documents
-- KYC document uploads per rider
-- ─────────────────────────────────────────────────────────────
create table if not exists public.rider_documents (
  id         uuid primary key default uuid_generate_v4(),
  rider_id   uuid not null references public.riders(id) on delete cascade,
  kind       kyc_kind not null,
  status     document_status default 'pending' not null,
  file_url   text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null,
  unique(rider_id, kind)
);

alter table public.rider_documents enable row level security;
create policy "Riders can view own docs"   on public.rider_documents for select using (auth.uid() = rider_id);
create policy "Riders can insert own docs" on public.rider_documents for insert with check (auth.uid() = rider_id);
create policy "Riders can update own docs" on public.rider_documents for update using (auth.uid() = rider_id);

-- ─────────────────────────────────────────────────────────────
-- TABLE: hw_orders
-- Core delivery orders
-- ─────────────────────────────────────────────────────────────
create table if not exists public.hw_orders (
  id               uuid primary key default uuid_generate_v4(),
  rider_id         uuid references public.riders(id) on delete set null,
  customer_id      uuid references auth.users(id) on delete set null,
  merchant_id      uuid references auth.users(id) on delete set null,
  status           order_status default 'broadcast' not null,
  delivery_fee     numeric(10,2),
  rider_payout     numeric(10,2),
  distance_km      numeric(6,2),
  eta_minutes      integer,
  currency         text default 'USD',
  pickup_address   text,
  pickup_lat       double precision,
  pickup_lng       double precision,
  merchant_address text,
  merchant_lat     double precision,
  merchant_lng     double precision,
  notes            text,
  delivered_at     timestamptz,
  created_at       timestamptz default now() not null,
  updated_at       timestamptz default now() not null
);

create index if not exists idx_hw_orders_rider_id  on public.hw_orders(rider_id);
create index if not exists idx_hw_orders_status    on public.hw_orders(status);
create index if not exists idx_hw_orders_customer  on public.hw_orders(customer_id);

alter table public.hw_orders enable row level security;
create policy "Riders can view assigned orders" on public.hw_orders for select
  using (auth.uid() = rider_id or status = 'broadcast');
create policy "Riders can update assigned orders" on public.hw_orders for update
  using (auth.uid() = rider_id);

-- ─────────────────────────────────────────────────────────────
-- TABLE: hw_order_items
-- Line items belonging to an order
-- ─────────────────────────────────────────────────────────────
create table if not exists public.hw_order_items (
  id           uuid primary key default uuid_generate_v4(),
  order_id     uuid not null references public.hw_orders(id) on delete cascade,
  service_name text not null,
  quantity     integer default 1 not null,
  price        numeric(10,2) default 0 not null,
  created_at   timestamptz default now() not null
);

create index if not exists idx_hw_order_items_order on public.hw_order_items(order_id);

alter table public.hw_order_items enable row level security;
create policy "Riders can view items for their orders" on public.hw_order_items for select
  using (
    exists (
      select 1 from public.hw_orders o
      where o.id = order_id and (o.rider_id = auth.uid() or o.status = 'broadcast')
    )
  );

-- ─────────────────────────────────────────────────────────────
-- TABLE: order_tracking
-- GPS breadcrumb trail per order
-- ─────────────────────────────────────────────────────────────
create table if not exists public.order_tracking (
  id         uuid primary key default uuid_generate_v4(),
  order_id   uuid not null references public.hw_orders(id) on delete cascade,
  stage      text not null,
  lat        double precision,
  lng        double precision,
  note       text,
  created_at timestamptz default now() not null
);

create index if not exists idx_order_tracking_order on public.order_tracking(order_id);

alter table public.order_tracking enable row level security;
create policy "Riders can insert tracking events" on public.order_tracking for insert
  with check (
    exists (select 1 from public.hw_orders o where o.id = order_id and o.rider_id = auth.uid())
  );
create policy "Riders can view tracking for their orders" on public.order_tracking for select
  using (
    exists (select 1 from public.hw_orders o where o.id = order_id and o.rider_id = auth.uid())
  );

-- ─────────────────────────────────────────────────────────────
-- TABLE: messages
-- Per-order rider ↔ customer chat
-- ─────────────────────────────────────────────────────────────
create table if not exists public.messages (
  id         uuid primary key default uuid_generate_v4(),
  order_id   uuid not null references public.hw_orders(id) on delete cascade,
  sender_id  uuid not null references auth.users(id) on delete cascade,
  body       text not null,
  created_at timestamptz default now() not null
);

create index if not exists idx_messages_order on public.messages(order_id);

alter table public.messages enable row level security;
create policy "Chat participants can view messages" on public.messages for select
  using (
    exists (
      select 1 from public.hw_orders o
      where o.id = order_id
        and (o.rider_id = auth.uid() or o.customer_id = auth.uid())
    )
  );
create policy "Chat participants can send messages" on public.messages for insert
  with check (
    auth.uid() = sender_id and
    exists (
      select 1 from public.hw_orders o
      where o.id = order_id
        and (o.rider_id = auth.uid() or o.customer_id = auth.uid())
    )
  );

-- ─────────────────────────────────────────────────────────────
-- TABLE: notifications
-- Push / in-app notifications per user
-- ─────────────────────────────────────────────────────────────
create table if not exists public.notifications (
  id         uuid primary key default uuid_generate_v4(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  type       text not null,
  title      text not null,
  body       text,
  data       jsonb,
  read       boolean default false not null,
  created_at timestamptz default now() not null
);

create index if not exists idx_notifications_user on public.notifications(user_id);
create index if not exists idx_notifications_read  on public.notifications(user_id, read);

alter table public.notifications enable row level security;
create policy "Users can view own notifications"   on public.notifications for select using (auth.uid() = user_id);
create policy "Users can update own notifications" on public.notifications for update using (auth.uid() = user_id);

-- ─────────────────────────────────────────────────────────────
-- TABLE: payouts
-- Rider payout requests and history
-- ─────────────────────────────────────────────────────────────
create table if not exists public.payouts (
  id         uuid primary key default uuid_generate_v4(),
  rider_id   uuid not null references public.riders(id) on delete cascade,
  amount     numeric(12,2) not null check (amount > 0),
  currency   text default 'USD' not null,
  status     payout_status default 'pending' not null,
  reference  text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create index if not exists idx_payouts_rider on public.payouts(rider_id);

alter table public.payouts enable row level security;
create policy "Riders can view own payouts"   on public.payouts for select using (auth.uid() = rider_id);
create policy "Riders can insert own payouts" on public.payouts for insert with check (auth.uid() = rider_id);

-- ─────────────────────────────────────────────────────────────
-- TABLE: rider_payout_accounts
-- Saved bank / payout accounts per rider
-- ─────────────────────────────────────────────────────────────
create table if not exists public.rider_payout_accounts (
  id             uuid primary key default uuid_generate_v4(),
  rider_id       uuid not null references public.riders(id) on delete cascade,
  bank_name      text not null,
  bank_code      text,
  account_number text not null,
  account_name   text not null,
  is_default                boolean default false not null,
  paystack_recipient_code   text,
  created_at                timestamptz default now() not null
);

-- Run this if the table already exists without the column:
-- ALTER TABLE public.rider_payout_accounts ADD COLUMN IF NOT EXISTS paystack_recipient_code text;

create index if not exists idx_payout_accounts_rider on public.rider_payout_accounts(rider_id);

alter table public.rider_payout_accounts enable row level security;
create policy "Riders can view own accounts"   on public.rider_payout_accounts for select using (auth.uid() = rider_id);
create policy "Riders can insert own accounts" on public.rider_payout_accounts for insert with check (auth.uid() = rider_id);
create policy "Riders can update own accounts" on public.rider_payout_accounts for update using (auth.uid() = rider_id);
create policy "Riders can delete own accounts" on public.rider_payout_accounts for delete using (auth.uid() = rider_id);

-- ─────────────────────────────────────────────────────────────
-- TRIGGER: auto-create profile + rider on sign-up
-- ─────────────────────────────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', '')
  )
  on conflict (id) do nothing;

  insert into public.riders (id)
  values (new.id)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- TRIGGER: updated_at timestamps
-- ─────────────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at         before update on public.profiles         for each row execute procedure public.set_updated_at();
create trigger trg_riders_updated_at           before update on public.riders           for each row execute procedure public.set_updated_at();
create trigger trg_rider_documents_updated_at  before update on public.rider_documents  for each row execute procedure public.set_updated_at();
create trigger trg_hw_orders_updated_at        before update on public.hw_orders        for each row execute procedure public.set_updated_at();
create trigger trg_payouts_updated_at          before update on public.payouts          for each row execute procedure public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- STORAGE BUCKETS
-- Run these or create via Supabase dashboard > Storage
-- ─────────────────────────────────────────────────────────────

-- Bucket: rider-documents (KYC uploads)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'rider-documents',
  'rider-documents',
  false,
  10485760,  -- 10 MB
  array['image/jpeg','image/jpg','image/png','image/webp','application/pdf']
)
on conflict (id) do nothing;

create policy "Riders can upload own docs" on storage.objects for insert
  with check (bucket_id = 'rider-documents' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Riders can view own docs" on storage.objects for select
  using (bucket_id = 'rider-documents' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Riders can update own docs" on storage.objects for update
  using (bucket_id = 'rider-documents' and auth.uid()::text = (storage.foldername(name))[1]);

-- Bucket: order-proof (delivery confirmation photos)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'order-proof',
  'order-proof',
  false,
  10485760,  -- 10 MB
  array['image/jpeg','image/jpg','image/png','image/webp']
)
on conflict (id) do nothing;

create policy "Riders can upload order proof" on storage.objects for insert
  with check (
    bucket_id = 'order-proof' and
    exists (
      select 1 from public.hw_orders o
      where o.id::text = (storage.foldername(name))[1]
        and o.rider_id = auth.uid()
    )
  );

create policy "Riders can view own order proof" on storage.objects for select
  using (
    bucket_id = 'order-proof' and
    exists (
      select 1 from public.hw_orders o
      where o.id::text = (storage.foldername(name))[1]
        and o.rider_id = auth.uid()
    )
  );

-- ─────────────────────────────────────────────────────────────
-- REALTIME: enable realtime for key tables
-- ─────────────────────────────────────────────────────────────
alter publication supabase_realtime add table public.hw_orders;
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.order_tracking;
