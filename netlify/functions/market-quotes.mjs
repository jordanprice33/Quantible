// Server-side only. NEVER expose APCA_API_SECRET_KEY through Vite's VITE_ variables.
const SYMBOLS = ['AAPL', 'MSFT', 'NVDA', 'AMD', 'TSLA', 'SMCI'];
export default async function handler(request) {
  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });
  const key = process.env.APCA_API_KEY_ID;
  const secret = process.env.APCA_API_SECRET_KEY;
  if (!key || !secret) return Response.json({ error: 'Market data is not configured on this deployment.' }, { status: 503 });
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    let response;
    try {
      response = await fetch(`https://data.alpaca.markets/v2/stocks/trades/latest?symbols=${SYMBOLS.join(',')}&feed=iex`, {
        headers: { 'APCA-API-KEY-ID': key, 'APCA-API-SECRET-KEY': secret },
        signal: controller.signal,
      });
    } finally { clearTimeout(timeout); }
    if (!response.ok) {
      return Response.json({ error: response.status === 429 ? 'Rate limited by market data provider.' : 'Market data provider unavailable.' }, { status: 502 });
    }
    const data = await response.json();
    const prices = {};
    for (const symbol of SYMBOLS) {
      const trade = data?.trades?.[symbol];
      if (!trade || typeof trade.p !== 'number' || !Number.isFinite(trade.p) || trade.p <= 0) continue;
      const timestamp = new Date(trade.t).getTime();
      if (!Number.isFinite(timestamp) || timestamp > Date.now() + 300000) continue;
      prices[symbol] = { price: trade.p, timestamp: new Date(timestamp).toISOString() };
    }
    return Response.json({ source: 'Alpaca IEX latest trades', prices }, { headers: {
      'Cache-Control': 'public, max-age=20, s-maxage=20',
    }});
  } catch { return Response.json({ error: 'Market data request timed out or failed.' }, { status: 502 }); }
}
export const config = { path: '/api/market-quotes' };
