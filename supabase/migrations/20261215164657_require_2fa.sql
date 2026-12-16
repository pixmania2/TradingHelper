-- Security hardening (15 Dec 2026).
-- 1. Rows are readable and writable only from a session that passed the
--    authenticator code (aal2). A stolen password alone sees nothing.
create policy "Require two-step sign-in"
  on public.items as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2')
  with check ((select auth.jwt() ->> 'aal') = 'aal2');

-- 2. Signed-in users keep only the four row operations RLS governs.
revoke truncate, references, trigger on public.items from authenticated;

-- 3. The RLS auto-enable event trigger function is not meant to be called over the API.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
