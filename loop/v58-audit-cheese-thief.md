# v58 audit — Chuột Phô Mai (cheese-thief), design vs live build v57

- **Live build audited:** v57, commit `9068c283`, bundle `index-CUTOdBgk.js` (184303 B), served at `http://127.0.0.1:4173`
- **Design source:** `loop/design-v58/cheese-thief/*.png` — all 21 screens read (phone 390×844; `*laptop*` 1280×800)
- **Method (read-only, no code edited):**
  - Fresh live shots with my own script `/tmp/v58-ct-shots.mjs` (landing + lobby + join + avatar picker, phone + laptop, local aedes broker on 127.0.0.1:9101) and `/tmp/v58-ct-runner.mjs` (full games: phone 4p host+2 guests+1 bot; laptop 8p host+7 bots, broker 9103) — shots in `/tmp/v58-ct/`.
  - Precise fit probe `/tmp/v58-ct-fitprobe.mjs`: measured the **lowest visible descendant's `getBoundingClientRect().bottom`** inside the inner container (never `documentElement.scrollHeight` — root is `min-h-dvh` and floors at viewport height; the `.max-w-3xl` container bottom itself is meaningless because the parent is `h-dvh overflow-hidden`).
  - Code: `client/src/games/cheese-thief/GameApp.tsx` (1274 lines), `i18n.ts`, `client/src/platform/ui.tsx` (TopBar/ChatPanel), `GameCard.tsx` (RoleCard), `art.ts`, `AvatarPicker.tsx`, `games/cheese-thief/logic.ts` (engine rules).
  - v57 hunt shots under `loop/hunt-v57/` used only where noted; two of them are **stale** (see "Evidence notes" at the end).
- **Palette (pixel-sampled):** design navy `#15122B` = live `#15122B`; cream `#FFF3CF` = live; amber `#F5B02E` = live (`btn-amber`). Palette matches — no palette mismatches filed.
- **Severity:** high = wrong layout / visible defect / action unreachable / fit failure; medium = label/layout/art difference; low = minor/truncation/cosmetic.

## Counts

- **High: 7** · **Medium: 50** · **Low: 9** · **Design errors / DO-NOT-COPY: 8**
- (Diagnosis-covered items below are NOT counted here — they are already specified in `v58-diagnosis.md`.)

## Already covered by v58-diagnosis.md — NOT re-listed as new findings

- Landing: cheese wedge (120px, `GameApp.tsx:639`, `bottom-[10px]`, z-10) covers the 4th animal's face. Confirmed live: cheese rect `[195,297,318,391]` vs cat img `[271,303,335,367]` (probe) — cheese covers most of the cat on phone AND laptop.
- Landing: no back-to-hub button — CT is the only game without one. Confirmed: `backToHub` exists in CT `i18n.ts` (`← Sảnh game`) but is never rendered in CT `GameApp.tsx` (other games render it, e.g. Coup `GameApp.tsx:649,710`).
- Landing: `howLink` = "Cách chơi trong 1 phút" → "Cách chơi". Confirmed live (`i18n.ts` `howLink`).

## Fit table (inner-content bottom vs viewport; measured, not `scrollHeight`)

