import assert from 'node:assert/strict';
import test from 'node:test';
import { getStorageProviders, StorageApiError } from '../src/lib/storageApi';

const originalFetch = globalThis.fetch;

function mockFetch(handler: typeof fetch) {
  globalThis.fetch = handler;
  return () => { globalThis.fetch = originalFetch; };
}

test('loads provider readiness without interpreting setup required as connected', async () => {
  const restore = mockFetch(async () => new Response(JSON.stringify({
    version: 1,
    phase: 'setup_required',
    providers: [
      { id: 'google-drive', name: 'Google Drive', status: 'setup_required', canConnect: false, detail: 'OAuth setup required.' },
    ],
  }), { status: 200, headers: { 'Content-Type': 'application/json' } }));

  try {
    const result = await getStorageProviders();
    assert.equal(result.phase, 'setup_required');
    assert.equal(result.providers[0].status, 'setup_required');
    assert.equal(result.providers[0].canConnect, false);
  } finally {
    restore();
  }
});

test('rejects unknown provider IDs from the storage API', async () => {
  const restore = mockFetch(async () => new Response(JSON.stringify({
    version: 1,
    phase: 'ready',
    providers: [
      { id: 'unknown-cloud', name: 'Cloud', status: 'not_connected', canConnect: true, detail: '' },
    ],
  }), { status: 200, headers: { 'Content-Type': 'application/json' } }));

  try {
    await assert.rejects(getStorageProviders(), (error: unknown) =>
      error instanceof StorageApiError && error.code === 'invalid_response',
    );
  } finally {
    restore();
  }
});

test('maps unavailable backend responses to a safe UI error', async () => {
  const restore = mockFetch(async () => new Response('unavailable', { status: 503 }));

  try {
    await assert.rejects(getStorageProviders(), (error: unknown) =>
      error instanceof StorageApiError && error.code === 'status_unavailable' && error.status === 503,
    );
  } finally {
    restore();
  }
});

test('reports network failure without leaking a browser exception', async () => {
  const restore = mockFetch(async () => { throw new TypeError('network details'); });

  try {
    await assert.rejects(getStorageProviders(), (error: unknown) =>
      error instanceof StorageApiError && error.code === 'network_error' && !error.message.includes('network details'),
    );
  } finally {
    restore();
  }
});
