-- המאגר: שתי טבלאות בפרויקט של המגירה, באותו דפוס אבטחה בדיוק.
-- בשרת יש רק מידע מוצפן. כל שורה שייכת לבעלים שלה בלבד, ונדרש אימות דו־שלבי.

create table if not exists public.money_keys (
  owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  kdf_salt text not null,
  kdf_iterations integer not null,
  wrapped_key_password text not null,
  recovery_salt text not null,
  wrapped_key_recovery text not null,
  key_check text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.money_docs (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  enc text not null check (enc like 'v1.%' and length(enc) < 200000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists money_docs_owner_idx on public.money_docs (owner, updated_at desc);

-- חותמת עדכון בצד השרת, כדי שאי אפשר יהיה לזייף אותה מהמכשיר
create or replace function private.money_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists money_docs_touch on public.money_docs;
create trigger money_docs_touch before insert or update on public.money_docs for each row execute function private.money_touch();
drop trigger if exists money_keys_touch on public.money_keys;
create trigger money_keys_touch before insert or update on public.money_keys for each row execute function private.money_touch();

alter table public.money_keys enable row level security;
alter table public.money_docs enable row level security;
revoke all on public.money_keys, public.money_docs from anon;

-- בעלים בלבד
create policy "own money keys select" on public.money_keys for select to authenticated using ((select auth.uid()) = owner);
create policy "own money keys insert" on public.money_keys for insert to authenticated with check ((select auth.uid()) = owner);
create policy "own money keys update" on public.money_keys for update to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
create policy "own money docs select" on public.money_docs for select to authenticated using ((select auth.uid()) = owner);
create policy "own money docs insert" on public.money_docs for insert to authenticated with check ((select auth.uid()) = owner);
create policy "own money docs update" on public.money_docs for update to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
-- אין מחיקה מהמכשיר: רשומה נמחקת בסימון, כמו סל מחזור

-- אימות דו־שלבי חובה (אותה פונקציה שכבר שומרת על המגירה)
create policy "mfa required money keys" on public.money_keys as restrictive for all to authenticated using ((select private.mfa_ok())) with check ((select private.mfa_ok()));
create policy "mfa required money docs" on public.money_docs as restrictive for all to authenticated using ((select private.mfa_ok())) with check ((select private.mfa_ok()));