| Screen | Size | Content bottom | Verdict |
|---|---|---|---|
| Landing | 390×844 | grid 819 | FITS |
| Landing | 1280×800 | grid 800 | FITS (exact) |
| Join-via-link | 390×844 | grid 734 | FITS |
| Lobby 4p | 390×844 | start btn 888 | **OVERFLOW 44px — HIGH (H1)** |
| Lobby 5p | 390×844 | start btn 896 | **OVERFLOW 52px — HIGH (H1)** |
| Lobby 8p | 390×844 | start btn 832 | FITS (12px margin) |
| Lobby 5p / 8p | 1280×800 | ≤784 | FITS |
| Role reveal | 390×844 | 832 | FITS |
| Role reveal | 1280×800 | 784 | FITS |
| Night, sleeping, 8p | 390×844 | ~710 | FITS (v57-shot) |
| Night, awake, 4p | 390×844 | ~835 | FITS, tight (v57-shot) |
| Night, sleeping, 8p | 1280×800 | ~770 | FITS (v57-shot) |
| Night, **awake, 8p** | 1280×800 | **peek card 939** | **OVERFLOW 139px — HIGH (H2)** |
| Day 4p | 390×844 | ~830 | FITS, tight (live-shot) |
| Day 8p | 1280×800 | ~770 | FITS (live-shot) |
| Voting 4p | 390×844 | ~835 | FITS, tight (live-shot) |
| Voting 8p | 1280×800 | ~770 | FITS (live-shot) |
| Results 4p | 390×844 | ~835 | FITS, tight, recap scrolls internally (live-shot) |
| Results 8p | 1280×800 | ~775 | FITS (live-shot) |
| Recruit, non-thief | 1280×800 | sparse | FITS (content mostly empty) |
| Avatar picker | 390×844 | scrolls | SCROLLS by construction (`fixed inset-0 overflow-y-auto`); design also overflows (D4) |
| Avatar picker | 1280×800 | all 12 visible | FITS |

## HIGH (7)

- **H1 — Lobby phone 4–7p: "Bắt Đầu" button below the fold, unreachable.** Content bottom 888 (4p) / 896 (5p) vs viewport 844; the chat-preview bar is cut at the screen edge and the start button is not visible at all (page is `overflow-hidden`, no scroll). At 8p it fits (832) only because the "Thêm bot" button + waiting slots disappear. 6p/7p inferred overflow (same 4-row grid + bot button as 4p/5p; not directly measured). Evidence: live-shot (`/tmp/v58-ct/lobby-phone-5p.png`, `a-lobby-phone.png`) + probe (startBtnBottom 888/896).
- **H2 — Night laptop 8p, awake: peek card below the fold, peek action unreachable.** Awake card (`card-cream … mt-auto`) bottom is 939 vs viewport 800; the "Nhìn trộm xúc xắc của 1 người:" buttons are cut off and the page cannot scroll (`overflow-hidden`). The core night action (peek) cannot be used on laptop at 8p. Evidence: live-shot (`/tmp/v58-ct/b-night-awake-laptop.png`) + probe (card bottom 939).
- **H3 — Results phone: role rows truncate player names to 2–3 characters.** Live 2-col compact grid shows "GU…", "HO…", "Bo…" and clipped vote counts ("…1 phiếu"); role pills also squeeze. Design rows are full-width with full names ("Mít", "Hải (bạn)", "Lan"…). Evidence: live-shot (`/tmp/v58-ct/a-results-phone.png`).
- **H4 — Landing phone + laptop: crescent moon overlaps the title.** Moon svg rect `[26,86,70,130]` vs `h1` `[20,98,370,211]`, overlap 1408 px² — the moon covers the "C" of "Chuột". Design moon sits clear of the text (top-left corner). Evidence: live-shot (`/tmp/v58-ct/landing-phone.png`, `landing-laptop.png`) + probe.
- **H5 — Results, village win: title duplicates the subtitle.** Live title is `Chuột Làng thắng! Đã bắt được Chuột Phô Mai!` (`sleepyWin`) and the line directly below repeats `Đã bắt được Chuột Phô Mai` (`winSubVillage`). Design splits them: title `Chuột Làng thắng!` + subtitle `Đã bắt được Chuột Phô Mai`. Evidence: live-shot (`/tmp/v58-ct/b-results-laptop.png`) + code (`i18n.ts` `sleepyWin`/`winSubVillage`).
- **H6 — Day phone: quick-phrase chips are invisible and the text is wrong.** Live `ChatPanel` renders an 8-emoji reaction row first (not in any design screen); the 4 QC phrase chips live after it in the same `overflow-x-auto` row, scrolled off-screen to the right. Design shows 3 text chips (`Mình thấy lạ lắm`, `Ai thức giờ 5?`, `Mình vô tội!`). Live phrases are entirely different (`Tui thấy có gì đó đáng ngờ!`, `Giờ đó tui đang ngủ`, `Tin tui đi!`, `Còn ai thức giờ đó nữa không?` — `i18n.ts` `qc1–qc4`). Evidence: live-shot (`/tmp/v58-ct/a-day-phone.png`) + code (`platform/ui.tsx` `QC_KEYS`, `GameApp.tsx` day section has no chips of its own).
- **H7 — Lobby phone: room-code tiles wrap to two rows.** 5 tiles of 38px + "Chép link" button do not fit the card width; the 5th tile drops to row 2 (tile tops `[162,162,162,162,216]`), so the code reads as two lines. Design shows all 5 tiles in one row. Evidence: live-shot (`/tmp/v58-ct/lobby-phone-5p.png`) + probe.

