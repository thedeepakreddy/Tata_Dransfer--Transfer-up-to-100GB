import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Cloud, LockKeyhole, RefreshCw } from 'lucide-react';
import { getStorageProviders, type StorageProviderSummary } from '../lib/storageApi';

interface StorageProps {
  onBack: () => void;
  isOverlay?: boolean;
}

const statusLabels: Record<StorageProviderSummary['status'], string> = {
  setup_required: 'Setup required',
  not_connected: 'Not connected',
  connected: 'Connected',
  reauthorization_required: 'Reconnect account',
  unavailable: 'Temporarily unavailable',
};

export function Storage({ onBack, isOverlay = false }: StorageProps) {
  const [providers, setProviders] = useState<StorageProviderSummary[]>([]);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const rootRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  const refresh = useCallback(async (signal?: AbortSignal) => {
    setPhase('loading');
    setErrorMessage('');
    try {
      const result = await getStorageProviders(signal);
      setProviders(result.providers);
      setPhase('ready');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setErrorMessage(error instanceof Error ? error.message : 'Storage status could not be loaded.');
      setPhase('error');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  useEffect(() => {
    if (!isOverlay) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    headingRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onBackRef.current();
        return;
      }
      if (event.key !== 'Tab' || !rootRef.current) return;
      const focusable = Array.from(rootRef.current.querySelectorAll(
        'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      )) as HTMLElement[];
      if (focusable.length === 0) {
        event.preventDefault();
        headingRef.current?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previouslyFocused?.focus();
    };
  }, [isOverlay]);

  const statusList = phase === 'ready' ? providers : [];

  return (
    <section
      ref={rootRef}
      className={`screen active storage-screen${isOverlay ? ' storage-screen-overlay' : ''}`}
      aria-modal={isOverlay ? true : undefined}
      aria-labelledby="storage-title"
      role={isOverlay ? 'dialog' : 'region'}
    >
      <header className="storage-heading">
        <button type="button" className="header-back" onClick={onBack} aria-label={isOverlay ? 'Back to the transfer' : 'Back to home'}>
          <ArrowLeft size={18} />
        </button>
        <div>
          <p>Optional cloud copies</p>
          <h1 id="storage-title" ref={headingRef} tabIndex={-1}>Your storage</h1>
        </div>
        <button type="button" className="storage-refresh" onClick={() => void refresh()} disabled={phase === 'loading'} aria-label="Refresh storage status">
          <RefreshCw size={17} className={phase === 'loading' ? 'is-spinning' : ''} />
        </button>
      </header>

      <div className="storage-intro">
        <div className="storage-intro-icon"><Cloud size={21} strokeWidth={1.7} /></div>
        <div>
          <h2>Keep a copy in your own cloud</h2>
          <p>Connect Drive, OneDrive or Dropbox, then choose when a completed transfer should be saved there. Connecting storage does not move your files by itself.</p>
        </div>
      </div>

      {phase === 'loading' && (
        <div className="storage-provider-list" aria-label="Loading storage providers" aria-busy="true">
          {[0, 1, 2].map((item) => <div className="storage-provider-skeleton" key={item} />)}
        </div>
      )}

      {phase === 'error' && (
        <div className="storage-error" role="alert">
          <p>{errorMessage}</p>
          <button type="button" onClick={() => void refresh()}>Try again</button>
        </div>
      )}

      {phase === 'ready' && (
        <>
          <div className="storage-provider-heading">
            <h2>Connect a provider</h2>
            <span>{statusList.length} providers</span>
          </div>
          <div className="storage-provider-list">
            {statusList.map((provider) => (
              <article className={`storage-provider storage-provider-${provider.status.replaceAll('_', '-')}`} key={provider.id}>
                <div className="storage-provider-copy">
                  <div className="storage-provider-name-row">
                    <h3>{provider.name}</h3>
                    <span className="storage-status">{statusLabels[provider.status]}</span>
                  </div>
                  <p>{provider.accountLabel ? `Connected as ${provider.accountLabel}` : provider.detail}</p>
                </div>
                <button type="button" className="storage-connect-button" disabled={!provider.canConnect} title={!provider.canConnect ? provider.detail : undefined}>
                  {provider.status === 'connected' ? 'Connected' : provider.canConnect ? 'Connect' : 'Setup required'}
                  {provider.canConnect && <ArrowUpRight size={15} strokeWidth={1.8} />}
                </button>
              </article>
            ))}
          </div>
        </>
      )}

      <section className="storage-flow" aria-labelledby="storage-flow-title">
        <div className="storage-flow-copy">
          <span className="storage-flow-kicker">A separate copy</span>
          <h2 id="storage-flow-title">Your transfer stays direct.</h2>
          <p>Files still move between devices over the peer connection. A cloud provider receives data only when you choose to save a copy.</p>
        </div>
        <div className="storage-safeguards">
          <div><LockKeyhole size={17} /><span><b>Private by default</b><small>No public links are created.</small></span></div>
          <div><Cloud size={17} /><span><b>Your account, your quota</b><small>Saved files use your provider’s storage.</small></span></div>
        </div>
      </section>

      {phase === 'ready' && providers.every((provider) => !provider.canConnect) && (
        <p className="storage-setup-note" role="status">Live connections need provider OAuth apps and secure server-side token storage. No account is connected on this deployment.</p>
      )}
    </section>
  );
}
