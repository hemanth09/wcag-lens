import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AXE_SCRIPT_FILE } from '@/core/axe/config';

const root = resolve(import.meta.dirname, '../..');
const read = (file: string) => readFileSync(resolve(root, file), 'utf8');
const manifest = JSON.parse(read('public/manifest.json')) as {
  version: string;
  permissions: string[];
  optional_host_permissions: string[];
  host_permissions?: string[];
  content_security_policy: { extension_pages: string };
};
const pkg = JSON.parse(read('package.json')) as { version: string };

describe('manifest', () => {
  it('has the same version as package.json', () => {
    expect(manifest.version).toBe(pkg.version);
  });

  it('asks for no host access at install time (R4)', () => {
    expect(manifest.host_permissions ?? []).toEqual([]);
    expect(manifest.permissions).not.toContain('tabs');
    expect(manifest.permissions).not.toContain('<all_urls>');
  });

  it('keeps a strict CSP with no remote scripts', () => {
    const csp = manifest.content_security_policy.extension_pages;
    expect(csp).toMatch(/script-src 'self';/);
    expect(csp).not.toContain('unsafe-');
    expect(csp).toContain("object-src 'none'");
  });

  it('lets extension pages connect only to themselves and the Claude API (R2)', () => {
    const connectSrc = /connect-src ([^;]*)/.exec(manifest.content_security_policy.extension_pages)?.[1].trim();
    expect(connectSrc).toBe("'self' https://api.anthropic.com");
  });

  it('has only the optional host permissions PRIVACY.md explains', () => {
    // Adding one means updating this list and explaining it in PRIVACY.md.
    expect(manifest.optional_host_permissions).toEqual(['https://*/*', 'http://*/*', 'https://api.anthropic.com/*']);
    const privacy = read('PRIVACY.md');
    expect(privacy).toContain('Optional: access to websites');
    expect(privacy).toContain('Optional: `api.anthropic.com`');
  });

  it('explains every permission in PRIVACY.md', () => {
    const privacy = read('PRIVACY.md');
    for (const permission of manifest.permissions) expect(privacy).toContain(`\`${permission}\``);
  });
});

describe('code readability (Chrome Web Store policy)', () => {
  it('ships readable code, not minified', async () => {
    const { default: config } = await import('../../vite.config');
    expect(config.build?.minify).toBe(false);
    expect(AXE_SCRIPT_FILE).toBe('axe.js');
    expect(read('vite.config.ts')).toContain("require.resolve('axe-core/axe.js')");
  });
});

describe('third-party licences', () => {
  it('ships a licence notice for every runtime dependency', async () => {
    const { BUNDLED_LICENCES } = await import('../../vite.config');
    const listed = BUNDLED_LICENCES.map((entry) => entry.name);
    const runtime = Object.keys((JSON.parse(read('package.json')) as { dependencies: Record<string, string> }).dependencies);
    // A new runtime dependency must be added to BUNDLED_LICENCES in vite.config.ts.
    for (const dependency of runtime) expect(listed).toContain(dependency);
    for (const { name, files } of BUNDLED_LICENCES) {
      for (const file of files) expect(() => read(`node_modules/${name}/${file}`)).not.toThrow();
    }
  });
});