## MEDIUM (50)

### Landing
- **M1 — Create button label:** design `Tạo phòng mới` vs live `Tạo Phòng` (phone + laptop). Evidence: live-shot + code (`i18n.ts` `create`).
- **M2 — Laptop hero text centered vs design left-aligned**, with a large empty navy gap between subtitle (~y200) and animals (~y700). Evidence: live-shot (`landing-laptop.png`).
- **M3 — Laptop "Cách chơi" pill top-right in design → live has only a "?" icon**; the how-to link instead sits at the bottom of the form (covered by diagnosis for its label, but the *placement* differs). Evidence: live-shot (`landing-laptop.png`).
- **M4 — Phone VI/EN segmented control hidden at 390px** (single `EN` toggle shown) vs design showing segmented `VI | EN` at 390px. Code: `hidden min-[420px]:flex` + `min-[420px]:hidden` toggle. Evidence: live-shot (`landing-phone.png`) + code.
- **M5 — Hero art is flat vector, not 3D.** Landing animals are flat SVGs (`ct-hero-*.svg`, radial-gradient faces) and the cheese is a flat vector wedge (`CheeseWedge`, `avatars.tsx`); design animals/cheese are 3D-rendered. (The 3D art exists in-app as `avatar-*.webp` but is not used on the hero.) Evidence: live-shot + code.
- **M6 — Hero animals are full circles floating above the table bar** vs design half-circles peeking from behind the bar (bottoms hidden). Evidence: live-shot.

### Lobby
- **M7 — TopBar on every in-game screen (systematic).** Live renders `TopBar` (cheese logo + title + headphones/mic + speaker + `?` + VI/EN, ~52px) above lobby, reveal, night, recruit, day, voting and results. No design screen has a TopBar. Evidence: live-shots (all) + code (`GameApp.tsx` main return).
- **M8 — Lobby laptop: no navy full-width header bar.** Design laptop lobby has a navy bar (`Chuột Phô Mai / Phòng chờ · Ván 1` + speaker + VI/EN); live has a cream TopBar plus a separate header row (`← Phòng Chờ`). Evidence: live-shot (`lobby-laptop.png`).
- **M9 — Start button label:** design `Bắt đầu ván chơi` vs live `Bắt Đầu`. Evidence: live-shot + code (`i18n.ts` `start`).
- **M10 — Kick hint wording:** design `Chủ phòng: chạm vào một người chơi để mời họ ra khỏi phòng.` vs live `Chạm vào người chơi để đuổi.` Evidence: code (`i18n.ts` `kickHint`) + live-shot.
- **M11 — Copy-link label on laptop:** design `Chép link mời` vs live `Chép link` (both sizes). Evidence: code (`i18n.ts` `copyLink`) + live-shot.
- **M12 — BOT tag clipped on narrow player tiles.** `Bot Bình` renders as `Bot Bình [B…]` — the tag is cut to one letter; probe: at 8p one BOT tag overflows its tile by 6px. Evidence: live-shot (`lobby-phone-5p.png`) + probe.

