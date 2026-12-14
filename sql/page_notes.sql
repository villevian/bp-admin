-- v7: teacher marks on lesson pages (highlight colours, bold, italic, strikethrough) — used by mark-kit.js.
-- Run once in Supabase ("Business Partner") → SQL Editor → New query → paste → Run. Safe to run again.
-- Students read the marks of a page; only the teacher key (table admin_keys) can change them.

create table if not exists public.page_notes (
  site text not null,                       -- the student's site, e.g. 'bp-pavlo'
  page text not null,                       -- page inside the site, e.g. 'lessons/8-2/all/lesson.html'
  data jsonb not null default '[]'::jsonb,  -- list of marks: {id, s (style), q (text), pre, suf}
  updated_at timestamptz not null default now(),
  primary key (site, page)
);
alter table public.page_notes enable row level security;
revoke all on public.page_notes from anon, authenticated;

create or replace function public.get_page_notes(p_site text, p_page text) returns jsonb
language sql security definer set search_path = public as $$
  select coalesce((select n.data from public.page_notes n where n.site = p_site and n.page = p_page), '[]'::jsonb);
$$;

create or replace function public.admin_set_page_notes(p_key text, p_site text, p_page text, p_data jsonb) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare t timestamptz := now();
begin
  if not exists(select 1 from public.admin_keys where key = p_key) then raise exception 'wrong teacher key'; end if;
  if jsonb_typeof(coalesce(p_data, '[]'::jsonb)) <> 'array' then raise exception 'marks must be a list'; end if;
  if length(coalesce(p_data, '[]'::jsonb)::text) > 300000 then raise exception 'too many marks on one page'; end if;
  if coalesce(p_site, '') = '' or coalesce(p_page, '') = '' then raise exception 'site and page are needed'; end if;
  insert into public.page_notes(site, page, data, updated_at) values (p_site, p_page, coalesce(p_data, '[]'::jsonb), t)
  on conflict (site, page) do update set data = excluded.data, updated_at = t;
  return t;
end $$;

revoke all on function public.get_page_notes(text, text) from public;
revoke all on function public.admin_set_page_notes(text, text, text, jsonb) from public;
grant execute on function public.get_page_notes(text, text) to anon;
grant execute on function public.admin_set_page_notes(text, text, text, jsonb) to anon;
