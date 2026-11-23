// Builds the public site as plain static files for web hosting without Node (e.g. Hostinger shared hosting).
//   npm run build:static      ->  static-site/   (upload its contents to public_html)
//
// It works on a temporary copy (.static-staging) so the normal app (admin, API routes) is never touched:
// the copy drops the admin panel and the API routes, switches Next.js to `output: 'export'`, and adds the
// small browser shim that reads content straight from Supabase.
import { cpSync, rmSync, mkdirSync, existsSync, readFileSync, writeFileSync, symlinkSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = resolve(import.meta.dirname, '..');
const stage = join(root, '.static-staging');
const out = join(root, 'static-site');

const run = (cmd, args, cwd, env = {}) => {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: true, env: { ...process.env, ...env } });
  if (r.status !== 0) { console.error(`\n${cmd} ${args.join(' ')} failed`); process.exit(r.status ?? 1); }
};

rmSync(stage, { recursive: true, force: true });
mkdirSync(stage);

// 1. Copy the source, without the heavy or private parts.
const skip = new Set(['node_modules', '.next', 'dist', 'build', '.git', '.static-staging', 'static-site', '.wrangler', 'worker', 'tests', 'examples', 'supabase', 'drizzle', 'hostinger']);
for (const name of readdirSync(root)) {
  if (skip.has(name) || name.startsWith('.env') || name.endsWith('.log')) continue;
  cpSync(join(root, name), join(stage, name), { recursive: true });
}
// node_modules is not copied: the staging folder sits inside the project, so the build finds it one level up.

// 2. Only the public Supabase values go into the build. Secrets are never copied.
const envText = existsSync(join(root, '.env')) ? readFileSync(join(root, '.env'), 'utf8') : '';
const publicEnv = envText.split(/\r?\n/).filter(l => l.startsWith('NEXT_PUBLIC_')).join('\n');
writeFileSync(join(stage, '.env'), `${publicEnv}\nNEXT_PUBLIC_STATIC_EXPORT=1\nNEXT_PUBLIC_TURNSTILE_SITE_KEY=${process.env.TURNSTILE_SITE_KEY || '0x4AAAAAAGOo12FCeMYrqQnZ'}\nNEXT_PUBLIC_SITE_URL=https://handysolver.com\n`);

// 3. Drop what needs a server: the admin panel and every API route except the read-only public ones
//    (those are bundled into the browser shim and answered there).
rmSync(join(stage, 'app', 'admin'), { recursive: true, force: true });
for (const name of readdirSync(join(stage, 'app', 'api'))) {
  if (!['gallery', 'open-roles', 'team', 'testimonials', 'case-studies'].includes(name)) rmSync(join(stage, 'app', 'api', name), { recursive: true, force: true });
}
for (const name of ['vite.config.ts', 'drizzle.config.ts', 'fix-server.js', 'package-lock.json']) rmSync(join(stage, name), { force: true });
rmSync(join(stage, 'lib', 'static-api-shim.ts'), { force: true });
cpSync(join(root, 'lib', 'static-api-shim.ts'), join(stage, 'lib', 'static-api-shim.ts'));
const forceStatic = f => writeFileSync(f, `${readFileSync(f, 'utf8')}\nexport const dynamic = 'force-static';\n`);
for (const name of ['gallery', 'open-roles', 'team', 'testimonials', 'case-studies']) forceStatic(join(stage, 'app', 'api', name, 'route.ts'));
for (const name of ['sitemap.ts', 'robots.ts']) forceStatic(join(stage, 'app', name));

// 4. Static export config (headers and redirects move to .htaccess, images are served as stored).
writeFileSync(join(stage, 'next.config.ts'), `import type { NextConfig } from 'next';
const nextConfig: NextConfig = { output: 'export', trailingSlash: false, images: { unoptimized: true }, experimental: { inlineCss: true }, turbopack: { root: ${JSON.stringify(root)} } };
export default nextConfig;
`);

// 5. Mount the shim in the layout.
const layoutFile = join(stage, 'app', 'layout.tsx');
let layout = readFileSync(layoutFile, 'utf8');
layout = layout.replace("import './globals.css';", "import './globals.css';\nimport StaticShim from '@/lib/static-shim-mount';");
layout = layout.replace('{children}<script', '{children}<StaticShim /><script');
writeFileSync(layoutFile, layout);

// 6. Build.
run('npx', ['next', 'build'], stage);

// 7. Collect the result and add the PHP scripts and .htaccess.
rmSync(out, { recursive: true, force: true });
cpSync(join(stage, 'out'), out, { recursive: true });
rmSync(join(out, 'api'), { recursive: true, force: true }); // bundled copies of the read-only routes are not needed
cpSync(join(root, 'hostinger', 'api'), join(out, 'api'), { recursive: true });
run('node', ['scripts/make-htaccess.mjs'], root);
rmSync(stage, { recursive: true, force: true });
console.log(`\nDone. Upload the contents of ${out} to public_html.`);
