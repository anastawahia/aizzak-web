import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const env = await readFile(join(root, '.env'), 'utf8');
const configuredBaseUrl = env.match(/^VITE_API_BASE_URL\s*=\s*"?([^"\r\n#]+)"?/m)?.[1]?.trim();
const baseUrl = (configuredBaseUrl || '').replace(/\/$/, '');

if (/\/api\/v1$/i.test(baseUrl)) {
  throw new Error('VITE_API_BASE_URL must be the API host root, without /api/v1.');
}

const schemaUrl = process.env.API_SCHEMA_URL
  || (baseUrl.startsWith('http') ? `${baseUrl}/openapi.json` : 'http://localhost/openapi.json');

const schema = process.env.API_SCHEMA_FILE
  ? await readFile(process.env.API_SCHEMA_FILE, 'utf8')
  : await fetchSchema(schemaUrl);
JSON.parse(schema);
await writeFile(join(root, 'openapi.json'), `${schema}\n`);

execFileSync(
  process.execPath,
  [join(root, 'node_modules', 'openapi-typescript', 'bin', 'cli.js'), 'openapi.json', '-o', 'src/api/schema.d.ts'],
  { cwd: root, stdio: 'inherit' },
);

async function fetchSchema(schemaUrl) {
  const response = await fetch(schemaUrl);
  if (!response.ok) {
    throw new Error(`Could not fetch ${schemaUrl}: ${response.status} ${response.statusText}`);
  }
  return response.text();
}
