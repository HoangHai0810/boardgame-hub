/* ---------- Avatar picker (design "Chọn avatar", redesign 2026-12-02):
 *  big selected avatar, name field, 6 background colors, 12-animal grid.
 *  Saved to localStorage; the transports send it with the join so the
 *  whole table sees it (see platform/art.ts + transport/net*.ts).
 *  One screen, no scroll — phone (390×844 and 312×675 at 125% zoom) and
 *  laptop (1280×800 and 1024×640): short viewports shrink the preview
 *  and the animal circles and drop the hint line instead of scrolling.
 *  Animals are plain circles with the name under (design), the picked
 *  one carries a gold ring; the preview re-pops on every change. ------ */
import { useState } from 'react';
import { AVATARS, AVATAR_BGS, avatarSrc, getAvatar, setAvatar } from './art';
import { t, Lang } from './i18n';

export default function AvatarPicker({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const d = t(lang);
  const cur = getAvatar();
  const [animal, setAnimal] = useState(cur.animal);
  const [bg, setBg] = useState(cur.bg);
  const [name, setName] = useState(() => sessionStorage.getItem('ct_name') || '');
  const picked = AVATARS.find(a => a.id === animal) ?? AVATARS[0];
  const save = () => {
    setAvatar({ animal, bg });
    if (name.trim()) sessionStorage.setItem('ct_name', name.trim());
    onClose();
  };
  return (
    <div className="fixed inset-0 z-50 bg-[#15122B] overflow-y-auto">
      <div className="max-w-3xl lg:max-w-5xl mx-auto px-4 py-3 [@media(max-width:1023px)_and_(max-height:700px)]:py-2 text-[#FFF3CF]">
        <div className="flex items-center gap-3">
          <button className="disp flex-none whitespace-nowrap font-extrabold text-[#FFF3CF] text-sm bg-[#23233F] border-2 border-[#3D3D63] rounded-full px-3 py-2.5 push" onClick={onClose}>← {d.back}</button>
          <h2 className="disp min-w-0 truncate font-extrabold text-xl max-[399px]:text-[15px] sm:text-3xl">{d.pickAvatar}</h2>
        </div>
        <div className="lg:grid lg:grid-cols-[280px_1fr] lg:gap-8 mt-3 lg:mt-5">
          <div className="text-center">
            <span key={animal + bg} className="inline-block rounded-full border-4 border-[#F5B02E] overflow-hidden anim-pop" style={{ background: bg }}>
              <img src={avatarSrc(animal)} alt={picked.vi} width={150} height={150} className="block w-[116px] h-[116px] lg:w-[150px] lg:h-[150px] [@media(max-width:1023px)_and_(max-height:700px)]:w-[76px] [@media(max-width:1023px)_and_(max-height:700px)]:h-[76px]" draggable={false} />
            </span>
            <input className="w-full max-w-[280px] mx-auto block px-4 py-2.5 font-bold mt-3 [@media(max-width:1023px)_and_(max-height:700px)]:mt-2 text-center bg-[#23233F] border-2 border-[#3D3D63] rounded-2xl text-[#FFF3CF] placeholder:text-[#7C83B8]" placeholder={d.yourName}
              value={name} maxLength={20} onChange={e => setName(e.target.value)} />
            <p className="text-[#B9BCE0] font-bold text-[13px] mt-1.5 leading-snug [@media(max-width:1023px)_and_(max-height:700px)]:hidden">{d.avatarHint}</p>
            <div className="disp font-extrabold tracking-[0.18em] text-[11px] text-[#F5B02E] mt-3">{d.avatarBg}</div>
            <div className="flex justify-center gap-2 mt-1.5">
              {AVATAR_BGS.map(c => (
                <button key={c} aria-label={c} title={c} onClick={() => setBg(c)}
                  className={`w-9 h-9 rounded-full border-2 push ${bg === c ? 'border-[#F5B02E] ring-4 ring-[#F5B02E]/40 scale-110' : 'border-[#2B2016]'}`}
                  style={{ background: c }} />
              ))}
            </div>
            <button className="disp px-5 py-2.5 rounded-2xl font-extrabold hard push bg-[#F5B02E] text-[#2B2016] text-lg w-full max-w-[280px] mt-4 [@media(max-width:1023px)_and_(max-height:700px)]:mt-3" onClick={save}>{d.saveAvatar}</button>
          </div>
          <div className="mt-4 [@media(max-width:1023px)_and_(max-height:700px)]:mt-3 lg:mt-0">
            <h3 className="disp font-extrabold text-lg lg:text-xl text-center lg:text-left">{d.chooseAnimal}</h3>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5 mt-2.5">
              {AVATARS.map(a => (
                <button key={a.id} onClick={() => { setAnimal(a.id); setBg(a.bg); }} className="flex flex-col items-center gap-1 p-1 rounded-3xl push">
                  <img src={avatarSrc(a.id)} alt={lang === 'vi' ? a.vi : a.en} width={72} height={72}
                    className={`rounded-full block border-2 border-[#2B2016] w-[60px] h-[60px] lg:w-[72px] lg:h-[72px] [@media(max-width:1023px)_and_(max-height:700px)]:w-[44px] [@media(max-width:1023px)_and_(max-height:700px)]:h-[44px] ${animal === a.id ? 'ring-4 ring-[#F5B02E] scale-105' : ''}`}
                    style={{ background: a.bg }} draggable={false} />
                  <span className={`block font-bold text-[13px] max-[399px]:text-[12px] whitespace-nowrap text-center leading-tight ${animal === a.id ? 'text-[#F5B02E]' : 'text-[#FFF3CF]'}`}>{lang === 'vi' ? a.vi : a.en}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