### Night
- **M13 — Secret pill wraps to 3 lines on phone** (role / dice / status) vs design single-line pill `BÍ MẬT Chuột Làng Xúc xắc 3 · thức ở giờ 3`. On laptop it fits one line. Evidence: live-shot (`ct-p8-night-phone.png` v57-shot) + code (secret pill).
- **M14 — Live-only line `Hết giờ: sang giờ tiếp theo`** under the night title (design has none). Evidence: live-shot + code (`hourTimeout`).
- **M15 — Awake card title/labels:** design `Bạn thức dậy một mình` / `Chọn một người để nhìn trộm số xúc xắc của họ.` vs live `Bạn đang THỨC!` / `Nhìn trộm xúc xắc của 1 người:`. Evidence: code (`i18n.ts` `youAwake`/`inspectTitle`) + v57-shot (`ct-fit-fit-phone-night-awake.png`).
- **M16 — Laptop: peek card sits in the left column under the player grid**; design puts it at the top of the right column above chat (right column is chat-only in live). Evidence: live-shot (`b-night-laptop.png` v57-shot; same layout in fresh run).
- **M17 — Laptop: table banner + player grid are `max-w-md` centered** and do not span the left column; design spans the full left-column width. Evidence: live-shot (`b-night-laptop.png`).
- **M18 — Cheese-gone state shows a bare plate outline** (`IcoPlate`, two thin circles) in a large empty brown banner; design depicts no cheese-gone state, and the plate reads unfinished. Evidence: live-shot (`b-night-awake-laptop.png`).

### Day
- **M19 — Chat input placeholder:** design `Nói gì đó…` vs live `Nhập tin nhắn…`. Evidence: code (`i18n.ts` `chatPh`) + live-shot.
- **M20 — Host-only amber button `Kết thúc thảo luận — bỏ phiếu ngay`** (`toVote`) is not in the design (design has only the dark ready button). Evidence: live-shot (`a-day-phone.png`, `b-day-laptop.png`) + code.
- **M21 — Ready-count note is shorter:** live `0/8 người muốn bỏ phiếu ngay` vs design `2/6 người muốn bỏ phiếu ngay. Khi tất cả đồng ý, thảo luận kết thúc sớm.` (second sentence missing). Evidence: code (`readyVoteOf`) + live-shot.
- **M22 — Peek wording in the secret pill:** design `Bạn đã nhìn trộm: Bơ có số 4` vs live `Bạn đã nhìn trộm: Bot Linh · Xúc xắc 3`. Evidence: code (`peekedShort`) + live-shot (`b-day-laptop.png`).

### Voting
- **M23 — Title:** design `Bỏ phiếu` vs live `Bỏ phiếu chọn Chuột Phô Mai!` (wraps to 2 lines on phone). Evidence: live-shot (`a-voting-phone.png`) + code (`i18n.ts` `voting`).
- **M24 — Grid columns:** live 3-col phone / 4-col laptop vs design 2-col phone / 3-col laptop. (Live 3-col is the intentional H1 fit fix in code comments — layout still differs from design.) Evidence: live-shot + code.
- **M25 — Vote-rule footer shortened:** live `Nhiều phiếu nhất bị tố. Hòa có Chuột Phô Mai → trộm bị bắt.` vs design `Người nhiều phiếu nhất bị tố cáo. Nếu hòa mà có Chuột Phô Mai trong nhóm đầu, kẻ trộm bị bắt.` Evidence: code (`voteRule`) + live-shot.
- **M26 — Instruction renders `CHUỘT PHÔ MAI` in ALL CAPS red** vs design normal case `Chuột Phô Mai`. Evidence: live-shot (`a-voting-phone.png`).
- **M27 — Laptop instruction says `Chạm vào người…`**; design laptop says `Chọn người bạn nghĩ là…` (design phone says `Chạm vào…` — the two design files disagree; live uses one string). Evidence: code (`voteInstrA`).

