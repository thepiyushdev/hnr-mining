import TgeModal from './TgeModal.jsx';
import { useEffect, useState, useCallback } from 'react';
import {
  Clock,
  Copy,
  Share2,
  ShieldCheck,
  Trophy,
  X,
  CheckCircle2,
  RefreshCw,
  Award,
  Sparkles,
} from 'lucide-react';
import { openLink } from '../lib/tg';
import { toast } from './ui.jsx';

const END_MS = new Date('2027-01-25T15:30:00.000Z').getTime();

function useCountdown() {
  const [left, setLeft] = useState(() => Math.max(0, END_MS - Date.now()));
  useEffect(() => {
    const id = setInterval(() => setLeft(Math.max(0, END_MS - Date.now())), 1000);
    return () => clearInterval(id);
  }, []);
  const s = Math.floor(left / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return { expired: left <= 0, text: `${d}d : ${pad(h)}h : ${pad(m)}m : ${pad(sec)}s` };
}

const SCOPED_CSS = `
.r10k-backdrop {
  position: fixed !important;
  inset: 0 !important;
  z-index: 95 !important;
  background: rgba(10, 15, 25, 0.72) !important;
  backdrop-filter: blur(4px) !important;
  -webkit-backdrop-filter: blur(4px) !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  padding: 12px !important;
}
.r10k-modal {
  width: 100% !important;
  max-width: 390px !important;
  max-height: 92vh !important;
  overflow-y: auto !important;
  background: #F4F7FA !important;
  border-radius: 24px !important;
  border: 2px solid #FFFFFF !important;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35) !important;
  color: #111827 !important;
}
.r10k-hero {
  position: relative !important;
  height: 174px !important;
  overflow: hidden !important;
  background: linear-gradient(135deg, #0E7AE6 0%, #1CB0F6 50%, #0066EB 100%) !important;
}
.r10k-hero-img {
  position: absolute !important;
  inset: 0 !important;
  width: 100% !important;
  height: 100% !important;
  object-fit: cover !important;
  object-position: right center !important;
  display: block !important;
}
.r10k-hero-scrim {
  position: absolute !important;
  inset: 0 !important;
  background: linear-gradient(90deg, rgba(8, 36, 94, 0.86) 0%, rgba(10, 56, 128, 0.52) 56%, rgba(0, 0, 0, 0.08) 100%) !important;
  padding: 14px 14px 12px 14px !important;
  display: flex !important;
  flex-direction: column !important;
  justify-content: space-between !important;
}
.r10k-pill-green {
  display: inline-flex !important;
  align-items: center !important;
  gap: 5px !important;
  background: #0066EB !important;
  color: #0F172A !important;
  font-size: 10px !important;
  font-weight: 900 !important;
  letter-spacing: 0.04em !important;
  text-transform: uppercase !important;
  padding: 4px 9px !important;
  border-radius: 999px !important;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2) !important;
}
.r10k-close {
  width: 30px !important;
  height: 30px !important;
  border-radius: 999px !important;
  background: rgba(15, 23, 42, 0.5) !important;
  border: 1px solid rgba(255, 255, 255, 0.35) !important;
  color: #FFFFFF !important;
  display: grid !important;
  place-items: center !important;
  cursor: pointer !important;
}
.r10k-gold-big {
  font-size: 32px !important;
  font-weight: 900 !important;
  line-height: 1 !important;
  letter-spacing: -0.02em !important;
  background: linear-gradient(180deg, #EEF6FF 0%, #007AFF 52%, #007AFF 100%) !important;
  -webkit-background-clip: text !important;
  -webkit-text-fill-color: transparent !important;
  filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.45)) !important;
  margin: 0 !important;
}
.r10k-gold-sub {
  font-size: 16px !important;
  font-weight: 900 !important;
  line-height: 1.15 !important;
  letter-spacing: 0.01em !important;
  background: linear-gradient(180deg, #D6E8FF 0%, #007AFF 65%, #007AFF 100%) !important;
  -webkit-background-clip: text !important;
  -webkit-text-fill-color: transparent !important;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.45)) !important;
  margin: 2px 0 0 0 !important;
}
.r10k-subtitle {
  font-size: 11px !important;
  font-weight: 700 !important;
  color: rgba(255, 255, 255, 0.94) !important;
  margin: 4px 0 0 0 !important;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.4) !important;
}
.r10k-timer-pill {
  display: inline-flex !important;
  align-items: center !important;
  gap: 5px !important;
  margin-top: 7px !important;
  padding: 4px 10px !important;
  border-radius: 999px !important;
  background: rgba(15, 23, 42, 0.45) !important;
  border: 1px solid rgba(255, 255, 255, 0.35) !important;
  color: #FFFFFF !important;
  font-size: 11px !important;
  font-weight: 800 !important;
  width: fit-content !important;
}
.r10k-body {
  padding: 12px !important;
  display: flex !important;
  flex-direction: column !important;
  gap: 10px !important;
}
.r10k-card {
  background: #FFFFFF !important;
  border: 1px solid #E2E8F0 !important;
  border-radius: 16px !important;
  padding: 11px 13px !important;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04) !important;
}
.r10k-btn-share {
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 6px !important;
  width: 100% !important;
  padding: 11px 12px !important;
  border-radius: 14px !important;
  background: linear-gradient(180deg, #0066EB 0%, #0066EB 100%) !important;
  border: none !important;
  border-bottom: 3px solid #0066EB !important;
  color: #FFFFFF !important;
  font-size: 13.5px !important;
  font-weight: 900 !important;
  white-space: nowrap !important;
  cursor: pointer !important;
}
.r10k-btn-copy {
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 6px !important;
  width: 100% !important;
  padding: 11px 12px !important;
  border-radius: 14px !important;
  background: #FFFFFF !important;
  border: 1.5px solid #D5DEE8 !important;
  border-bottom: 3px solid #C6D1DE !important;
  color: #111827 !important;
  font-size: 13.5px !important;
  font-weight: 900 !important;
  white-space: nowrap !important;
  cursor: pointer !important;
}
.r10k-home-banner {
  position: relative !important;
  width: 100% !important;
  height: 112px !important;
  border-radius: 20px !important;
  overflow: hidden !important;
  border: 2px solid #148EC7 !important;
  box-shadow: 0 4px 0 #148EC7 !important;
  background: linear-gradient(135deg, #0E7AE6 0%, #1CB0F6 52%, #0066EB 100%) !important;
  text-align: left !important;
  display: block !important;
  padding: 0 !important;
  cursor: pointer !important;
}
`;

export default function Ref10kEvent({ showBanner = false }) {
  const timer = useCountdown();
  const [open, setOpen] = useState(false);
  const [tgeOpen, setTgeOpen] = useState(false);
  const handleClose = () => {
    setOpen(false);
    if (!sessionStorage.getItem('hnr_tge_seen_v1')) {
      sessionStorage.setItem('hnr_tge_seen_v1', '1');
      setTimeout(() => setTgeOpen(true), 120);
    }
  };
  const [spinning, setSpinning] = useState(false);
  const [data, setData] = useState({
    pool_usd: 10000,
    min_mining_claims: 2,
    total_verified_global: 0,
    per_ref_usd: 0,
    my_verified: 0,
    my_pending: 0,
    my_rank: null,
    my_share_usd: 0,
    ref_link: 'https://t.me/HNRCOIN_bot',
    leaderboard: [],
  });

  const load = useCallback(async (manual = false) => {
    if (manual) setSpinning(true);
    try {
      const initData = window.Telegram?.WebApp?.initData || '';
      const r = await fetch('/api/offer-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData, action: 'ref10k_event_status' }),
      });
      const j = await r.json();
      if (j?.ok) setData(j);
    } catch {}
    setSpinning(false);
  }, []);

  useEffect(() => {
    if (timer.expired) return;
    if (!sessionStorage.getItem('hnr_ref10k_seen_v2')) {
      sessionStorage.setItem('hnr_ref10k_seen_v2', '1');
      setOpen(true);
    }
    load();
  }, [timer.expired, load]);

  if (timer.expired) return null;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(data.ref_link);
      toast('success', 'Invite Link Copied!', 'Share with friends to grow your $10,000 share');
    } catch {
      toast('warn', 'Copy Link', data.ref_link);
    }
  };

  const shareTg = () => {
    const text =
      'HanuraCoin just launched a 30-Day $10,000 $HNR Referral Pool! Join via my link & complete 2 mining claims to start earning:';
    const url = `https://t.me/share/url?url=${encodeURIComponent(data.ref_link)}&text=${encodeURIComponent(text)}`;
    openLink(url);
  };

  const rankColor = (rank) => {
    if (rank === 1) return '#0066EB';
    if (rank === 2) return '#64748B';
    if (rank === 3) return '#0066EB';
    return '#94A3B8';
  };

  return (
    <>
      <style>{SCOPED_CSS}</style>

      {showBanner && (
        <div style={{ padding: '10px 16px 2px 16px' }}>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="r10k-home-banner"
          >
            <img
              src="/ui/banner_ref10k_main.webp"
              alt="$10,000 Referral Pool"
              fetchPriority="high"
              className="r10k-hero-img"
            />
            <div className="r10k-hero-scrim" style={{ padding: '10px 13px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span className="r10k-pill-green">
                  <ShieldCheck size={11} /> Early Stage 0
                </span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '3px 8px',
                    borderRadius: 999,
                    background: 'rgba(15,23,42,0.55)',
                    border: '1px solid rgba(255,255,255,0.28)',
                    color: '#007AFF',
                    fontSize: 10,
                    fontWeight: 800,
                  }}
                  className="num"
                >
                  <Clock size={10} /> {timer.text}
                </span>
              </div>

              <div>
                <p
                  className="num"
                  style={{
                    margin: 0,
                    fontSize: 20,
                    fontWeight: 900,
                    lineHeight: 1.1,
                    color: '#FFFFFF',
                    textShadow: '0 2px 4px rgba(0,0,0,0.45)',
                  }}
                >
                  <span style={{ color: '#007AFF' }}>$10,000</span>{' '}
                  <span style={{ fontSize: 13, color: '#D6E8FF' }}>in $HNR Pool</span>
                </p>
                <p
                  style={{
                    margin: '2px 0 0 0',
                    fontSize: 11,
                    fontWeight: 700,
                    color: 'rgba(255,255,255,0.92)',
                  }}
                >
                  Verified Refers (2+ Mining) · Est. Share:{' '}
                  <span style={{ color: '#007AFF', fontWeight: 900 }} className="num">
                    ${data.my_share_usd.toFixed(2)}
                  </span>{' '}
                  →
                </p>
              </div>
            </div>
          </button>
        </div>
      )}

      {open && (
        <div
          className="r10k-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
        >
          <div className="r10k-modal">
            {/* Compact 3D Hero Header */}
            <div className="r10k-hero">
              <img
                src="/ui/banner_ref10k_main.webp"
                alt="$10,000 Referral Pool"
                className="r10k-hero-img"
              />
              <div className="r10k-hero-scrim">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span className="r10k-pill-green">
                    <ShieldCheck size={12} /> Early Stage 0
                  </span>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="r10k-close"
                    aria-label="Close"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div>
                  <h2 className="r10k-gold-big num">$10,000</h2>
                  <p className="r10k-gold-sub">IN $HNR POOL</p>
                  <p className="r10k-subtitle">30-Day Verified Referral Event</p>
                  <div className="r10k-timer-pill num">
                    <Clock size={12} /> Ends in {timer.text}
                  </div>
                </div>
              </div>
            </div>

            {/* Clean Compact Body */}
            <div className="r10k-body">
              {/* Card 1: $23M Funding */}
              <div className="r10k-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <CheckCircle2 size={16} style={{ color: '#007AFF', flexShrink: 0 }} />
                  <span style={{ fontSize: 13.5, fontWeight: 800, color: '#0F172A' }}>
                    500,000 $HNR Community & Airdrop Pool
                  </span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    marginTop: 5,
                    paddingLeft: 24,
                    fontSize: 12,
                    fontWeight: 600,
                    color: '#64748B',
                  }}
                >
                  <Award size={14} style={{ color: '#007AFF', flexShrink: 0 }} />
                  <span>Early Stage 0 · Planned TGE Q1 2027</span>
                </div>
              </div>

              {/* Card 2: Your Live Pool Share */}
              <div className="r10k-card" style={{ padding: '12px 13px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <img
                    src="/ui/icon_verified_ref.webp"
                    alt="Verified Refer"
                    style={{
                      width: 58,
                      height: 58,
                      borderRadius: 14,
                      border: '2px solid #0066EB',
                      objectFit: 'cover',
                      flexShrink: 0,
                      display: 'block',
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ margin: '0 0 6px 0', fontSize: 13.5, fontWeight: 800, color: '#0F172A' }}>
                      Your Live Pool Share
                    </p>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.25fr', gap: 6 }}>
                      <div>
                        <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: '#64748B' }}>Verified</p>
                        <p className="num" style={{ margin: '1px 0 0 0', fontSize: 18, fontWeight: 900, color: '#0066EB', lineHeight: 1.1 }}>
                          {data.my_verified}
                        </p>
                      </div>
                      <div>
                        <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: '#64748B' }}>Pending</p>
                        <p className="num" style={{ margin: '1px 0 0 0', fontSize: 18, fontWeight: 900, color: '#007AFF', lineHeight: 1.1 }}>
                          {data.my_pending}
                        </p>
                      </div>
                      <div>
                        <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: '#64748B' }}>Est. Share</p>
                        <p className="num" style={{ margin: '1px 0 0 0', fontSize: 18, fontWeight: 900, color: '#1CB0F6', lineHeight: 1.1 }}>
                          ${data.my_share_usd.toFixed(2)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    marginTop: 10,
                    paddingTop: 9,
                    borderTop: '1px solid #EEF2F6',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 11.5,
                    fontWeight: 600,
                    color: '#475569',
                  }}
                >
                  <CheckCircle2 size={14} style={{ color: '#007AFF', flexShrink: 0 }} />
                  <span>Friend completes 2+ mining claims = Verified · Unlocks as $HNR at TGE</span>
                </div>
              </div>

              {/* Card 3: Live Standings · Top Referrers */}
              <div className="r10k-card">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 8,
                  }}
                >
                  <p
                    style={{
                      margin: 0,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 13.5,
                      fontWeight: 800,
                      color: '#0F172A',
                    }}
                  >
                    <Trophy size={15} style={{ color: '#007AFF' }} /> Live Standings · Top Referrers
                  </p>
                  <button
                    type="button"
                    onClick={() => load(true)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      padding: 4,
                      color: '#64748B',
                      cursor: 'pointer',
                      display: 'grid',
                      placeItems: 'center',
                    }}
                    aria-label="Refresh"
                  >
                    <RefreshCw size={13} className={spinning ? 'animate-spin' : ''} />
                  </button>
                </div>

                {data.leaderboard.length === 0 ? (
                  <div
                    style={{
                      padding: '8px 4px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 12,
                      fontWeight: 600,
                      color: '#64748B',
                    }}
                  >
                    <Sparkles size={14} style={{ color: '#007AFF', flexShrink: 0 }} />
                    <span>Fresh campaign! Invite 1 verified friend (2+ mining) to take #1.</span>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    {data.leaderboard.slice(0, 5).map((r) => (
                      <div
                        key={r.telegram_id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          padding: r.is_me ? '4px 8px' : '2px 0',
                          borderRadius: r.is_me ? 10 : 0,
                          background: r.is_me ? '#EEF6FF' : 'transparent',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          <span
                            className="num"
                            style={{
                              fontSize: 13,
                              fontWeight: 900,
                              color: rankColor(r.rank),
                              width: 24,
                              flexShrink: 0,
                            }}
                          >
                            #{r.rank}
                          </span>
                          <span
                            style={{
                              fontSize: 13,
                              fontWeight: 800,
                              color: '#0F172A',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {r.name}
                            {r.is_me ? ' (You)' : ''}
                          </span>
                        </div>
                        <span
                          className="num"
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            color: '#64748B',
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                          }}
                        >
                          {r.verified} verified ·{' '}
                          <b style={{ color: '#1CB0F6', fontWeight: 900 }}>
                            ${r.share_usd.toFixed(2)}
                          </b>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Bottom 2 Action Buttons */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, paddingTop: 2 }}>
                <button type="button" onClick={shareTg} className="r10k-btn-share">
                  <Share2 size={15} /> Share Invite
                </button>
                <button type="button" onClick={copyLink} className="r10k-btn-copy">
                  <Copy size={15} /> Copy Link
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    
      <TgeModal open={tgeOpen} onClose={() => setTgeOpen(false)} />
    </>
  );
}
