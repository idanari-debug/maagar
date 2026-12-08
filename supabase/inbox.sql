-- המאגר: תיבת קליטה לתשלומי אפל פיי, והקשחה של הרשאות הטבלאות.
--
-- איך זה עובד:
-- 1. האפליקציה יוצרת במכשיר זוג מפתחות. המפתח הפרטי נשמר רק בכספת המוצפנת.
--    לשרת עולים רק המפתח הציבורי וגיבוב של קוד סודי שנמצא בקיצור הדרך באייפון.
-- 2. אחרי תשלום, הקיצור שולח לפונקציה בשרת סכום ושם בית עסק, עם הקוד הסודי.
-- 3. הפונקציה מצפינה אותם מיד במפתח הציבורי ושומרת רק מידע מוצפן.
--    אפילו מי ששולט בשרת לא יכול לפתוח אותו בלי המפתח הפרטי שבכספת.
-- 4. בפתיחה הבאה האפליקציה פותחת, שומרת כתנועה מוצפנת בכספת, ומוחקת מהתיבה.

-- ---------- הקשחה: אין קיצוץ טבלה, אין טריגרים ואין מחיקה ישירה ----------
revoke all on public.money_keys, public.money_docs from anon;
revoke truncate, references, trigger, delete on public.money_keys, public.money_docs from authenticated;

-- ---------- המפתח הציבורי של התיבה וגיבוב הקוד הסודי ----------
create table if not exists public.money_inbox_keys (
  owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  pub_jwk text not null check (length(pub_jwk) < 1000),
  created_at timestamptz not null default now()
);

-- ---------- התיבה: רק מידע מוצפן, ולזמן קצר ----------
create table if not exists public.money_inbox (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  enc text not null check (enc like 'b1.%' and length(enc) < 2000),
  created_at timestamptz not null default now()
);
create index if not exists money_inbox_owner_idx on public.money_inbox (owner, created_at);

alter table public.money_inbox_keys enable row level security;
alter table public.money_inbox enable row level security;

revoke all on public.money_inbox_keys, public.money_inbox from anon, authenticated;
grant select, insert, update on public.money_inbox_keys to authenticated;
grant select, delete on public.money_inbox to authenticated;

-- הבעלים בלבד, ורק אחרי אימות דו־שלבי
create policy "mfa required inbox keys" on public.money_inbox_keys as restrictive for all to authenticated
  using ((select private.mfa_ok())) with check ((select private.mfa_ok()));
create policy "own inbox keys select" on public.money_inbox_keys for select to authenticated using ((select auth.uid()) = owner);
create policy "own inbox keys insert" on public.money_inbox_keys for insert to authenticated with check ((select auth.uid()) = owner);
create policy "own inbox keys update" on public.money_inbox_keys for update to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);

create policy "mfa required inbox" on public.money_inbox as restrictive for all to authenticated
  using ((select private.mfa_ok())) with check ((select private.mfa_ok()));
create policy "own inbox select" on public.money_inbox for select to authenticated using ((select auth.uid()) = owner);
create policy "own inbox delete" on public.money_inbox for delete to authenticated using ((select auth.uid()) = owner);
-- אין מדיניות הוספה: רק הפונקציה בשרת מכניסה לתיבה.

-- ניקוי: מה שלא נאסף תוך 30 יום נמחק (מוצפן ממילא, אבל אין סיבה לשמור)
create or replace function private.money_inbox_purge() returns void language sql security definer set search_path = '' as $$
  delete from public.money_inbox where created_at < now() - interval '30 days';
$$;
revoke all on function private.money_inbox_purge() from public, anon, authenticated;
select cron.schedule('maagar-inbox-purge', '17 3 * * *', 'select private.money_inbox_purge()');