### Role reveal
- **M28 — Timer pill + auto-note not in design:** live shows `29s` + `Hết giờ sẽ tự vào đêm — xem xong vai thì bấm Sẵn sàng nhé.` above the card. Evidence: live-shot (`a-reveal-phone.png`) + code (`revealAuto`).
- **M29 — Role card is 200px wide** (`RoleCard` `w-[200px]`) vs design ~290px on phone. Evidence: live-shot + code (`GameCard.tsx`).
- **M30 — Laptop dice panel text wraps:** `SỐ XÚC XẮC CỦA / BẠN` and `Bạn thức dậy vào / giờ thứ 3.` wrap to two lines each; design shows single lines. Card/dice sit top-aligned with a large empty middle (button pinned to bottom). Evidence: v57-shot (`ct-fit-fit-lap8-reveal.png`).
- **M31 — Thief card is flat `#C23B32` + gloss** (`ROLE_GRADIENTS` has no `thief` entry) vs design red gradient. Evidence: code (`GameCard.tsx` `ROLE_GRADIENTS`/`RoleCard`).

### Results
- **M32 — Results header is inset inside the cream card** (rounded wrapper) vs design full-bleed navy header across the top of the screen. Evidence: live-shot (`b-results-laptop.png`).
- **M33 — Action button labels:** design `Sao chép kết quả` / `Chơi lại` vs live `Chia sẻ kết quả` / `Về Phòng Chờ`. Note: `d.playAgain` (`Chơi Lại`) exists in `i18n.ts` but is unused — the button calls `playAgain()` yet is labelled `backLobby`. Evidence: live-shot + code.
- **M34 — Personal record format:** live `Thắng 0 · Thua 1` + role chip `CHUỘT LÀNG 0/1` vs design `1 thắng · 0 thua` + `Chuột Làng: 1/1 ván`. Evidence: code (`recordLine`) + live-shot.
- **M35 — Session standings are chips** (`Bot Bình ×1`…) vs design list with counts (`Lan 2`, `Hải 1`, `Bơ 1`). Evidence: live-shot (`b-results-laptop.png`).
- **M36 — Recap format differs:** live groups by hour (`thức dậy: X` + event lines, `nhìn trộm xúc xắc của Y → N`) vs design numbered plain sentences (`Hải thức dậy một mình và nhìn trộm xúc xắc của Bơ: số 4.`). Evidence: live-shot + code (`recap*`).
- **M37 — Results phone shows a `Diễn biến đêm qua` recap panel; design phone has none.** (Also conflicts with the 2026-11-29 order to remove the Diễn biến panel from all board games — see D7.) Evidence: live-shot (`a-results-phone.png`).

### Recruit (thief view: code-verified only — no screenshot; host was fall mouse in the fresh 8p run and villager in the v57 hunt)
- **M38 — Recruit subtitle:** live `Giờ 6 trên 6 · Che màn hình lại — đừng để ai nhìn thấy.` (reuses `revealSub`) vs design `Hết giờ thứ 6 · chỉ mình bạn thấy màn này`. Evidence: code (`GameApp.tsx` recruit header).
- **M39 — Recruit card text:** live `Chọn 1 người về phe bạn (đã chọn 0/1)` vs design `Chọn 1 đồng minh / Đã chọn 0/1 · đồng minh thắng cùng bạn.` Evidence: code (`recruitHint`).
- **M40 — Non-thief recruit view (laptop): title is `Ban Đêm`, not `Chiêu mộ đồng minh`, and the left column is almost entirely empty navy** (one line of waiting text). Design only depicts the thief view. Evidence: live-shot (`b-recruit-laptop.png`).
- **M41 — Recruit secret pill:** live shows role + `Xúc xắc 5 · thức ở giờ 5`; design pill says `Xúc xắc 5 · đã trộm phô mai`. Evidence: code (generic secret pill).

