-- Personal installation. Create the owner's Auth account before applying.
-- Fail closed if there is no single unambiguous owner. Resolve their UUID
-- at install time, never commit a real email or account ID to source control.
do $restrict$
declare
  owner_id uuid;
begin
  select id into strict owner_id from auth.users where deleted_at is null;
  execute format(
    'create policy vocarank_owner_only on public.user_progress as restrictive for all to authenticated using ((select auth.uid()) = %L::uuid) with check ((select auth.uid()) = %L::uuid)',
    owner_id,owner_id
  );
  execute format(
    'create policy vocarank_owner_only on public.answer_logs as restrictive for all to authenticated using ((select auth.uid()) = %L::uuid) with check ((select auth.uid()) = %L::uuid)',
    owner_id,owner_id
  );
end
$restrict$;
