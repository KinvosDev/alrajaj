// Espace privé du site : publications (activités, projets, réalisations, actualités) avec photos.
// Stockage dans le KV « HUB ».
// Code par défaut : 1234. Il est modifiable depuis l'espace privé du site (« Code d'accès »).
const CODE_DEFAUT = '1234';
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const eq = (a, b) => { a = String(a || ''); b = String(b || ''); if (!b || a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const S = (v, n) => String(v == null ? '' : v).slice(0, n);
const sha = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('alrabaj-act:' + t)))].map(x => x.toString(16).padStart(2, '0')).join('');
async function admin(request, env) {
  const ip = request.headers.get('CF-Connecting-IP') || 'x', rk = 'actrl:' + ip, n = +(await env.HUB.get(rk) || 0);
  if (n >= 10) return false;
  const h = request.headers.get('Authorization') || '';
  let t = h.replace(/^Bearer\s+/i, '');
  try { t = decodeURIComponent(t); } catch (e) {}
  const stocke = await env.HUB.get('act:code'), ok = eq(await sha(t), stocke || await sha(CODE_DEFAUT));
  if (!ok) await env.HUB.put(rk, String(n + 1), { expirationTtl: 600 });
  return ok;
}
const lire = async env => { const v = await env.HUB.get('act:index'); try { return v ? JSON.parse(v) : []; } catch (e) { return []; } };
const vue = a => ({ id: a.id, titre: a.titre, date: a.date, lieu: a.lieu, description: a.description, images: Array.from({ length: a.n }, (_, i) => '/api/activities/img/' + a.id + '/' + i) });

export async function activites(request, env, url) {
  const parts = url.pathname.split('/').filter(Boolean).slice(2); // après /api/activities
  const M = request.method;
  if (parts[0] === 'img' && M === 'GET') {
    const id = parts[1] || '', i = parts[2] || '';
    if (!/^\w{4,30}$/.test(id) || !/^\d$/.test(i)) return new Response('Introuvable', { status: 404 });
    const r = await env.HUB.getWithMetadata('actimg:' + id + ':' + i, { type: 'arrayBuffer' });
    if (!r || !r.value) return new Response('Introuvable', { status: 404 });
    return new Response(r.value, { headers: { 'Content-Type': (r.metadata && r.metadata.type) || 'image/jpeg', 'Cache-Control': 'public, max-age=86400' } });
  }
  if (parts[0] === 'auth' && M === 'GET') return (await admin(request, env)) ? J({ ok: 1, defaut: !(await env.HUB.get('act:code')) }) : J({ erreur: 'Code incorrect (ou trop d’essais : réessayez dans 10 minutes).' }, 401);
  if (!parts.length && M === 'GET') return J((await lire(env)).map(vue));
  if (!(await admin(request, env))) return J({ erreur: 'Code incorrect (ou trop d’essais : réessayez dans 10 minutes).' }, 401);
  if (parts[0] === 'code' && M === 'POST') {
    let b = {}; try { b = await request.json(); } catch (e) {}
    const n = String(b.nouveau || '');
    if (n.length < 4 || n.length > 40) return J({ erreur: 'Le nouveau code doit avoir de 4 à 40 caractères.' }, 400);
    await env.HUB.put('act:code', await sha(n));
    return J({ ok: 1 });
  }
  if (!parts.length && M === 'POST') {
    let f;
    try { f = await request.formData(); } catch (e) { return J({ erreur: 'Envoi invalide.' }, 400); }
    const titre = S(f.get('titre'), 120).trim(), date = S(f.get('date'), 10), lieu = S(f.get('lieu'), 120).trim(), description = S(f.get('description'), 1500);
    const photos = f.getAll('photo').filter(x => x && typeof x === 'object' && x.size).slice(0, 6);
    if (!titre || !/^\d{4}-\d\d-\d\d$/.test(date) || !lieu || !description) return J({ erreur: 'Titre, date, lieu et description sont obligatoires.' }, 400);
    if (!photos.length) return J({ erreur: 'Ajoutez au moins une photo.' }, 400);
    const id = rid();
    for (let i = 0; i < photos.length; i++) {
      if (photos[i].size > 3e6) return J({ erreur: 'Une photo est trop lourde (3 Mo maximum).' }, 413);
      await env.HUB.put('actimg:' + id + ':' + i, await photos[i].arrayBuffer(), { metadata: { type: /^image\//.test(photos[i].type) ? photos[i].type : 'image/jpeg' } });
    }
    const a = { id, titre, date, lieu, description, n: photos.length, t: Date.now() };
    const l = await lire(env); l.push(a);
    await env.HUB.put('act:index', JSON.stringify(l));
    return J(vue(a));
  }
  if (parts.length === 1 && M === 'DELETE') {
    const id = parts[0], l = await lire(env), a = l.find(x => x.id === id);
    if (!a) return J({ erreur: 'Publication introuvable.' }, 404);
    for (let i = 0; i < a.n; i++) await env.HUB.delete('actimg:' + id + ':' + i);
    await env.HUB.put('act:index', JSON.stringify(l.filter(x => x.id !== id)));
    return J({ ok: 1 });
  }
  return J({ erreur: 'Introuvable' }, 404);
}
