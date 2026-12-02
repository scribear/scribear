import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const conf = readFileSync(
  new URL('../../nginx.conf', import.meta.url),
  'utf8',
).replace(/#[^\n]*/g, '');

describe('Mozilla model download proxy', () => {
  it('defers external DNS resolution until runtime so an offline cold start can succeed', () => {
    const upstream = /upstream\s+mozilla-models\s*\{([^}]+)\}/.exec(conf)?.[1];
    expect(upstream).toBeDefined();
    expect(upstream).toMatch(/zone\s+\S+\s+\d+[kKmM]?\s*;/);
    expect(upstream).toMatch(
      /server\s+storage\.googleapis\.com:443\s+resolve\s*;/,
    );
    expect(conf).toMatch(/resolver\s+127\.0\.0\.11\s+[^;]*;/);
    expect(conf).not.toMatch(
      /proxy_pass\s+https:\/\/storage\.googleapis\.com[/:;]/,
    );
  });

  it('preserves the bucket URI prefix and Google HTTPS host when using the named upstream', () => {
    const start = conf.indexOf('location /mozilla-models/ {');
    expect(start).toBeGreaterThanOrEqual(0);
    const location = conf.slice(start, conf.indexOf('\n        }', start));

    // Both trailing slashes matter: nginx replaces /mozilla-models/ with
    // this bucket prefix and keeps the requested registry or weight path.
    expect(location).toMatch(
      /proxy_pass\s+https:\/\/mozilla-models\/moz-fx-translations-data--303e-prod-translations-data\/\s*;/,
    );
    expect(location).toMatch(/proxy_ssl_server_name\s+on\s*;/);
    expect(location).toMatch(/proxy_ssl_name\s+storage\.googleapis\.com\s*;/);
    expect(location).toMatch(
      /proxy_set_header\s+Host\s+storage\.googleapis\.com\s*;/,
    );
  });
});
