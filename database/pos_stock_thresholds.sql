-- Acik Iz POS: threshold Low Stock, disimpan berasingan daripada rekod pergerakan stok.
-- Jalankan hanya selepas semakan dan kelulusan pemilik.
create table if not exists public.niaga_stok_minimum (
  barang_id uuid primary key references public.niaga_barang(id) on delete cascade,
  paras_minimum numeric(14,3) not null default 0 check (paras_minimum >= 0),
  updated_at timestamptz not null default now()
);
alter table public.niaga_stok_minimum enable row level security;
revoke all on table public.niaga_stok_minimum from anon, public;
grant select, insert, update, delete on table public.niaga_stok_minimum to authenticated;
drop policy if exists niaga_stok_minimum_baca on public.niaga_stok_minimum;
drop policy if exists niaga_stok_minimum_tambah on public.niaga_stok_minimum;
drop policy if exists niaga_stok_minimum_ubah on public.niaga_stok_minimum;
drop policy if exists niaga_stok_minimum_buang on public.niaga_stok_minimum;
create policy niaga_stok_minimum_baca on public.niaga_stok_minimum for select to authenticated
using ((select auth.uid()) = 'ff8e6bcf-d733-48db-b11c-c9ec2aced5f8'::uuid);
create policy niaga_stok_minimum_tambah on public.niaga_stok_minimum for insert to authenticated
with check ((select auth.uid()) = 'ff8e6bcf-d733-48db-b11c-c9ec2aced5f8'::uuid);
create policy niaga_stok_minimum_ubah on public.niaga_stok_minimum for update to authenticated
using ((select auth.uid()) = 'ff8e6bcf-d733-48db-b11c-c9ec2aced5f8'::uuid)
with check ((select auth.uid()) = 'ff8e6bcf-d733-48db-b11c-c9ec2aced5f8'::uuid);
create policy niaga_stok_minimum_buang on public.niaga_stok_minimum for delete to authenticated
using ((select auth.uid()) = 'ff8e6bcf-d733-48db-b11c-c9ec2aced5f8'::uuid);
