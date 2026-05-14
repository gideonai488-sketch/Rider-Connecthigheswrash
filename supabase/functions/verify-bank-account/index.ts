const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const PAYSTACK_BASE = 'https://api.paystack.co'

// Paystack recipient type + currency per country
const COUNTRY_CONFIG: Record<string, { type: string; currency: string }> = {
  NG: { type: 'nuban',  currency: 'NGN' },
  GH: { type: 'ghipss', currency: 'GHS' },
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const secret = Deno.env.get('PAYSTACK_SECRET_KEY')
  if (!secret) {
    return new Response(
      JSON.stringify({ error: 'PAYSTACK_SECRET_KEY not configured' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }

  const paystackHeaders = {
    Authorization: `Bearer ${secret}`,
    'Content-Type': 'application/json',
  }

  try {
    if (req.method === 'POST') {
      const body = await req.json()
      const { account_number, bank_code, account_name, country = 'NG' } = body

      if (!account_number || !bank_code) {
        return new Response(
          JSON.stringify({ error: 'account_number and bank_code are required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      const cfg = COUNTRY_CONFIG[country] ?? COUNTRY_CONFIG.NG

      // For Nigeria: use /bank/resolve (fast, no side effects)
      if (cfg.type === 'nuban') {
        const res = await fetch(
          `${PAYSTACK_BASE}/bank/resolve?account_number=${account_number}&bank_code=${bank_code}`,
          { headers: paystackHeaders }
        )
        const data = await res.json()
        if (!data.status) {
          return new Response(
            JSON.stringify({ error: data.message ?? 'Account not found' }),
            { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          )
        }
        return new Response(
          JSON.stringify({
            account_name: data.data.account_name,
            account_number: data.data.account_number,
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      // For Ghana (ghipss) and other non-NUBAN countries:
      // Create a transfer recipient — this validates the account AND returns the account name.
      // The recipient_code is returned to the client so link-bank-account can reuse it.
      const name = account_name?.trim() || 'Account Holder'
      const recipientRes = await fetch(`${PAYSTACK_BASE}/transferrecipient`, {
        method: 'POST',
        headers: paystackHeaders,
        body: JSON.stringify({
          type: cfg.type,
          name,
          account_number,
          bank_code,
          currency: cfg.currency,
        }),
      })
      const recipientData = await recipientRes.json()

      if (!recipientData.status) {
        return new Response(
          JSON.stringify({ error: recipientData.message ?? 'Could not verify account' }),
          { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      const details = recipientData.data?.details ?? {}
      const resolvedName = details.account_name || recipientData.data?.name || name

      return new Response(
        JSON.stringify({
          account_name: resolvedName,
          account_number: details.account_number || account_number,
          recipient_code: recipientData.data?.recipient_code,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    return new Response(
      JSON.stringify({ error: 'Method not allowed' }),
      { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
