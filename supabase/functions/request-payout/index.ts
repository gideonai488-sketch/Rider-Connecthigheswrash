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

    const { amount, currency = 'NGN' } = await req.json()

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

    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid or expired token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Get default payout account with Paystack recipient code
    const { data: account, error: acctError } = await supabase
      .from('rider_payout_accounts')
      .select('id, bank_name, account_number, account_name, paystack_recipient_code')
      .eq('rider_id', user.id)
      .eq('is_default', true)
      .single()

    if (acctError || !account) {
      return new Response(
        JSON.stringify({ error: 'No default payout account. Add one in Settings > Payout Accounts.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (!account.paystack_recipient_code) {
      return new Response(
        JSON.stringify({ error: 'Your bank account is not verified with Paystack. Please re-add it from Settings > Payout Accounts.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Rider earns 80% — amount is in Naira, Paystack expects kobo (× 100)
    const riderCut = Math.floor(amount * 0.80)
    const amountKobo = riderCut * 100

    if (amountKobo < 100) {
      return new Response(
        JSON.stringify({ error: 'Minimum payout is ₦1.00' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Insert payout record first (pending)
    const { data: payout, error: insertError } = await supabase
      .from('payouts')
      .insert({
        rider_id: user.id,
        amount: riderCut,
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

    // Initiate Paystack transfer
    const transferRes = await fetch(`${PAYSTACK_BASE}/transfer`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        source: 'balance',
        amount: amountKobo,
        recipient: account.paystack_recipient_code,
        reason: `Highest Wash rider payout — ${new Date().toISOString().slice(0, 10)}`,
        reference: `payout_${payout.id}`,
        currency,
      }),
    })
    const transferData = await transferRes.json()

    if (!transferData.status) {
      // Mark payout as failed in DB
      await supabase.from('payouts').update({ status: 'failed' }).eq('id', payout.id)
      return new Response(
        JSON.stringify({ error: transferData.message ?? 'Paystack transfer failed' }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Update payout with Paystack transfer code
    const transferCode = transferData.data?.transfer_code
    await supabase.from('payouts').update({
      status: transferData.data?.status === 'success' ? 'paid' : 'processing',
      paystack_transfer_code: transferCode,
    }).eq('id', payout.id)

    // Notify the rider
    await supabase.from('notifications').insert({
      user_id: user.id,
      type: 'payout',
      title: 'Payout Initiated',
      body: `₦${riderCut.toLocaleString()} is on its way to ${account.bank_name} •••${account.account_number.slice(-4)}.`,
      data: { payout_id: payout.id, transfer_code: transferCode },
    })

    return new Response(
      JSON.stringify({ payout: { ...payout, transfer_code: transferCode } }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
