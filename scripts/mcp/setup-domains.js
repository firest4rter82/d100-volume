async () => {
  const A = 'YOUR_CLOUDFLARE_ACCOUNT_ID', Z = 'YOUR_CLOUDFLARE_ZONE_ID', S = 'd100-gifts';
  const out = {};
  // 1. dashboard on its own custom domain
  out.app = (await cloudflare.request({ method: 'PUT', path: `/accounts/${A}/workers/domains`, body: { hostname: 'app.yourdomain.com', service: S, zone_id: Z, environment: 'production' } })).result;
  // 2. wildcard DNS so any <slug>.yourdomain.com resolves (proxied, so the Worker route catches it)
  const ex = await cloudflare.request({ method: 'GET', path: `/zones/${Z}/dns_records`, query: { name: '*.yourdomain.com' } });
  out.dns = ex.result.length ? ex.result.map(r => r.type + ' ' + r.content) : (await cloudflare.request({ method: 'POST', path: `/zones/${Z}/dns_records`, body: { type: 'AAAA', name: '*', content: '100::', proxied: true, ttl: 1, comment: 'YOUR_AGENCY_NAME gift pages (Worker d100-gifts)' } })).result.id;
  // 3. routes
  const routes = (await cloudflare.request({ method: 'GET', path: `/zones/${Z}/workers/routes` })).result;
  const want = [{ pattern: '*.yourdomain.com/*', script: S }, { pattern: 'www.yourdomain.com/*' }];
  out.routes = [];
  for (const w of want) {
    const have = routes.find(r => r.pattern === w.pattern);
    if (have) { out.routes.push({ existing: have }); continue; }
    out.routes.push((await cloudflare.request({ method: 'POST', path: `/zones/${Z}/workers/routes`, body: w })).result);
  }
  out.allRoutes = (await cloudflare.request({ method: 'GET', path: `/zones/${Z}/workers/routes` })).result;
  return out;
}
