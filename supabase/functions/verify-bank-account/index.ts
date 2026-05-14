const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const PAYSTACK_BASE = 'https://api.paystack.co'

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
    const url = new URL(req.url)
    const action = url.searchParams.get('action')

    // ── List banks ──────────────────────────────────────────────────────────
    if (req.method === 'GET' && action === 'list_banks') {
      const country = url.searchParams.get('country') ?? 'nigeria'
      const res = await fetch(
        `${PAYSTACK_BASE}/bank?country=${country}&perPage=100&use_cursor=false`,
        { headers: paystackHeaders }
      )
      const data = await res.json()
      if (!data.status) {
        return new Response(
          JSON.stringify({ error: data.message ?? 'Failed to fetch banks' }),
          { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }
      const banks = (data.data as any[]).map((b) => ({
        id: b.id,
        name: b.name,
        code: b.code,
        slug: b.slug,
      }))
      return new Response(
        JSON.stringify({ banks }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // ── Resolve account number ───────────────────────────────────────────────
    if (req.method === 'POST') {
      const body = await req.json()
      const { account_number, bank_code } = body

      if (!account_number || !bank_code) {
        return new Response(
          JSON.stringify({ error: 'account_number and bank_code are required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      const resolveUrl = `${PAYSTACK_BASE}/bank/resolve?account_number=${account_number}&bank_code=${bank_code}`
      const res = await fetch(resolveUrl, { headers: paystackHeaders })
      const data = await res.json()

      if (!data.status) {
        // Return the full Paystack response so clients can show the real error
        return new Response(
          JSON.stringify({
            error: data.message ?? 'Could not verify account',
            paystack_status: res.status,
            paystack_raw: data,
          }),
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
