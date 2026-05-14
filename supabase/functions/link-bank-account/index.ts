import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const PAYSTACK_BASE = 'https://api.paystack.co'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing Authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const secret = Deno.env.get('PAYSTACK_SECRET_KEY')
    if (!secret) {
      return new Response(
        JSON.stringify({ error: 'PAYSTACK_SECRET_KEY not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Identify the calling rider from their JWT
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    )
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid or expired token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const { account_number, bank_code, bank_name, account_name, set_default } = await req.json()

    if (!account_number || !bank_code || !bank_name || !account_name) {
      return new Response(
        JSON.stringify({ error: 'account_number, bank_code, bank_name, account_name are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // 1. Create a Paystack transfer recipient
    const recipientRes = await fetch(`${PAYSTACK_BASE}/transferrecipient`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'nuban',
        name: account_name,
        account_number,
        bank_code,
        currency: 'NGN',
      }),
    })
    const recipientData = await recipientRes.json()
    if (!recipientData.status) {
      return new Response(
        JSON.stringify({ error: recipientData.message ?? 'Failed to create transfer recipient' }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const recipient_code: string = recipientData.data.recipient_code

    // 2. Check if this rider already has accounts (first one becomes default)
    const { data: existingAccounts } = await supabase
      .from('rider_payout_accounts')
      .select('id')
      .eq('rider_id', user.id)

    const isFirst = !existingAccounts || existingAccounts.length === 0
    const makeDefault = set_default === true || isFirst

    // 3. If making default, un-default others
    if (makeDefault) {
      await supabase
        .from('rider_payout_accounts')
        .update({ is_default: false })
        .eq('rider_id', user.id)
    }

    // 4. Save to DB
    const { data: account, error: insertError } = await supabase
      .from('rider_payout_accounts')
      .insert({
        rider_id: user.id,
        bank_name,
        bank_code,
        account_number,
        account_name,
        paystack_recipient_code: recipient_code,
        is_default: makeDefault,
      })
      .select()
      .single()

    if (insertError) {
      return new Response(
        JSON.stringify({ error: insertError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // 5. Update riders table shortcut fields
    if (makeDefault) {
      await supabase.from('riders').update({
        bank_name,
        bank_code,
        bank_account: account_number,
      }).eq('id', user.id)
    }

    return new Response(
      JSON.stringify({ account }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
