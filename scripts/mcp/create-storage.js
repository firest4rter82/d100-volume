async () => {
  const A = 'YOUR_CLOUDFLARE_ACCOUNT_ID';
  const out = {};
  const d1list = await cloudflare.request({ method: 'GET', path: `/accounts/${A}/d1/database?name=d100-gifts` });
  let db = (d1list.result || []).find(d => d.name === 'd100-gifts');
  if (!db) db = (await cloudflare.request({ method: 'POST', path: `/accounts/${A}/d1/database`, body: { name: 'd100-gifts' } })).result;
  out.d1 = db.uuid || db.id;
  const kvl = await cloudflare.request({ method: 'GET', path: `/accounts/${A}/storage/kv/namespaces?per_page=100` });
  let kv = (kvl.result || []).find(k => k.title === 'd100-gifts');
  if (!kv) kv = (await cloudflare.request({ method: 'POST', path: `/accounts/${A}/storage/kv/namespaces`, body: { title: 'd100-gifts' } })).result;
  out.kv = kv.id;
  return out;
}
