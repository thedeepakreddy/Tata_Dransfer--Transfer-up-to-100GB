import { useState, useEffect, useRef, ChangeEvent, DragEvent } from 'react';
import QRCode from 'qrcode';
import { useWebRTC, FileProgress } from '../lib/useWebRTC';
import { formatBytes } from '../lib/utils';
import { v4 as uuidv4 } from 'uuid';
import { ArrowLeft, ArrowRight, Copy, FilePlus2, ShieldCheck, Smartphone } from 'lucide-react';

import { ChatRoom, type SessionDockState } from './ChatRoom';

interface SenderProps {
  onBack: () => void;
  userName: string;
  onUserNameChange: (name: string) => void;
  onSessionDockChange: (dock: SessionDockState | null) => void;
}

export function Sender({ onBack, userName, onUserNameChange, onSessionDockChange }: SenderProps) {
  const [qrCodeUrl, setQrCodeUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const hook = useWebRTC(userName);
  const { initSignaling, roomId, status, sendFiles, filesProgress, errorMsg, disconnect } = hook;

  // Resolve the room exactly once per mount of this screen. If the page was
  // reloaded or discarded mid-session, rejoin the same room so the code the
  // other device already scanned keeps working.
  //
  // This has to be a ref rather than a read inside the effect: StrictMode runs
  // the effect twice with the teardown in between, and that teardown clears the
  // stored session, so the second pass would never see the room being resumed.
  const sessionRoomRef = useRef<string | null>(null);
  if (sessionRoomRef.current === null) {
    let resumed: string | null = null;
    try {
      const saved = sessionStorage.getItem('td:session');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.role === 'sender' && typeof parsed.room === 'string') resumed = parsed.room;
      }
    } catch { /* private mode */ }
    sessionRoomRef.current = resumed ?? uuidv4().substring(0, 6).toUpperCase();
  }

  useEffect(() => {
    initSignaling(sessionRoomRef.current!, 'sender');
    return () => disconnect();
  }, [initSignaling, disconnect]);

  useEffect(() => {
    if (roomId) {
      const deepLinkUrl = `${window.location.origin}/?room=${roomId}`;
      QRCode.toDataURL(deepLinkUrl, { 
        width: 300,
        margin: 2,
        color: { dark: '#08090D', light: '#FFFFFF' }
      })
      .then(url => setQrCodeUrl(url))
      .catch(console.error);
    }
  }, [roomId]);

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      sendFiles(Array.from(e.target.files));
      e.target.value = '';
    }
  };

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files.length) sendFiles(Array.from(event.dataTransfer.files));
  };

  const copyRoomCode = async () => {
    if (!roomId) return;
    try {
      await navigator.clipboard.writeText(roomId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch { setCopied(false); }
  };

  const isConnected = status === 'connected' || status === 'transferring' || status === 'complete' || status === 'reconnecting' || status === 'disconnected';
  const selectedFiles = Object.values(filesProgress) as FileProgress[];

  if (isConnected) {
    return <ChatRoom hook={hook} onBack={onBack} onSessionDockChange={onSessionDockChange} />;
  }

  return (
    <section className="screen active transfer-screen" id="send">
      <header className="transfer-heading">
        <button className="header-back" aria-label="Back to home" onClick={onBack}><ArrowLeft size={18} /></button>
        <h1>Send files</h1>
      </header>
      <p className="transfer-subtitle">Choose what you want to send, then connect the other device.</p>

      {errorMsg && <div className="alert err" role="alert"><span>{errorMsg}</span></div>}

      <div className="transfer-layout">
        <section
          className={`transfer-main upload-panel ${isDragging ? 'dragging' : ''}`}
          onDragOver={(event) => event.preventDefault()}
          onDragEnter={() => setIsDragging(true)}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
          }}
          onDrop={handleDrop}
        >
          <div className="file-workspace-heading">
            <div><h2>Your files</h2><p>{selectedFiles.length ? `${selectedFiles.length} selected` : 'Choose files from this device'}</p></div>
            {selectedFiles.length > 0 && <span className="file-count">{selectedFiles.length}</span>}
          </div>
          <input type="file" multiple className="hidden" style={{ display: 'none' }} ref={fileInputRef} onChange={handleFileSelect} />
          <button type="button" className="file-select-button" onClick={() => fileInputRef.current?.click()}>
            <span className="file-select-icon"><FilePlus2 size={20} strokeWidth={1.8} /></span>
            <span className="file-select-copy"><b>Choose files</b><small>Photos, videos, documents, and more</small></span>
            <ArrowRight className="file-select-arrow" size={17} strokeWidth={1.8} />
          </button>
          <p className="drop-helper">Drag files onto this panel to add them</p>

          {selectedFiles.length > 0 && <div className="file-list" id="fileList" aria-live="polite">
            {selectedFiles.map((file) => (
              <div key={file.fileId} className="file-chip">
                <div className="file-type-mark">{file.name.split('.').pop()?.slice(0, 3).toUpperCase() || 'FILE'}</div>
                <div className="meta"><span className="name">{file.name}</span><span className="size">{formatBytes(file.size)}</span></div>
                {file.status === 'pending' && <div className="progress-wrap"><div className="progress-fill" style={{ width: '0%' }} /></div>}
                {file.status === 'transferring' && <div className="progress-wrap"><div className="progress-fill" style={{ width: `${file.size > 0 ? Math.max(5, (file.bytesTransferred / file.size) * 100) : 100}%` }} /></div>}
                {file.status === 'complete' && <span className="file-status">Delivered</span>}
                {file.status === 'error' && <span className="file-status failed">Failed</span>}
              </div>
            ))}
          </div>}

          <div className="identity-field transfer-name-field">
            <label htmlFor="sender-display-name">Your name <span>Optional</span></label>
            <input id="sender-display-name" type="text" placeholder="Shown to the receiving device" value={userName} onChange={(event) => onUserNameChange(event.target.value)} maxLength={40} autoComplete="name" />
          </div>
          <div className="transfer-assurance"><ShieldCheck size={16} /><span>Files stay on this device until a receiver connects.</span></div>
        </section>

        <aside className="pairing-card">
          <div className="pairing-top"><span className="pairing-icon"><Smartphone size={17} /></span><div><b>Connect the other device</b><small>Scan this code or enter it manually</small></div></div>
          <div className="pairing-qr">{qrCodeUrl ? <img src={qrCodeUrl} alt="QR code to join this transfer" /> : <span className="qr-placeholder" />}</div>
          <div className="pairing-code-label">Transfer code</div>
          <div className="pairing-code-row"><strong>{roomId}</strong><button className="copy-code-button" onClick={copyRoomCode} aria-label="Copy transfer code"><Copy size={15} />{copied ? 'Copied' : 'Copy'}</button></div>
          <div className="pairing-status"><i className={status === 'connected' || status === 'transferring' ? 'is-connected' : ''} /><span>{roomId ? 'Waiting for the other device' : 'Creating a transfer code'}</span></div>
        </aside>
      </div>
    </section>
  );
}
