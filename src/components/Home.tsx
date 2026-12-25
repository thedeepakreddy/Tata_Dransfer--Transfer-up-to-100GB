import {
  ArrowDownToLine,
  ArrowUpRight,
  Cloud,
  Clock3,
  FileText,
  Link2,
  MessageCircle,
  MonitorUp,
  PhoneCall,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import type { Screen } from '../App';

interface HomeProps {
  onSelectScreen: (screen: Screen) => void;
}

export function Home({ onSelectScreen }: HomeProps) {
  return (
    <section className="screen active home-screen" id="home">
      <div className="home-topline">
        <div className="workspace-name">
          <span className="workspace-kicker">Tata Dransfer</span>
          <span className="workspace-sub">Private file transfer</span>
        </div>
      </div>

      <div className="home-grid">
        <div className="hero-copy">
          <h1 className="brand">Share a file.<br /><span>Keep talking.</span></h1>
          <p className="sub">Move photos, videos and documents directly between two devices without an account. If you connect storage, choose when to save an extra cloud copy. Once connected, chat, talk or switch to video without starting over.</p>

          <div className="home-actions" aria-label="Start a transfer">
            <button className="home-action" onClick={() => onSelectScreen('sender')}>
              <span className="home-action-icon"><ArrowUpRight size={16} strokeWidth={2} /></span>
              <span>Send a file</span>
              <ArrowUpRight className="home-action-trail" size={14} strokeWidth={1.8} />
            </button>
            <button className="home-action" onClick={() => onSelectScreen('receiver')}>
              <span className="home-action-icon"><ArrowDownToLine size={16} strokeWidth={1.9} /></span>
              <span>Join a transfer</span>
              <ArrowUpRight className="home-action-trail" size={14} strokeWidth={1.8} />
            </button>
          </div>
        </div>

        <div className="hero-visual">
          <figure className="hero-photo-frame">
            <img src="/transfer-connection-v2.png" alt="Two coworkers sharing a file between a phone and laptop with Tata Dransfer." />
            <figcaption className="hero-photo-caption">
              <span>Send from one screen. Receive on the next.</span>
              <span>Phone and laptop</span>
            </figcaption>
          </figure>
        </div>
      </div>

      <div className="home-facts" aria-label="What you get">
        <div><strong>No sign-in</strong><small>Start in your browser without creating an account.</small></div>
        <div><strong>Up to 1 TB</strong><small>A free transfer target, with no per-transfer fee.</small></div>
        <div><strong>Survey-supported</strong><small>Most are quick. Larger files can take a little longer.</small></div>
      </div>

      <section className="free-model-section" aria-labelledby="free-model-title">
        <div className="free-model-copy">
          <span className="editorial-kicker">How it stays free</span>
          <h2 id="free-model-title">A survey helps pay for sharing.</h2>
          <p>Transfers are planned to be free up to 1 TB. A CPX Research survey would help cover service costs; the total file size sets its length. Most are quick, while a very large send needs more survey time.</p>
        </div>
        <aside className="survey-card" aria-label="Planned survey flow">
          <div className="survey-card-top"><strong>CPX Research</strong><span>Planned</span></div>
          <p className="survey-card-title">Survey time follows file size</p>
          <div className="survey-size-compare">
            <div><span>Smaller transfer</span><strong>Usually quicker</strong></div>
            <div><span>Near 1 TB</span><strong>A longer survey</strong></div>
          </div>
          <p className="survey-card-note">The survey would happen before sending starts, so the file transfer itself stays uninterrupted.</p>
        </aside>
      </section>

      <section className="storage-promo" aria-labelledby="storage-promo-title">
        <div className="storage-promo-icon"><Cloud size={21} strokeWidth={1.7} /></div>
        <div className="storage-promo-copy">
          <span>Optional cloud storage</span>
          <h2 id="storage-promo-title">Keep a copy in your cloud.</h2>
          <p>Connect Google Drive, OneDrive or Dropbox, then choose which completed transfers to save. Device-to-device sending stays separate.</p>
        </div>
        <div className="storage-promo-actions">
          <div className="storage-provider-names"><span>Google Drive</span><span>OneDrive</span><span>Dropbox</span></div>
          <button type="button" className="storage-promo-button" onClick={() => onSelectScreen('storage')}>
            Connect storage <ArrowUpRight size={16} strokeWidth={1.8} />
          </button>
        </div>
      </section>

      <section className="guide-section" aria-labelledby="home-guide-title">
        <div className="editorial-section-intro">
          <h2 id="home-guide-title">How a transfer works</h2>
          <p>Send starts with a file. Receive starts with a code. These are the few steps between the two devices.</p>
        </div>
        <ol className="guide-steps">
          <li>
            <span className="guide-number">01</span>
            <div><h3>Choose what to send</h3><p>Select one or more files on the sending device. The page creates a QR code and a short transfer code for the other person.</p></div>
          </li>
          <li>
            <span className="guide-number">02</span>
            <div><h3>Pair the devices</h3><p>Open Receive on the second device. Scan the QR code or enter the six characters. There is no email, account or app install step.</p></div>
          </li>
          <li>
            <span className="guide-number">03</span>
            <div><h3>Review and transfer</h3><p>The receiver can accept or decline each file. Both people can follow progress or cancel. If a connection drops, that file needs to be sent again.</p></div>
          </li>
        </ol>
      </section>

      <section className="session-section" aria-labelledby="session-section-title">
        <div className="editorial-section-intro session-section-intro">
          <h2 id="session-section-title">Keep the conversation going</h2>
          <p>Keep the conversation beside the transfer. The shared dock moves between chat and calling once both devices are connected.</p>
        </div>
        <div className="communication-grid">
          <article className="communication-feature">
            <span className="communication-icon"><MessageCircle size={20} strokeWidth={1.7} /></span>
            <h3>Talk while you share</h3>
            <p>Send text, share more files from the conversation and see a small typing indicator when the other person is writing.</p>
          </article>
          <article className="communication-feature">
            <span className="communication-icon"><PhoneCall size={20} strokeWidth={1.7} /></span>
            <h3>Make a voice call</h3>
            <p>Start an audio call from the connected session. Mute, return to chat or end the call from the call controls.</p>
          </article>
          <article className="communication-feature">
            <span className="communication-icon"><MonitorUp size={20} strokeWidth={1.7} /></span>
            <h3>Show the full picture</h3>
            <p>Use video, share your screen during the call and save a call recording locally to your device.</p>
          </article>
        </div>
      </section>

      <section className="privacy-section" aria-labelledby="privacy-title">
        <div className="privacy-statement">
          <span className="editorial-kicker">Privacy</span>
          <h2 id="privacy-title">Direct transfer stays direct.</h2>
        </div>
        <div className="privacy-detail">
          <p>During a direct transfer, file contents travel through an encrypted WebRTC connection between the two devices. The signalling service helps them meet; it does not receive or store those file bytes. A cloud provider receives a separate copy only if you choose Save a copy.</p>
          <p>Chat normally uses that peer connection too. If it is unavailable, the app can use a server relay and labels those messages as relayed. Call media remains on WebRTC.</p>
          <div className="privacy-facts">
            <span><ShieldCheck size={16} strokeWidth={1.8} /> Encrypted in transit</span>
            <span><FileText size={16} strokeWidth={1.8} /> No file storage</span>
          </div>
        </div>
      </section>

      <section className="compatibility-section" aria-labelledby="compatibility-title">
        <div className="compatibility-heading">
          <h2 id="compatibility-title">Before a large transfer</h2>
          <p>Check your connection with Speed test at the top. The browser also affects how large an incoming file your device can comfortably handle.</p>
        </div>
        <div className="browser-notes">
          <article>
          <span>Chrome and Edge</span>
            <h3>Write to disk as it arrives</h3>
            <p>On supported desktop versions, incoming data can be written to disk during the transfer, keeping memory use steadier.</p>
          </article>
          <article>
          <span>Safari, Firefox and iOS</span>
            <h3>Memory limits matter</h3>
            <p>These browsers hold an incoming file in memory until it is complete. Practical size depends on the device. Transfers do not resume after a disconnect.</p>
          </article>
        </div>
        <p className="compatibility-note">Up to 1 TB is the target. That size still needs end-to-end testing, and the planned survey flow is not connected yet.</p>
      </section>

      <section className="home-roadmap" aria-labelledby="home-roadmap-title">
        <div className="roadmap-heading">
          <div>
            <h2 id="home-roadmap-title">Still to come</h2>
          </div>
          <p>These features are planned for a later release.</p>
        </div>
        <div className="roadmap-list">
          <div><Clock3 size={17} strokeWidth={1.7} /><span>Transfer history</span></div>
          <div><RotateCcw size={17} strokeWidth={1.7} /><span>Resume a transfer</span></div>
          <div><Link2 size={17} strokeWidth={1.7} /><span>Protected links</span></div>
        </div>
      </section>
    </section>
  );
}
