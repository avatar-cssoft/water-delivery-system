-- CREATE (OR REPAIR) A TEST CUSTOMER ACCOUNT
--
-- Run in the Supabase SQL Editor. Not a migration: it creates one login for testing.
-- 1. Replace the four values in the `params` block below. Use an email you control
--    and a password of 8 to 16 characters. Don't commit real values back to the repo.
-- 2. Run the whole script. It's safe to run again with the same email: it keeps the
--    existing login and only fills in what's missing (it never changes the password
--    of an account that already exists).
--
-- What you get: a confirmed email login (no verification email needed), a customer
-- profile (role 'user'), and one default saved address in Irisan, which is in the
-- Avatar station's delivery zone, so checkout can be tested straight away.
--
-- Remove the account afterwards in Authentication -> Users. Its profile and saved
-- addresses go with it; orders it placed are kept with no account linked.
do $$
declare
  -- ---------------------------------------------------------------- params
  v_email      text := 'test.customer@example.com';   -- REPLACE
  v_password   text := '';                             -- REPLACE: put the password between the quotes (8 to 16 characters)
  v_first_name text := 'Test';
  v_last_name  text := 'Customer';
  v_phone      text := '+639170000000';                 -- +639XXXXXXXXX
  -- ------------------------------------------------------------------------
  v_user_id uuid;
  v_created boolean := false;
begin
  if v_password = '' or v_email = 'test.customer@example.com' then
    raise exception 'Set v_email and v_password at the top of the script first.';
  end if;
  if length(v_password) not between 8 and 16 then
    raise exception 'The password must be 8 to 16 characters.';
  end if;

  select id into v_user_id from auth.users where lower(email) = lower(v_email);

  if v_user_id is null then
    v_user_id := gen_random_uuid();
    v_created := true;

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new,
      email_change_token_current, reauthentication_token
    ) values (
      '00000000-0000-0000-0000-000000000000', v_user_id, 'authenticated', 'authenticated',
      lower(v_email), extensions.crypt(v_password, extensions.gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}'::jsonb,
      jsonb_build_object('first_name', v_first_name, 'last_name', v_last_name, 'test_account', true),
      now(), now(),
      '', '', '', '', '', ''
    );

    -- Email/password logins need a matching identity row.
    insert into auth.identities (
      provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) values (
      v_user_id::text, v_user_id,
      jsonb_build_object('sub', v_user_id::text, 'email', lower(v_email), 'email_verified', true),
      'email', now(), now(), now()
    );
  else
    -- Make sure an existing test login can sign in without the verification email.
    update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now())
    where id = v_user_id;
  end if;

  -- A signup trigger may already have made the profile; fill it in either way.
  -- The role stays 'user': an existing employee or admin profile is never downgraded.
  insert into public.profiles (id, first_name, last_name, phone, address, role)
  values (v_user_id, v_first_name, v_last_name, v_phone,
          '1 Test Street, Irisan, Baguio City, Benguet, 2600', 'user')
  on conflict (id) do update
    set first_name = coalesce(nullif(public.profiles.first_name, ''), excluded.first_name),
        last_name  = coalesce(nullif(public.profiles.last_name, ''), excluded.last_name),
        phone      = coalesce(public.profiles.phone, excluded.phone),
        address    = coalesce(public.profiles.address, excluded.address);

  -- One default saved address, only if the account has none.
  if not exists (select 1 from public.addresses a where a.user_id = v_user_id) then
    insert into public.addresses (
      user_id, recipient_name, phone, label, address_line, barangay, city, province,
      postal_code, is_default
    ) values (
      v_user_id, v_first_name || ' ' || v_last_name, v_phone, 'Home', '1 Test Street',
      'Irisan', 'Baguio City', 'Benguet', '2600', true
    );
  end if;

  raise notice '% test customer % (id %).',
    case when v_created then 'Created' else 'Updated' end, lower(v_email), v_user_id;
end;
$$;

-- Check the result: role 'user', email confirmed, one saved address. This lists the
-- accounts this script created; an existing login it only repaired won't appear here.
select u.email, u.email_confirmed_at is not null as confirmed, p.role, p.first_name, p.last_name,
       (select count(*) from public.addresses a where a.user_id = u.id) as saved_addresses
from auth.users u
join public.profiles p on p.id = u.id
where u.raw_user_meta_data->>'test_account' = 'true'
order by u.created_at desc;