### Join via link
- **M42 — No host name, no avatar stack.** Design: `Hải đang đợi bạn trong phòng. Nhập tên là vào luôn.` + 4 avatars + `+2`. Live: generic `Bạn được mời vào phòng này. Nhập tên là vào luôn.`, no avatars. Evidence: live-shot (`join-phone.png`).
- **M43 — Name counter `N/20`** (input `maxLength={20}`) vs design `3/12`. Evidence: code + live-shot.
- **M44 — Missing-name placeholder:** design `Ví dụ: Hải` vs live `Tên của bạn`. Evidence: code (`d.name`) + live-shot (`join-phone.png`).

### Join laptop (code-based; laptop join not screenshotted)
- **M45 — Laptop hero is top-aligned** (title at top, code pill pinned to bottom via `mt-auto`) vs design vertically centered hero (title + avatars + code pill centered). Evidence: code (landing `joinMode` hero) + live-shot (`join-phone.png` for content).

### Avatar picker (Hub-level; design files place it in the CT set)
- **M46 — Phone: `← Quay lại` button wraps to two lines** (`Quay / lại`) and the title `Chọn avatar của bạn` wraps to two lines; design shows both on one line. Evidence: live-shot (`avatar-phone.png`).
- **M47 — Phone: `Mèo xám` wraps to two lines inside its tile** (design: one line). Evidence: live-shot (`avatar-phone.png`).
- **M48 — Laptop grid is 6-col × 2 rows** vs design 5-col × 3 rows. Evidence: live-shot (`avatar-laptop.png`).
- **M49 — No entry point from inside the CT game.** The picker opens only from the Hub avatar button (`Hub.tsx:242`); CT landing/lobby have no avatar button. Evidence: code (no reference in CT `GameApp.tsx`).

### Chat (all in-game screens)
- **M50 — Emoji reaction row (8 emoji) is not in any design screen**, and on laptop the 8th emoji is clipped at the panel's right edge (`overflow-x-auto`). Evidence: live-shot (`lobby-laptop.png`, `b-night-laptop.png`) + code (`platform/ui.tsx` `ChatPanel`).

## LOW (9)

- **L1 — Landing: extra hint line `Nhập tên của bạn trước đã nhé`** under the disabled create button; design has no such line. Evidence: live-shot (`landing-phone.png`).
- **L2 — Lobby: red ✕ kick buttons on player tiles** (design: kick via tap, no visible affordance). Evidence: live-shot (`lobby-laptop.png`).
- **L3 — Lobby: `Thêm bot` button + hint `Chưa đủ người? Thêm bot vào chơi cùng.`** — live-only feature, not in design. Evidence: live-shot.
- **L4 — Night: fellow-waker tiles are blue** (design night depicts only amber me + navy sleepers; the blue state is engine-correct but undepicted). Evidence: v57-shot (`ct-fit-fit-phone-night-awake.png`).
- **L5 — Night phone awake: long player names truncate** (`FIT-PHONE (…`); design shows short `Hải (bạn)`. Content-dependent. Evidence: v57-shot.
- **L6 — Results rows show a dice FACE (visual die)** vs design dice NUMBER in a square tile. Evidence: live-shot (`a-results-phone.png`).
- **L7 — Results: winners get 🏆 + tint, losers go grey** (`resultCls`); design rows have no winner/loser tinting. Evidence: code + live-shot.
- **L8 — Voting self-tile `Bạn — không tự bầu được` wraps to 2–3 lines** on phone. Evidence: live-shot (`a-voting-phone.png`).
- **L9 — `MÀU NỀN` dot order differs slightly** (live: peach, lavender, cyan, mint, blue, cream; design: peach, pink, lavender, mint, light-blue, cream). Evidence: live-shot (`avatar-phone.png`) + code (`AVATAR_BGS`).

## Design errors / DO-NOT-COPY (8) — never copy these into the build

