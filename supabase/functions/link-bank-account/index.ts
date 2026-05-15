import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const PAYSTACK_BASE = 'https://api.paystack.co'

const COUNTRY_CONFIG: Record<string, { type: string; currency: string }> = {
  NG: { type: 'nuban',  currency: 'NGN' },
  GH: { type: 'ghipss', currency: 'GHS' },
}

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

    const {
      account_number,
      bank_code,
      bank_name,
      account_name: providedAccountName,
      set_default,
      country = 'NG',
      recipient_code: existingRecipientCode,
    } = await req.json()

    if (!account_number || !bank_code || !bank_name) {
      return new Response(
        JSON.stringify({ error: 'account_number, bank_code and bank_name are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const cfg = COUNTRY_CONFIG[country] ?? COUNTRY_CONFIG.NG

    let recipient_code: string = existingRecipientCode ?? ''
    let account_name: string = providedAccountName?.trim() ?? ''

    if (!recipient_code) {
      // For Nigeria: resolve account name first via /bank/resolve (no side effects)
      if (cfg.type === 'nuban' && !account_name) {
        const resolveRes = await fetch(
          `${PAYSTACK_BASE}/bank/resolve?account_number=${account_number}&bank_code=${bank_code}`,
          { headers: { Authorization: `Bearer ${secret}` } }
        )
        const resolveData = await resolveRes.json()
        if (resolveData.status && resolveData.data?.account_name) {
          account_name = resolveData.data.account_name
        }
      }

      // Create transfer recipient
      const recipientRes = await fetch(`${PAYSTACK_BASE}/transferrecipient`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secret}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: cfg.type,
          name: account_name || 'Account Holder',
          account_number,
          bank_code,
          currency: cfg.currency,
        }),
      })
      const recipientData = await recipientRes.json()
      if (!recipientData.status) {
        return new Response(
          JSON.stringify({ error: recipientData.message ?? 'Failed to create transfer recipient' }),
          { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }
      recipient_code = recipientData.data.recipient_code

      // For non-NUBAN countries, extract account name from recipient response
      if (!account_name) {
        const details = recipientData.data?.details ?? {}
        account_name = details.account_name || recipientData.data?.name || 'Account Holder'
      }
    }

    const { data: existingAccounts } = await supabase
      .from('rider_payout_accounts')
      .select('id')
      .eq('rider_id', user.id)

    const isFirst = !existingAccounts || existingAccounts.length === 0
    const makeDefault = set_default === true || isFirst

    if (makeDefault) {
      await supabase
        .from('rider_payout_accounts')
        .update({ is_default: false })
        .eq('rider_id', user.id)
    }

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
