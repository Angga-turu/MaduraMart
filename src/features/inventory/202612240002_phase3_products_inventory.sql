-- MaduraMart Phase 3: categories, products, stock movements
begin;
create table if not exists public.categories (
 id uuid primary key default gen_random_uuid(),
 store_id uuid not null references public.stores(id) on delete cascade,
 name text not null check (char_length(trim(name)) between 1 and 80),
 created_at timestamptz not null default now(),
 unique(store_id,name), unique(id,store_id)
);
create table if not exists public.products (
 id uuid primary key default gen_random_uuid(),
 store_id uuid not null references public.stores(id) on delete cascade,
 category_id uuid,
 name text not null check(char_length(trim(name)) between 1 and 160),
 sku text not null check(char_length(trim(sku)) between 1 and 64),
 barcode text,
 unit text not null default 'pcs',
 cost_price numeric(14,2) not null default 0 check(cost_price >= 0),
 selling_price numeric(14,2) not null default 0 check(selling_price >= 0),
 stock_quantity numeric(14,3) not null default 0 check(stock_quantity >= 0),
 min_stock numeric(14,3) not null default 0 check(min_stock >= 0),
 is_active boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(store_id,sku),
 constraint products_category_same_store foreign key(category_id,store_id)
 references public.categories(id,store_id) on delete set null (category_id)
);
create unique index if not exists products_store_barcode_unique
 on public.products(store_id,barcode) where barcode is not null and trim(barcode)<>'';
create table if not exists public.stock_movements (
 id uuid primary key default gen_random_uuid(),
 store_id uuid not null references public.stores(id) on delete cascade,
 product_id uuid not null,
 movement_type text not null check(movement_type in ('in','out','adjustment')),
 quantity_change numeric(14,3) not null check(quantity_change <> 0),
 stock_before numeric(14,3) not null check(stock_before >= 0),
 stock_after numeric(14,3) not null check(stock_after >= 0),
 note text,
 performed_by uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(),
 constraint stock_product_same_store foreign key(product_id,store_id)
 references public.products(id,store_id) on delete restrict
);
create index if not exists products_store_name_idx on public.products(store_id,name);
create index if not exists stock_movements_store_created_idx on public.stock_movements(store_id,created_at desc);

create or replace function public.set_product_updated_at()
returns trigger language plpgsql set search_path=''
as $$ begin new.updated_at=now(); return new; end; $$;
drop trigger if exists products_updated_at on public.products;
create trigger products_updated_at before update on public.products
for each row execute function public.set_product_updated_at();

create or replace function public.adjust_product_stock(p_product_id uuid,p_quantity_change numeric,p_note text default null)
returns numeric language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_store uuid; v_role text; v_before numeric(14,3); v_after numeric(14,3);
begin
 if v_user is null then raise exception 'Anda harus login.'; end if;
 if p_quantity_change is null or p_quantity_change=0 then raise exception 'Jumlah perubahan stok tidak boleh nol.'; end if;
 select store_id,stock_quantity into v_store,v_before from public.products where id=p_product_id for update;
 if not found then raise exception 'Produk tidak ditemukan.'; end if;
 select role into v_role from public.store_members where store_id=v_store and user_id=v_user;
 if coalesce(v_role,'') not in ('owner','admin','supervisor') then raise exception 'Anda tidak memiliki izin mengubah stok.'; end if;
 v_after:=v_before+p_quantity_change;
 if v_after<0 then raise exception 'Stok tidak boleh menjadi negatif.'; end if;
 update public.products set stock_quantity=v_after where id=p_product_id;
 insert into public.stock_movements(store_id,product_id,movement_type,quantity_change,stock_before,stock_after,note,performed_by)
 values(v_store,p_product_id,case when p_quantity_change>0 then 'in' else 'out' end,p_quantity_change,
 v_before,v_after,nullif(trim(coalesce(p_note,'')),''),v_user);
 return v_after;
end; $$;

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.stock_movements enable row level security;
drop policy if exists categories_read_members on public.categories;
create policy categories_read_members on public.categories for select to authenticated
using(public.is_store_member(store_id));
drop policy if exists categories_write_managers on public.categories;
create policy categories_write_managers on public.categories for all to authenticated
using(public.is_store_manager(store_id)) with check(public.is_store_manager(store_id));
drop policy if exists products_read_members on public.products;
create policy products_read_members on public.products for select to authenticated
using(public.is_store_member(store_id));
drop policy if exists products_insert_managers on public.products;
create policy products_insert_managers on public.products for insert to authenticated
with check(public.is_store_manager(store_id));
drop policy if exists products_update_managers on public.products;
create policy products_update_managers on public.products for update to authenticated
using(public.is_store_manager(store_id)) with check(public.is_store_manager(store_id));
drop policy if exists products_delete_managers on public.products;
create policy products_delete_managers on public.products for delete to authenticated
using(public.is_store_manager(store_id));
drop policy if exists stock_read_members on public.stock_movements;
create policy stock_read_members on public.stock_movements for select to authenticated
using(public.is_store_member(store_id));
revoke all on public.categories,public.products,public.stock_movements from anon,authenticated;
grant select,insert,update,delete on public.categories to authenticated;
grant select,insert,update,delete on public.products to authenticated;
grant select on public.stock_movements to authenticated;
revoke execute on function public.adjust_product_stock(uuid,numeric,text) from public,anon;
grant execute on function public.adjust_product_stock(uuid,numeric,text) to authenticated;
commit;
