export function ruanganSchema(sql, section) {
  if (section === "glossary") return [
    sql`create table if not exists khazanah_kata(id text primary key, word text not null, normalized text not null unique, meaning text not null)`,
  ];
  if (section === "history") return [
    sql`create table if not exists tawarikh(tid text primary key references translations(id) on delete cascade, title text not null default '', body text not null)`,
  ];
  return [
    sql`create table if not exists wacana_posts(id text primary key, parent_id text references wacana_posts(id) on delete cascade, guest_name text not null, body text not null, visitor_hash text not null, is_admin boolean not null default false, created_at timestamptz not null default now())`,
    sql`alter table wacana_posts add column if not exists is_admin boolean not null default false`,
    sql`create index if not exists wacana_threads_idx on wacana_posts(parent_id, created_at desc)`,
    sql`create index if not exists wacana_visitor_idx on wacana_posts(visitor_hash, created_at desc)`,
  ];
}
