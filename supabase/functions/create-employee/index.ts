
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const respond = (body: object, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
      },
    })

  try {
    const authorization = req.headers.get('Authorization')

    if (!authorization) {
      return respond({ error: 'Unauthorized.' }, 401)
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    // Verify the currently logged-in user.
    const userClient = createClient(supabaseUrl, anonKey, {
      global: {
        headers: { Authorization: authorization },
      },
    })

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser()

    if (authError || !user) {
      return respond({ error: 'Invalid session.' }, 401)
    }

    // Verify that the caller is an administrator.
    const adminClient = createClient(supabaseUrl, serviceKey)

    const { data: profile, error: profileError } =
      await adminClient
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

    if (profileError || profile?.role !== 'admin') {
      return respond({ error: 'Only admins can add employees.' }, 403)
    }

    const body = await req.json()

    const {
      firstName,
      lastName,
      middleInitial,
      phone,
      street,
      barangay,
      city,
      province,
      postalCode,
      email,
      password,
      department,
    } = body

    if (
      !firstName?.trim() ||
      !lastName?.trim() ||
      !phone?.trim() ||
      !street?.trim() ||
      !barangay?.trim() ||
      !city?.trim() ||
      !province?.trim() ||
      !postalCode?.trim() ||
      !email?.trim() ||
      !password
    ) {
      return respond({ error: 'Please complete all required fields.' }, 400)
    }

    if (!['Management', 'Delivery'].includes(department)) {
      return respond({ error: 'Invalid department.' }, 400)
    }

    if (password.length < 8) {
      return respond({ error: 'Password must be at least 8 characters.' }, 400)
    }

    // Create employee account using the trusted Admin API.
    const { data, error } = await adminClient.auth.admin.createUser({
      email: email.trim(),
      password,
      email_confirm: true,

      app_metadata: {
        account_type: 'employee',
      },

      user_metadata: {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        middle_initial: middleInitial?.trim() || '',
        phone: phone.trim(),
        street: street.trim(),
        barangay: barangay.trim(),
        city: city.trim(),
        province: province.trim(),
        postal_code: postalCode.trim(),
        full_name: `${firstName.trim()} ${lastName.trim()}`,
        department,
      },
    })

    if (error) {
      return respond({ error: error.message }, 400)
    }

    // Write the profile here instead of relying only on the provision_employee_profile
    // trigger. Without that trigger (or with a signup trigger that runs first), the
    // profile is left as role 'user' and the employee shows up as a customer.
    // The service role passes guard_profile_role, and aa_enforce_new_profile_role keeps
    // the role because app_metadata.account_type is 'employee'.
    const userId = data.user.id
    const address = [street, barangay, city, province, postalCode]
      .map((part: string) => part.trim())
      .filter(Boolean)
      .join(', ')

    const { error: profileWriteError } = await adminClient
      .from('profiles')
      .upsert({
        id: userId,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        middle_initial: middleInitial?.trim() || null,
        phone: phone.trim(),
        address,
        role: 'employee',
        department,
      }, { onConflict: 'id' })

    const { data: saved } = await adminClient
      .from('profiles')
      .select('role, department')
      .eq('id', userId)
      .maybeSingle()

    if (profileWriteError || saved?.role !== 'employee' || saved?.department !== department) {
      // Don't leave a half-made account behind that can log in as a customer.
      await adminClient.auth.admin.deleteUser(userId)
      return respond({
        error: `The account could not be set up as a ${department} employee`
          + `${profileWriteError ? `: ${profileWriteError.message}` : '.'} Nothing was saved.`,
      }, 500)
    }

    return respond({
      message: 'Employee created successfully.',
      userId,
      role: saved.role,
      department: saved.department,
    })
  } catch (error) {
    return respond({
      error: error instanceof Error
        ? error.message
        : 'Unexpected server error.',
    }, 500)
  }
})
