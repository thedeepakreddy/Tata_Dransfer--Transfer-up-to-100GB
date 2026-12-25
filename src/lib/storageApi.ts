export type StorageProviderId = 'google-drive' | 'one-drive' | 'dropbox';
export type StorageProviderStatus = 'setup_required' | 'not_connected' | 'connected' | 'reauthorization_required' | 'unavailable';

export interface StorageProviderSummary {
  id: StorageProviderId;
  name: string;
  status: StorageProviderStatus;
  canConnect: boolean;
  accountLabel?: string;
  detail: string;
}

export interface StorageProvidersResponse {
  version: 1;
  phase: 'setup_required' | 'ready';
  providers: StorageProviderSummary[];
}

const providerIds = new Set<StorageProviderId>(['google-drive', 'one-drive', 'dropbox']);
const providerStatuses = new Set<StorageProviderStatus>([
  'setup_required', 'not_connected', 'connected', 'reauthorization_required', 'unavailable',
]);

export class StorageApiError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = 'StorageApiError';
  }
}

function parseProvidersPayload(value: unknown): StorageProvidersResponse {
  if (!value || typeof value !== 'object') throw new StorageApiError('Storage status was not readable.', 502, 'invalid_response');
  const payload = value as Record<string, unknown>;
  if (payload.version !== 1 || (payload.phase !== 'setup_required' && payload.phase !== 'ready') || !Array.isArray(payload.providers)) {
    throw new StorageApiError('Storage status was not readable.', 502, 'invalid_response');
  }

  const providers = payload.providers.map((entry): StorageProviderSummary => {
    if (!entry || typeof entry !== 'object') throw new StorageApiError('Storage provider status was not readable.', 502, 'invalid_response');
    const item = entry as Record<string, unknown>;
    if (
      !providerIds.has(item.id as StorageProviderId) ||
      typeof item.name !== 'string' ||
      !providerStatuses.has(item.status as StorageProviderStatus) ||
      typeof item.canConnect !== 'boolean' ||
      typeof item.detail !== 'string'
    ) throw new StorageApiError('Storage provider status was not readable.', 502, 'invalid_response');

    return {
      id: item.id as StorageProviderId,
      name: item.name,
      status: item.status as StorageProviderStatus,
      canConnect: item.canConnect,
      accountLabel: typeof item.accountLabel === 'string' ? item.accountLabel : undefined,
      detail: item.detail,
    };
  });

  return { version: 1, phase: payload.phase, providers };
}

export async function getStorageProviders(signal?: AbortSignal): Promise<StorageProvidersResponse> {
  let response: Response;
  try {
    response = await fetch('/api/storage/providers', {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new StorageApiError('Could not reach the storage service. Check your connection and try again.', 0, 'network_error');
  }

  if (!response.ok) {
    throw new StorageApiError('Could not load storage connector status. Try again in a moment.', response.status, 'status_unavailable');
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new StorageApiError('Storage status was not readable.', 502, 'invalid_response');
  }
  return parseProvidersPayload(payload);
}
