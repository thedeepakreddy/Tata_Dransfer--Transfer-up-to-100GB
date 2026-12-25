/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback } from 'react';
import { ArrowDownToLine, ArrowUpRight, Cloud, Gauge, House, MessageCircle, PhoneCall, Video } from 'lucide-react';
import { Home } from './components/Home';
import { Sender } from './components/Sender';
import { Receiver } from './components/Receiver';
import { Storage } from './components/Storage';
import type { SessionDockMode, SessionDockState } from './components/ChatRoom';

export type Screen = 'home' | 'sender' | 'receiver' | 'storage';
type DockItem = { id: string; label: string; icon: typeof House; screen: Screen | null; mode: SessionDockMode | null };

function SpeedTestLink() {
  return (
    <a
      className="speed-test-pill"
      href="https://speed.cloudflare.com/"
      target="_blank"
      rel="noreferrer noopener"
      aria-label="Open Cloudflare internet speed test in a new tab"
      title="Cloudflare Speed Test may use up to 200 MB and processes your IP address."
    >
      <Gauge size={15} strokeWidth={1.8} />
      <span>Speed test</span>
      <ArrowUpRight size={13} strokeWidth={1.8} aria-hidden="true" />
    </a>
  );
}

function MainDock({
  screen,
  onSelect,
  session,
  storageOpen,
  onOpenStorage,
  onCloseStorage,
}: {
  screen: Screen;
  onSelect: (screen: Screen) => void;
  session: SessionDockState | null;
  storageOpen: boolean;
  onOpenStorage: () => void;
  onCloseStorage: () => void;
}) {
  const transferItems: DockItem[] = [
    { id: 'home', screen: 'home', mode: null, label: 'Home', icon: House },
    { id: 'sender', screen: 'sender', mode: null, label: 'Send', icon: ArrowUpRight },
    { id: 'receiver', screen: 'receiver', mode: null, label: 'Receive', icon: ArrowDownToLine },
    { id: 'storage', screen: 'storage', mode: null, label: 'Storage', icon: Cloud },
  ];
  const sessionItems: DockItem[] = [
    { id: 'home', screen: 'home', mode: null, label: 'Home', icon: House },
    { id: 'chat', screen: null, mode: 'chat', label: 'Chat', icon: MessageCircle },
    { id: 'audio', screen: null, mode: 'audio', label: 'Audio', icon: PhoneCall },
    { id: 'video', screen: null, mode: 'video', label: 'Video', icon: Video },
    { id: 'storage', screen: 'storage', mode: null, label: 'Storage', icon: Cloud },
  ];
  const items = session ? sessionItems : transferItems;
  const active = storageOpen || screen === 'storage' ? 'storage' : session?.active ?? screen;

  return (
    <nav className="mobile-dock" aria-label="Main navigation" data-context={session ? 'session' : 'transfer'} data-active={active}>
      <span className="dock-slider" aria-hidden="true" />
      {items.map(({ id, screen: itemScreen, mode, label, icon: Icon }) => {
        const selected = id === 'storage'
          ? storageOpen || screen === 'storage'
          : storageOpen
            ? false
            : mode
              ? session?.active === mode
              : screen === itemScreen;
        return (
          <button
            key={id}
            className={`dock-item ${selected ? 'selected' : ''}`}
            aria-current={selected ? 'page' : undefined}
            onClick={() => {
              if (id === 'storage') {
                onOpenStorage();
                return;
              }
              if (storageOpen) onCloseStorage();
              if (mode) session?.onSelect(mode);
              else if (itemScreen) onSelect(itemScreen);
            }}
          >
            <Icon size={18} strokeWidth={1.8} />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [userName, setUserName] = useState<string>('');
  const [showLoader, setShowLoader] = useState(true);
  const [sessionDock, setSessionDock] = useState<SessionDockState | null>(null);
  const [storageOverlayOpen, setStorageOverlayOpen] = useState(false);

  const handleSessionDockChange = useCallback((next: SessionDockState | null) => {
    setSessionDock(next);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setShowLoader(false), 1900);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('room')) {
      setScreen('receiver');
      return;
    }
    // A sender whose page was reloaded or discarded mid-session goes straight
    // back to its room (Sender resumes it from sessionStorage). Leaving the
    // room on purpose clears this entry, so a deliberate exit stays on home.
    try {
      const saved = JSON.parse(sessionStorage.getItem('td:session') || 'null');
      if (saved?.role === 'sender' && typeof saved.room === 'string') setScreen('sender');
    } catch { /* private mode or corrupt entry */ }
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  const openStorage = () => {
    if (sessionDock || screen === 'sender' || screen === 'receiver') setStorageOverlayOpen(true);
    else {
      setStorageOverlayOpen(false);
      setScreen('storage');
    }
  };

  const closeStorage = () => {
    if (storageOverlayOpen) setStorageOverlayOpen(false);
    else setScreen('home');
  };

  const navigate = (next: Screen) => {
    if (next === 'storage') {
      openStorage();
      return;
    }
    setStorageOverlayOpen(false);
    if (next === 'home') setSessionDock(null);
    if (screen === 'receiver' && next !== 'receiver') {
      window.history.replaceState({}, '', window.location.pathname);
    }
    setScreen(next);
  };

  return (
    <>
      {showLoader && (
        <div className="loader-screen">
          <div className="loader-text">
            Tata Dransfer
          </div>
        </div>
      )}

      <div className="app-container">
        {/* Desktop top bar */}
        <header className="titlebar">
          <div className="mark">Tata Dransfer</div>
          <SpeedTestLink />
        </header>

        <div className="statusbar">
          <SpeedTestLink />
        </div>

        <div className="canvas">
          {screen === 'home' && (
            <Home onSelectScreen={navigate} />
          )}
          {screen === 'sender' && <Sender onBack={() => navigate('home')} userName={userName} onUserNameChange={setUserName} onSessionDockChange={handleSessionDockChange} />}
          {screen === 'receiver' && (
            <Receiver
              onBack={() => navigate('home')}
              userName={userName}
              onUserNameChange={setUserName}
              onSessionDockChange={handleSessionDockChange}
            />
          )}
          {screen === 'storage' && <Storage onBack={() => navigate('home')} />}
        </div>
        {storageOverlayOpen && (
          <div className="storage-session-overlay">
            <Storage isOverlay onBack={closeStorage} />
          </div>
        )}
        <MainDock
          screen={screen}
          onSelect={navigate}
          session={sessionDock}
          storageOpen={storageOverlayOpen}
          onOpenStorage={openStorage}
          onCloseStorage={closeStorage}
        />
      </div>
    </>
  );
}
