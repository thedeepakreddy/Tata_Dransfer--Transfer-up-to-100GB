import { useState, useEffect, FormEvent, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { useWebRTC } from '../lib/useWebRTC';
import { ArrowLeft, Camera, Hash, QrCode } from 'lucide-react';

import { ChatRoom, type SessionDockState } from './ChatRoom';

interface ReceiverProps {
  onBack: () => void;
  userName: string;
  onUserNameChange: (name: string) => void;
  onSessionDockChange: (dock: SessionDockState | null) => void;
}

export function Receiver({ onBack, userName, onUserNameChange, onSessionDockChange }: ReceiverProps) {
  const scannerRef = useRef<any>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [cameraRequested, setCameraRequested] = useState(false);
  
  const hook = useWebRTC(userName);
  const { initSignaling, status, errorMsg, disconnect } = hook;

  useEffect(() => {
    if (status !== 'idle') return;

    // Check for deep link auto-join
    const params = new URLSearchParams(window.location.search);
    const roomFromUrl = params.get('room');
    if (roomFromUrl) {
      initSignaling(roomFromUrl, 'receiver');
      return;
    }

    if (!cameraRequested) return;

    const html5QrCode = new Html5Qrcode("qr-reader");
    scannerRef.current = html5QrCode;

    const onScanSuccess = (decodedText: string) => {
      try {
        if (decodedText.startsWith('http')) {
          const url = new URL(decodedText);
          const room = url.searchParams.get('room');
          if (room) {
            html5QrCode.stop().catch(console.error);
            initSignaling(room, 'receiver');
            return;
          }
        }

        const data = JSON.parse(decodedText);
        if (data.roomId) {
          html5QrCode.stop().catch(console.error);
          initSignaling(data.roomId, 'receiver');
        } else {
           setScanError('Invalid QR code format');
        }
      } catch (e) {
        setScanError('Invalid QR code format');
      }
    };

    const startCamera = async () => {
      try {
        await html5QrCode.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          onScanSuccess,
          () => {}
        );
      } catch {
        try {
          await html5QrCode.start(
            { facingMode: "user" },
            { fps: 10, qrbox: { width: 250, height: 250 } },
            onScanSuccess,
            () => {}
          );
        } catch {
          setScanError('Camera could not start. You can still enter the code below.');
          setCameraRequested(false);
        }
      }
    };
    void startCamera();

    return () => {
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().catch(console.error);
      }
    };
  }, [initSignaling, status, cameraRequested]);

  useEffect(() => {
    return () => disconnect();
  }, [disconnect]);

  const handleManualJoin = (e: FormEvent) => {
    e.preventDefault();
    if (manualCode.length >= 6) {
      initSignaling(manualCode.toUpperCase(), 'receiver');
    }
  };

  const stopCamera = async () => {
    const scanner = scannerRef.current;
    if (scanner?.isScanning) {
      try { await scanner.stop(); } catch { /* scanner may already be closing */ }
    }
    setCameraRequested(false);
  };

  const isConnected = status === 'connected' || status === 'transferring' || status === 'complete' || status === 'reconnecting' || status === 'disconnected';

  if (isConnected) {
    return <ChatRoom hook={hook} onBack={onBack} onSessionDockChange={onSessionDockChange} />;
  }

  return (
    <section className="screen active transfer-screen receive-screen" id="scan">
      <header className="transfer-heading">
        <button className="header-back" aria-label="Back to home" onClick={onBack}><ArrowLeft size={18} /></button>
        <h1>Receive files</h1>
      </header>
      <p className="transfer-subtitle">Scan the sender’s QR code or enter the six-character code.</p>

      {errorMsg && (
        <div className="alert err" role="alert">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="12" r="9" /><path d="M12 7v6" /><path d="M12 16.5v.01" />
          </svg>
          <span>{errorMsg}</span>
        </div>
      )}
      {scanError && !isConnected && !errorMsg && (
        <div className="alert warn" role="status">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
            <path d="M12 9v4" /><path d="M12 17v.01" />
          </svg>
          <span>{scanError}</span>
        </div>
      )}

      <div className="receive-workspace">
        <section className="receive-camera-section" aria-labelledby="scan-heading">
          <div className="receive-section-heading">
            <div className="receive-heading-icon"><QrCode size={18} strokeWidth={1.8} /></div>
            <div><h2 id="scan-heading">Scan a QR code</h2><p>Hold the code inside the frame.</p></div>
          </div>
          <div className={`scan-frame ${cameraRequested ? 'camera-live' : ''}`}>
            <div id="qr-reader" />
            {!cameraRequested && (
              <div className="scan-idle-overlay">
                <Camera size={24} strokeWidth={1.7} />
                <button type="button" className="scan-start-button" onClick={() => { setScanError(null); setCameraRequested(true); }}>Use camera</button>
                <small>Camera access starts when you choose to scan.</small>
              </div>
            )}
            {cameraRequested && !scanError && (
              <span className="scan-live-note" role="status">Point camera at the sender’s screen</span>
            )}
            {cameraRequested && (
              <button type="button" className="scan-stop-button" onClick={stopCamera}>Turn camera off</button>
            )}
            <div className="corner tl" /><div className="corner tr" />
            <div className="corner bl" /><div className="corner br" />
          </div>
        </section>

        <div className="receive-divider"><span>or</span></div>

        <section className="receive-code-section" aria-labelledby="code-heading">
          <div className="receive-section-heading">
            <div className="receive-heading-icon"><Hash size={18} strokeWidth={1.8} /></div>
            <div><h2 id="code-heading">Enter a code</h2><p>Use the six characters shown by the sender.</p></div>
          </div>
          <form onSubmit={handleManualJoin} className="receive-code-form">
            <label htmlFor="manual-pairing-code">Transfer code</label>
            <input
              id="manual-pairing-code"
              className="code-input"
              type="text"
              maxLength={6}
              placeholder="A3F9K2"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value.toUpperCase())}
            />
            <button type="submit" className="primary-btn" disabled={manualCode.length < 6 || status === 'connecting'}>
              {status === 'connecting' ? 'Joining…' : 'Connect'}
            </button>
          </form>
          <div className="identity-field transfer-name-field">
            <label htmlFor="receiver-display-name">Your name <span>Optional</span></label>
            <input id="receiver-display-name" type="text" placeholder="Shown to the sending device" value={userName} onChange={(event) => onUserNameChange(event.target.value)} maxLength={40} autoComplete="name" />
          </div>
        </section>
      </div>
    </section>
  );
}
