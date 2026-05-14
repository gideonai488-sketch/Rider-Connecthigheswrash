import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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

    const { amount, currency = 'USD' } = await req.json()

    if (!amount || typeof amount !== 'number' || amount <= 0) {
      return new Response(
        JSON.stringify({ error: 'amount must be a positive number' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    )

    // Identify the calling rider
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid or expired token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Ensure rider has a default payout account
    const { data: account, error: acctError } = await supabase
      .from('rider_payout_accounts')
      .select('id, bank_name, account_number')
      .eq('rider_id', user.id)
      .eq('is_default', true)
      .single()

    if (acctError || !account) {
      return new Response(
        JSON.stringify({ error: 'No default payout account configured. Add one in Settings > Payout Accounts.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Check minimum payout threshold (e.g. $1)
    if (amount < 1) {
      return new Response(
        JSON.stringify({ error: 'Minimum payout amount is 1.00' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Insert payout request
    const { data: payout, error: insertError } = await supabase
      .from('payouts')
      .insert({
        rider_id: user.id,
        amount,
        currency,
        status: 'pending',
      })
      .select()
      .single()

    if (insertError) {
      return new Response(
        JSON.stringify({ error: insertError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Create in-app notification for the rider
    await supabase.from('notifications').insert({
      user_id: user.id,
      type: 'payout',
      title: 'Payout Requested',
      body: `Your request for ${currency} ${amount.toFixed(2)} has been submitted and is being processed.`,
      data: { payout_id: payout.id },
    })

    return new Response(
      JSON.stringify({ payout }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
