// Shared in-game shell UI: every game reuses the same TopBar, chat panel
// and chat sheet. The only game-specific bits arrive as props (logo,
// reactions) or through the game's own i18n dict (d).
import { useEffect, useRef, useState } from 'react';
import type { Lang } from './i18n';

/** Small inline icons (voice + sound) — SVG, not emoji, per the v54
 *  design pass: emoji in the top bar read as decoration, icons read as
 *  controls. currentColor so the TopBar tones (navy/cream) still apply. */
function IcoHeadphones({ size = 20 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2" /><rect x="2.5" y="13" width="5" height="7" rx="2" fill="currentColor" stroke="none" /><rect x="16.5" y="13" width="5" height="7" rx="2" fill="currentColor" stroke="none" /></svg>);
}
export function IcoMic({ size = 20 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>);
}
export function IcoSpeaker({ size = 20, muted = false }: { size?: number; muted?: boolean }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none" />{muted ? <path d="M16 9l5 6M21 9l-5 6" /> : <path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" />}</svg>);
}
function IcoChat({ size = 18 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" /></svg>);
}

/** Shared status glyphs (2026-12-01 cleanup sweep): text ✓/✕ and emoji
 *  indicators (🔊✅🔗👁❤🏆🃏…) became SVG so every game draws the same
 *  strokes. currentColor throughout — callers set the colour. */
export function IcoCheck({ size = 18 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12.5 9.5 18 20 6.5" /></svg>);
}
export function IcoClose({ size = 18 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>);
}
export function IcoEye({ size = 18 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" /></svg>);
}
export function IcoHeart({ size = 16 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 20.7C6.4 16.9 3 13.6 3 9.9 3 7.2 5 5 7.6 5c1.7 0 3.3.9 4.4 2.4C13.1 5.9 14.7 5 16.4 5 19 5 21 7.2 21 9.9c0 3.7-3.4 7-9 10.8Z" /></svg>);
}
export function IcoTrophy({ size = 16 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" /><path d="M7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3M12 14v3M8 21h8M9.5 18h5" /></svg>);
}
export function IcoCard({ size = 16 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2.5" /><path d="M12 8.5 14.5 12 12 15.5 9.5 12Z" fill="currentColor" stroke="none" /></svg>);
}
export function IcoLink({ size = 16 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>);
}
export function IcoSpinner({ size = 18 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true" className="animate-spin inline-block"><path d="M12 3a9 9 0 1 1-6.4 2.6" /></svg>);
}
export function IcoDice({ size = 16 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><circle cx="8.2" cy="8.2" r="1.5" fill="currentColor" stroke="none" /><circle cx="15.8" cy="8.2" r="1.5" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" /><circle cx="8.2" cy="15.8" r="1.5" fill="currentColor" stroke="none" /><circle cx="15.8" cy="15.8" r="1.5" fill="currentColor" stroke="none" /></svg>);
}
export function IcoEquals({ size = 16 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M5 9h14M5 15h14" /></svg>);
}
export function IcoSwap({ size = 16 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h13M13.5 4.5 17 8l-3.5 3.5M20 16H7M10.5 12.5 7 16l3.5 3.5" /></svg>);
}
export function IcoRedraw({ size = 16 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v4.5h-4.5" /></svg>);
}
export function IcoArrowRight({ size = 16 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h15M13.5 6 19.5 12l-6 6" /></svg>);
}
export function IcoAlert({ size = 16 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7.5V13" /><circle cx="12" cy="16.6" r="0.6" fill="currentColor" stroke="none" /></svg>);
}

const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';

export function TopBar({ d, lang, muted, onToggleMuted, onHelp, onToggleLang, voice, tone = 'navy', logo }: { d: any; lang: Lang; muted: boolean; onToggleMuted: () => void; onHelp: () => void; onToggleLang: () => void; tone?: 'navy' | 'cream'; logo?: React.ReactNode; voice?: { speaker: 'off' | 'busy' | 'on'; mic: 'off' | 'busy' | 'on'; muted: boolean; onSpeaker: () => void; onMic: () => void } }) {
  const chip = tone === 'navy'
    ? 'bg-[#23233F] border-2 border-[#3D3D63] text-[#EDEDF7]'
    : 'bg-[#FFFBef] hard-xs text-[#2B2016]';
  const chipCls = `rounded-xl min-h-[44px] min-w-[44px] px-3 py-2.5 text-base leading-none flex items-center justify-center ${chip} push`;
  return (
    <div className="flex items-center justify-between gap-2 mb-2 relative z-20">
      <div className={`disp font-extrabold text-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 ${tone === 'navy' ? 'text-[#FFF3CF]' : 'text-[#2B2016]'}`}>{logo} <span className="hidden min-[420px]:inline">{d.title}</span></div>
      <div className="flex gap-1.5 items-center">
        {voice && (voice.speaker === 'off'
          ? <button title={d.voiceListen} aria-label={d.voiceListen} className={chipCls} onClick={voice.onSpeaker}><IcoHeadphones /></button>
          : voice.speaker === 'busy'
            ? <button title={d.voiceListen} aria-label={d.voiceListen} className={`${chipCls} !bg-[#F5B02E] !text-[#2B2016] anim-pulse-soft`} onClick={voice.onSpeaker}><IcoHeadphones /></button>
            : <>
              <button title={d.voiceLeave} aria-label={d.voiceLeave} className={`${chipCls} !bg-[#0E7C6B] !text-white`} onClick={voice.onSpeaker}><IcoHeadphones /></button>
              {voice.mic === 'off'
                ? <button title={d.voiceMicOn} aria-label={d.voiceMicOn} className={chipCls} onClick={voice.onMic}><IcoMic /></button>
                : voice.mic === 'busy'
                  ? <button title={d.voiceMicOn} aria-label={d.voiceMicOn} className={`${chipCls} !bg-[#F5B02E] !text-[#2B2016] anim-pulse-soft`} onClick={voice.onMic}><IcoMic /></button>
                  : <button title={voice.muted ? d.voiceUnmute : d.voiceMute} aria-label={voice.muted ? d.voiceUnmute : d.voiceMute} className={`${chipCls} relative ${voice.muted ? '!bg-[#C23B32] !text-white' : '!bg-[#0E7C6B] !text-white'}`} onClick={voice.onMic}><IcoMic />{voice.muted && <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-white text-[#C23B32] leading-none flex items-center justify-center border-2 border-[#C23B32]"><IcoClose size={11} /></span>}</button>}
            </>)}
        <button aria-label={d.sound ?? (lang === 'vi' ? 'Âm thanh' : 'Sound')} title={d.sound ?? (lang === 'vi' ? 'Âm thanh' : 'Sound')} className={chipCls} onClick={onToggleMuted}><IcoSpeaker muted={muted} /></button>
        <button title={d.help} aria-label={d.help} className={`${chipCls} disp font-extrabold`} onClick={onHelp}>?</button>
        <div className={`hidden min-[420px]:flex rounded-xl overflow-hidden ${tone === 'navy' ? 'border-2 border-[#3D3D63]' : 'hard-xs !shadow-none border-2'}`} role="group" aria-label="language">
          <button className={`disp px-3 py-2.5 min-h-[44px] font-extrabold text-sm leading-none ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : tone === 'navy' ? 'bg-[#23233F] text-[#B9BCE0]' : 'bg-[#FFFBef] text-[#8A7B63]'}`} onClick={() => lang !== 'vi' && onToggleLang()}>VI</button>
          <button className={`disp px-3 py-2.5 min-h-[44px] font-extrabold text-sm leading-none ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : tone === 'navy' ? 'bg-[#23233F] text-[#B9BCE0]' : 'bg-[#FFFBef] text-[#8A7B63]'}`} onClick={() => lang !== 'en' && onToggleLang()}>EN</button>
        </div>
        <button title={lang === 'vi' ? 'English' : 'Tiếng Việt'} aria-label={lang === 'vi' ? 'English' : 'Tiếng Việt'} className={`${chipCls} min-[420px]:hidden disp font-extrabold text-sm`} onClick={onToggleLang}>{lang === 'vi' ? 'EN' : 'VI'}</button>
      </div>
    </div>
  );
}

// Quick reactions + preset phrases: one-tap chat. Phrases travel as QC
// tokens and render localized in the VIEWER's language.

export const DEFAULT_REACTIONS = ['👀', '🧀', '😱', '🤔', '👍', '👎', '😂', '❓'];
const QC_KEYS = ['qc1', 'qc2', 'qc3', 'qc4'] as const;

export function chatPreview(d: any, text: string, reactions: string[] = DEFAULT_REACTIONS): string {
  const qc = /^QC([1-4])$/.exec(text);
  if (qc) return d['qc' + qc[1]];
  return text;
}

export function renderChatText(d: any, text: string, reactions: string[] = DEFAULT_REACTIONS) {
  if (reactions.includes(text)) return <span className="text-4xl leading-tight">{text}</span>;
  const qc = /^QC([1-4])$/.exec(text);
  if (qc) return <span>{d['qc' + qc[1]]}</span>;
  return <span>{text}</span>;
}

// Module-level ON PURPOSE: this panel owns the draft text and the scroll
// box. When it lived inside App, every state broadcast remounted it — the
// draft vanished mid-typing, focus was lost, old messages re-animated and
// scrollIntoView dragged the whole page up and down. Auto-scroll now only
// moves THIS box, and only while the reader is already near the bottom
// (or the newest message is their own).

// "Retry in default mode" button for transport errors that tell the player
// to leave ?server= / ?net= behind — the UI now offers the action itself.
export function RetryDefaultButton({ d }: { d: any }) {
  let show = false;
  try { const q = new URLSearchParams(location.search); show = q.has('server') || q.has('net'); } catch { /* ignore */ }
  if (!show) return null;
  return (
    <div className="text-center mt-2">
      <button className={`${BTN} btn-amber !py-2.5`} onClick={() => { const u = new URL(location.href); u.searchParams.delete('server'); u.searchParams.delete('net'); location.href = u.toString(); }}>{d.retryDefault}</button>
    </div>
  );
}

export function ChatPanel({ chat, myId, d, height = 'h-48', onChat, reactions = DEFAULT_REACTIONS, readOnly = false, readOnlyNote, quickRow = true }: { chat: any[]; myId?: string; d: any; height?: string; onChat: (text: string) => void; reactions?: string[]; readOnly?: boolean; readOnlyNote?: string; quickRow?: boolean }) {
  const [text, setText] = useState('');
  const boxRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  const send = () => { if (text.trim()) { onChat(text); setText(''); } };
  useEffect(() => {
    const el = boxRef.current; if (!el) return;
    const lastMine = chat.length > 0 && chat[chat.length - 1].fromId === myId;
    if (stickRef.current || lastMine) el.scrollTop = el.scrollHeight;
  }, [chat.length, myId]);
  return (
    <div className={`text-left ${height === 'flex' ? 'flex flex-col flex-1 min-h-0' : ''}`}>
      <div ref={boxRef}
        onScroll={e => { const el = e.currentTarget; stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}
        className={`bg-[#FFFBef] hard-sm !shadow-none rounded-3xl p-3 ${height === 'flex' ? 'flex-1 min-h-0' : height} overflow-y-auto space-y-2`}>
        {chat.length === 0 && <p className="text-center text-gray-400 font-bold py-4">{d.chatEmpty}</p>}
        {chat.map((m: any, i: number) => {
          const mine = m.fromId === myId;
          return (
            <div key={`${m.ts}-${m.fromId}-${i}`} className={`flex ${mine ? 'justify-end' : 'justify-start'} anim-slide-up`}>
              <div className={`max-w-[80%] rounded-2xl px-3 py-2 border-2 border-[#2B2016] shadow-[0_2px_0_#2B2016] ${mine ? 'bg-[#FFDF8E] rounded-br-md' : 'bg-white rounded-bl-md'}`}>
                <div className="text-xs font-extrabold text-[#8A7B63]">{m.fromName} · {new Date(m.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                <div className="leading-snug">{renderChatText(d, m.text, reactions)}</div>
              </div>
            </div>);
        })}
      </div>
      {readOnly ? (
        <p className="text-center font-extrabold text-[#8A7B63] text-sm mt-2 py-2">{readOnlyNote ?? d.deadSpectate ?? ''}</p>
      ) : (<>
      {quickRow && (
      <div className="flex gap-1.5 mt-2 overflow-x-auto pb-1" aria-label="quick reactions">
        {reactions.map(e => (
          <button key={e} aria-label={e} title={e} className="text-2xl bg-white hard-xs rounded-full w-10 h-10 shrink-0 active:scale-90 transition"
            onClick={() => onChat(e)}>{e}</button>
        ))}
        {QC_KEYS.map((k, i) => (
          <button key={k} className="text-xs font-extrabold bg-[#DCEBFB] text-[#1D4E89] hard-xs rounded-full px-3 h-10 shrink-0 active:scale-95 transition whitespace-nowrap"
            onClick={() => onChat('QC' + (i + 1))}>{d[k]}</button>
        ))}
      </div>
      )}
      <div className="flex gap-2 mt-2">
        <input className="inp flex-1 min-w-0 px-4 py-2.5 font-bold" placeholder={d.chatPh} maxLength={300}
          value={text} onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') send(); }} />
        <button className={`${BTN} btn-amber !px-4 !py-2`} onClick={send} title={d.send} aria-label={d.send}>➤</button>
      </div>
      </>)}
    </div>
  );
}

export function ChatSheet({ open, onClose, chat, myId, d, onChat, reactions = DEFAULT_REACTIONS, readOnly = false, readOnlyNote, quickRow = true }: { open: boolean; onClose: () => void; chat: any[]; myId?: string; d: any; onChat: (t: string) => void; reactions?: string[]; readOnly?: boolean; readOnlyNote?: string; quickRow?: boolean }) {
  if (!open) return null;
  // Close label: game dicts carry no close key — fall back on the saved
  // platform language (same source Hub reads).
  const closeLabel = d.closeChat ?? d.close ?? (() => { try { return localStorage.getItem('ct_lang') === 'en' ? 'Close' : 'Đóng'; } catch { return 'Đóng'; } })();
  return (
    <div className="absolute inset-0 z-50 flex flex-col justify-end">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-3xl mx-auto h-[62%] bg-[#FFF3CF] border-t-[3px] border-x-[3px] border-[#2B2016] rounded-t-[28px] p-3 flex flex-col anim-slide-up shadow-2xl">
        <div className="flex items-center justify-between mb-1">
          <span className="disp font-extrabold text-lg text-[#2B2016] inline-flex items-center gap-2"><IcoChat size={18} /> {d.chatTitle ?? 'Chat'}</span>
          <button className="bg-white hard-xs push rounded-full w-11 h-11 text-[#2B2016] flex items-center justify-center" onClick={onClose} title={closeLabel} aria-label={closeLabel}><IcoClose size={18} /></button>
        </div>
        <ChatPanel chat={chat} myId={myId} d={d} height="flex" onChat={onChat} reactions={reactions} readOnly={readOnly} readOnlyNote={readOnlyNote} quickRow={quickRow} />
      </div>
    </div>
  );
}

/** Display-name length cap shared by every landing + the avatar picker. */
export const NAME_MAX = 20;

/** Invite-link join screen (design "Vào phòng qua link mời", 2026-12-02):
 *  navy hero (eyebrow, game title, one-line sub, room-code pill) over a
 *  cream name form. The caller keeps its own top icon row (back / sound /
 *  help / lang) positioned absolute above this panel, like the
 *  cheese-thief landing does. The design's host name + in-room avatar
 *  stack are NOT rendered: the client cannot know who is inside before
 *  joining (no pre-join presence in the transports), so showing them
 *  would be fake UI. Empty-name state: neutral until the first join
 *  attempt, then the field turns red with an error line and the button
 *  mutes (design board Join-Invite-Error). */
export function InviteJoinPanel({ eyebrow, title, sub, code, nameLabel, namePlaceholder, nameHint, errorText, joinLabel, createLabel, name, onName, onJoin, onCreate, heroBg = '#15122B', footer }: {
  eyebrow: string;
  title: string;
  sub: string;
  code: string;
  nameLabel: string;
  namePlaceholder: string;
  nameHint: string;
  errorText: string;
  joinLabel: (code: string) => string;
  createLabel: string;
  name: string;
  onName: (n: string) => void;
  onJoin: (n: string) => void;
  onCreate: () => void;
  heroBg?: string;
  footer?: React.ReactNode;
}) {
  const [tried, setTried] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const empty = !name.trim();
  const showErr = tried && empty;
  const attempt = () => {
    if (empty) { setTried(true); setShakeKey(k => k + 1); inputRef.current?.focus(); return; }
    onJoin(name.trim());
  };
  return (
    <div className="relative min-h-dvh bg-[#FFF3CF] flex flex-col lg:grid lg:grid-cols-2">
      <div className="relative text-center px-5 pt-[76px] pb-8 lg:m-10 lg:rounded-[32px] lg:flex lg:flex-col lg:justify-center lg:py-16 lg:px-8 overflow-hidden" style={{ background: heroBg }}>
        <p className="disp relative text-[#F5B02E] font-extrabold tracking-[0.16em] text-xs">{eyebrow}</p>
        <h1 className="disp relative text-[#FFF3CF] font-extrabold text-[44px] lg:text-6xl leading-[1.05] mt-1.5">{title}</h1>
        <p className="relative text-[#CFC8F5] font-bold text-[15px] leading-snug mt-2 max-w-[340px] mx-auto">{sub}</p>
        <div className="relative mt-4">
          <span className="disp inline-block bg-[#23233F] border-2 border-[#3D3D63] text-[#FFF3CF] font-extrabold tracking-[0.3em] text-lg rounded-full px-5 py-1.5">{code}</span>
        </div>
      </div>
      <div className="flex-1 lg:flex lg:flex-col lg:justify-center px-5 pt-6 pb-8 lg:py-10 lg:pr-10">
        <div className="w-full max-w-[460px] mx-auto">
          <label className="disp block font-extrabold tracking-[0.14em] text-[11px] text-[#8A7B63]" htmlFor="invite-name">{nameLabel}</label>
          <div key={shakeKey} className={shakeKey ? 'anim-pop' : ''}>
            <input id="invite-name" ref={inputRef} className={`w-full mt-1.5 px-4 py-3.5 rounded-2xl border-2 bg-[#FFFBef] font-extrabold text-lg text-[#2B2016] placeholder:text-[#B4A582] placeholder:font-bold outline-none ${showErr ? 'border-[#C23B32]' : 'border-[#2B2016]'}`}
              placeholder={namePlaceholder} value={name} maxLength={NAME_MAX} autoComplete="off"
              onChange={e => onName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') attempt(); }} />
          </div>
          {showErr ? (
            <p className="flex items-center gap-1.5 font-extrabold text-sm text-[#C23B32] mt-2 anim-slide-up"><IcoAlert size={16} /> {errorText}</p>
          ) : (
            <div className="flex items-baseline justify-between gap-2 mt-2">
              <p className="font-bold text-[13px] text-[#8A7B63]">{nameHint}</p>
              <p className="font-bold text-[13px] text-[#8A7B63] tabular-nums">{name.length}/{NAME_MAX}</p>
            </div>
          )}
          <button className={`disp w-full mt-4 px-5 py-3.5 rounded-2xl font-extrabold text-lg hard push flex items-center justify-center gap-2 ${empty ? 'bg-[#E7D9AE] text-[#8A7B63]' : 'bg-[#F5B02E] text-[#2B2016]'}`} onClick={attempt}>
            <IcoArrowRight size={18} /> {joinLabel(code)}
          </button>
          <div className="text-center mt-4">
            <button className="font-extrabold text-[#2B2016] underline underline-offset-4 push" onClick={onCreate}>{createLabel}</button>
          </div>
          {footer}
        </div>
      </div>
    </div>
  );
}
