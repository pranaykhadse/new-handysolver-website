'use client';

// Only active in the static build made for plain web hosting (NEXT_PUBLIC_STATIC_EXPORT=1).
// There is no Node server there, so the public pages cannot call /api/*. Instead this answers the
// read-only requests in the browser, straight from Supabase (the same code the API routes ran), and
// sends the two form posts to the small PHP scripts that sit next to the site (see /hostinger).
// In the normal Vercel/Node build nothing here runs.
import { GET as gallery } from '@/app/api/gallery/route';
import { GET as openRoles } from '@/app/api/open-roles/route';
import { GET as team } from '@/app/api/team/route';
import { GET as testimonials } from '@/app/api/testimonials/route';
import { GET as caseStudies } from '@/app/api/case-studies/route';
import { getSupabase } from '@/lib/supabase';
import { DEFAULT_FORM_CONFIG, sanitizeConfig } from '@/lib/application-form';

async function applicationForm(): Promise<Response> {
  try {
    const { data, error } = await getSupabase().from('application_form_config').select('config').eq('id', 'main').maybeSingle();
    if (!error && data?.config) return Response.json({ config: sanitizeConfig(data.config) });
  } catch {
    // fall through to the built-in layout
  }
  return Response.json({ config: DEFAULT_FORM_CONFIG });
}

const READS: Record<string, () => Promise<Response>> = {
  '/api/gallery': gallery,
  '/api/open-roles': openRoles,
  '/api/team': team,
  '/api/testimonials': testimonials,
  '/api/case-studies': caseStudies,
  '/api/application-form': applicationForm,
};
const FORMS = new Set(['/api/contact', '/api/applications']);

declare global { interface Window { __hsStaticShim?: boolean } }

if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_STATIC_EXPORT === '1' && !window.__hsStaticShim) {
  window.__hsStaticShim = true;
  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    try {
      const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(raw, window.location.href);
      if (url.origin === window.location.origin) {
        const method = (init?.method ?? 'GET').toUpperCase();
        if (method === 'GET' && READS[url.pathname]) return READS[url.pathname]();
        if (method === 'POST' && FORMS.has(url.pathname)) return original(`${url.pathname}.php`, init);
      }
    } catch {
      // not a URL we understand: let the browser handle it
    }
    return original(input, init);
  };
}
