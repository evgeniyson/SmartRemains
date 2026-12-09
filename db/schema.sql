-- SmartRemains: схема базы. Скрипт идемпотентный, его можно запускать повторно.

create table if not exists users (
  id            serial primary key,
  username      text not null unique,
  name          text not null,
  password_hash text not null,
  role          text not null default 'staff' check (role in ('admin', 'staff')),
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

create table if not exists suppliers (
  id    serial primary key,
  slug  text not null unique,
  name  text not null,
  sort  int  not null default 0
);

create table if not exists products (
  id          serial primary key,
  supplier_id int not null references suppliers(id),
  name        text not null,
  unit        text not null default 'шт',
  stock       numeric(12,3) not null default 0,
  min_stock   numeric(12,3) not null default 0,
  image       text,
  sort        int not null default 0,
  archived    boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists products_supplier_idx on products (supplier_id, sort);

create table if not exists deliveries (
  id            serial primary key,
  supplier_id   int not null references suppliers(id),
  delivered_on  date not null default current_date,
  note          text,
  created_by    int references users(id),
  created_at    timestamptz not null default now(),
  updated_by    int references users(id),
  updated_at    timestamptz
);
create index if not exists deliveries_date_idx on deliveries (delivered_on desc, id desc);

create table if not exists delivery_items (
  id           serial primary key,
  delivery_id  int not null references deliveries(id) on delete cascade,
  product_id   int not null references products(id),
  qty          numeric(12,3) not null check (qty > 0),
  unique (delivery_id, product_id)
);

-- Журнал всех изменений остатков: кто, когда, на сколько.
create table if not exists movements (
  id           bigserial primary key,
  product_id   int not null references products(id),
  kind         text not null check (kind in ('delivery', 'delivery_edit', 'delivery_delete', 'count', 'adjust')),
  delta        numeric(12,3) not null,
  stock_after  numeric(12,3) not null,
  delivery_id  int,
  user_id      int references users(id),
  created_at   timestamptz not null default now()
);
create index if not exists movements_created_idx on movements (created_at desc, id desc);
create index if not exists movements_product_idx on movements (product_id, created_at desc);
