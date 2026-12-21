// Serveur AL-RABAJ (Cloudflare Workers) : /api/hub/* = plateforme, le reste = fichiers du site (dossier public/)
import { onRequest } from './serveur/hub.js';
export default {
  async fetch(request, env) {
    const u = new URL(request.url);
    if (u.pathname === '/api/hub' || u.pathname.startsWith('/api/hub/')) {
      const path = u.pathname.slice('/api/hub'.length).split('/').filter(Boolean).map(decodeURIComponent);
      return onRequest({ request, env, params: { path } });
    }
    return env.ASSETS.fetch(request);
  }
};