- **D1 — Results: impossible session-win counts.** Design `KẾT QUẢ VÁN 1` shows `Lan 2` in `Số ván thắng cả buổi` (phone + laptop). After round 1 no player can have 2 session wins (engine: wins accumulate 1 per round). **Do not copy the number.**
- **D2 — Results 6p: no Fall Mouse.** Design 6-player results list Mít (thief) + 5 × Chuột Làng — no Chuột Chết. Engine ALWAYS deals one Fall Mouse at 6–8 players (`logic.ts` `assignRolesAndDice`: `players.length >= 6` → `fallIdx`). A 6p results screen must include one Chuột Chết. **Do not copy the role list as-is.**
- **D3 — Results phone design itself overflows 844px.** In the 390×844 render the bottom cards (`Số ván thắng cả buổi` / `Thành tích của bạn / 1 thắng · 0…`) are cut at the viewport edge. The design does not fit one screen; live's 2-col compact rows are the fit fix (which causes H3 — the fix needs a better fix, not a return to 1-col).
- **D4 — Avatar phone design itself overflows.** The 3rd grid row is cut at the viewport bottom in the 390×844 render (12 animals do not fit one screen).
- **D5 — Day phone design: 3rd quick chip `Mình vô…` is cut off** at the right edge of the 390px render. The design's own chip row overflows.
- **D6 — Design laptop landing shows 5 animals** (mouse, mouse, cheese, masked thief mouse, purple mouse) vs phone 4 animals. The two design files disagree; live uses the same 4 on both. Pick one set; do not copy both.
- **D7 — Design laptop results keeps `Diễn biến đêm qua`.** Hải Anh ordered (2026-11-29) the Diễn biến panel removed from all board games. The design file still includes it — needs a decision; do not copy blindly.
- **D8 — Design vote instruction differs by size:** phone `Chạm vào người bạn nghĩ là…` vs laptop `Chọn người bạn nghĩ là…`. Live uses one string; the design files disagree with each other.

## Evidence notes (what the v57 shots can and cannot prove)

- `loop/hunt-v57/ct-a-results-phone.png` and `ct-b-results-laptop.png` (taken 07:18) show a chat-preview row on the results screen. **Stale:** the current bundle (built 07:29) has no chat preview on results — verified absent in fresh runs (`hasChatPreview: false` on both phone 4p and laptop 8p; `GameApp.tsx` results section has no `chatPreview` usage). Do not file it as a live mismatch.
- `loop/hunt-v57/ct-fit-fit-phone-voting.png` (2-col vote grid) and `ct-fit-fit-phone-results.png` (1-col role rows) show pre-H1/H2 layouts and are stale vs the current build; the `ct-a-*`/`ct-b-*` series and the fresh `/tmp/v58-ct/` shots are the current-build references.
- The thief recruit view (cream card + `+ Mời` buttons) was compared from code only (M38/M39/M41): in the fresh 8p run the host was Chuột Chết, in the v57 hunt the host was a villager — neither run captured the thief's recruit screen.

## Could not check

- Night phone awake at 8p (3-row grid + awake card): 4p fits (~835/844, tight); 8p not captured — the extra grid row may push the card below the fold as it does on laptop (H2). Worth a targeted probe.
- Voting phone 8p (3-col × 3 rows) and results phone 8p (2-col × 4 rows + standings + recap + buttons): not captured; 4p versions fit.
- Day phone 8p: not captured; structure is identical to 4p (single flex-row player strip), fit likely holds.
- Lobby phone 6p/7p: not directly measured; inferred overflow from 4p/5p (same 4-row grid + bot button; only 8p fits).
- EN language: all checks were in VI (design files are VI-only); EN strings were not compared.
- Help modal content, voice buttons, sound toggle: not checked.
- The fresh-run `a-night-phone.png` is mislabelled (captured after night ended, shows day) — night-phone-awake evidence comes from the v57 shot instead.
