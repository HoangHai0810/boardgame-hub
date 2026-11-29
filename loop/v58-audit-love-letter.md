# v58 audit — Love Letter (read-only)

- Live build audited: **v57, commit 9068c283**, dist served at `http://127.0.0.1:4173`
- Design source: `loop/design-v58/love-letter/` — 12 PNGs (phone 390×844; `*laptop*` 1280×800)
- Method: live screenshots taken with a fresh Playwright script (`/tmp/v58-ll-shots.mjs`, local aedes broker on 9042, host + 2 bots, quick mode, full session played to results). Fit measured with the **inner container's `getBoundingClientRect().bottom`** (never `documentElement.scrollHeight`). Live shots copied to `loop/v58-ll-*.png` for durable evidence. Table/picker/round-end/results also cross-checked against v57 shots in `loop/` (`love-letter-*.png`, `v50-audit-ll-picker-laptop.png`) and against `client/src/games/love-letter/GameApp.tsx`, `i18n.ts`, `games/love-letter/logic.ts`.
- Engine (source of truth): **Z-Man 2019 edition — 21 cards, 10 roles (Spy 0, Guard 1, Priest 2, Baron 3, Handmaid 4, Prince 5, Chancellor 6, King 7, Countess 8, Princess 9), 2–6 players, tokens to win 2p=6 / 3p=5 / 4p=4 / 5–6p=3, quick mode 3** (`logic.ts:26-35,118-122`). Guard ×6, Spy ×2, Chancellor ×2, all others ×2 except King/Countess/Princess ×1.

## Design palette & art (read from the 12 PNGs)

- Background deep plum `#2A0A1E` → `#3D1230`/`#4A1535` panels; amber CTA `#F5B02E`; pink accent `#DB2777`/`#D6336C`; cream text `#FFF3CF`/`#FFFBEF`; teal `#0D9488`/`#2EC4A6` (Handmaid / protected); card bands Guard blue `#2563EB`, Priest purple `#7C3AED`, Baron orange-brown `#E07B39`, Handmaid teal `#0D9488`, Prince orange `#EA580C`, King red `#B91C1C`, Countess pink `#C0397A`, Princess magenta `#D63A6B`.
- Card art per role (animal): Guard dog, Priest owl, Baron cat, Handmaid rabbit, Prince fox, King bear, Princess mouse. Card layout: white border, number circle + diagonal name on the coloured top band, animal art centre, white ability box at the bottom.
- Live `CARD_COLORS` match the design bands exactly for all 8 shared roles, and live `LL_ART` SVGs match the design animals (Guard dog, Priest owl, Baron cat, Prince fox, King bear, Princess mouse; Spy = man in hat, Chancellor = panda — 2019-only roles with no design counterpart). **Palette/art: match.**

## Fit table (inner-container bottom vs viewport — all fit, no scroll)

| Screen | Phone 390×844 | Laptop 1280×800 |
|---|---|---|
| Landing | 737/844 ✓ (`v58-ll-01`) | 436/800 ✓ (`v58-ll-05`) — fits but ~364px dead space below (see M4) |
| Lobby (3 players) | 789/844 ✓ (`v58-ll-03`) | 709/800 ✓ (`v58-ll-04`) |
| Table (my turn) | 704/844 ✓ (`v58-ll-06b`) | not screenshotted live; code: same grid + 340px chat aside |
| Picker (Guard) | modal bottom 678/844 ✓ (`v58-ll-07`) | not screenshotted live; same centred modal component |
| Round-end hold | 697/844 ✓ (`v58-ll-08`) | — |
| Round-end screen | fits per v57 shot `love-letter-roundend.png` | — |
| Results (3 players, quick) | 770/844 ✓ (`v58-ll-09`) | not screenshotted live; code: same 2-col grid as round-end |

## HIGH severity

- **H1 — Help modal ("Xem 10 lá bài và cách chơi"): title + all tutorial steps INVISIBLE (white on cream).** Design: cards screen lists 8 roles with names/effects on dark plum. Live: `HelpModal` uses `card-cream` (`#FFFBef` bg, no text colour — `index.css:29`) inside a root with `text-[#FFFBEF]`; computed h2 colour `rgb(255,251,239)` == modal bg `rgb(255,251,239)`; only the 💌 emoji and the grey sub-line "21 lá · số càng cao càng mạnh" are readable. Same defect class as Mèo Nổ's help modal in the v58 diagnosis. Evidence: live-shot `v58-ll-02-help-modal-phone.png` + code `GameApp.tsx:133`, `index.css:29`.
- **H2 — Target/guess picker: title + section headers INVISIBLE (white on cream).** Design: dark-plum picker, amber caps headers "1 · CHỌN NGƯỜI" / "2 · ĐOÁN LÁ BÀI (KHÔNG ĐƯỢC ĐOÁN LÍNH GÁC)", pink CTA "Đoán: Hầu gái cho Mít". Live: title "Đánh Guard" and headers "1 · Chọn người chơi:" / "2 · Đoán họ đang giữ lá:" have no explicit colour and inherit `#FFFBEF` on the cream modal — the user cannot see which card they are playing or which step they are on (only the effect line, target tiles and guess buttons are readable). Evidence: live-shot `v58-ll-07-picker-phone.png` + code `GameApp.tsx:990`.
- **H3 — Table palette wrong: live table is hot pink/magenta, design is deep plum.** Design table (phone + laptop): same dark plum `#2A0A1E` as landing/lobby. Live: playing phase switches the root background to `radial-gradient(#BE185D → #500724)` — the whole table screen reads bright pink/magenta, unlike every other screen and unlike the design. Evidence: live-shot `v58-ll-06b-table-myturn.png` vs design `Love-Letter-Bàn-chơi.png` + code `GameApp.tsx` (playing-phase background).
- **H4 — Chancellor + Priest-peek modal titles also invisible (same root cause as H1/H2).** Design: no counterpart screens. Live: Chancellor modal title "🎩 Chancellor — chọn 1 lá để giữ" (`GameApp.tsx:1051`) and peek modal title "👀 Bạn đã nhìn thấy bài!" (`GameApp.tsx:1072`) both sit on `card-cream` with no explicit text colour, inheriting `#FFFBEF`. (Elimination overlay is NOT affected — its title has explicit `text-[#C23B32]`.) Evidence: code `GameApp.tsx:1051,1072`; not screenshotted live (no Chancellor/peek occurred in the captured session's screenshots, but the markup path is identical to H1/H2).

## MEDIUM severity

- **M1 — Table: no "Giữ X / Đánh Y" confirm step; tapping a hand card plays it immediately.** Design table: two buttons under the hand — "Giữ Nam tước" (outline) + "Đánh Hoàng tử" (amber), selected card ringed amber. Live: both hand cards are ringed amber and a tap plays at once (`doPlay` on click, `GameApp.tsx` hand-card button); there is no keep/play choice and no confirmation, so a mis-tap plays the wrong card. Evidence: live-shot `v58-ll-06b-table-myturn.png` vs design `Love-Letter-Bàn-chơi.png` + code.
- **M2 — Picker is a centred cream modal, not the design's full dark-plum screen/panel.** Design phone: full-screen dark picker with full-width guess rows; design laptop: right-column panel with full-width rows and big pink CTA. Live (both sizes): one centred `max-w-sm` cream modal, guess list as a 2-column grid of small coloured buttons. Layout + palette mismatch on both sizes. Evidence: live-shot `v58-ll-07-picker-phone.png` vs design `Love-Letter-Chọn-mục-tiêu.png` / `Laptop-Love-Letter-Chọn-mục-tiêu.png` + code `GameApp.tsx:990`.
- **M3 — No round number on the table.** Design laptop table header: "Lượt của bạn / Phòng K7QX2 · Ván 4" + "Chồng bài: 7" pill. Live table shows turn + timer only; the round number appears only on the round-end screen ("Vòng N"). Evidence: code (no round display in the playing branch) + live-shot `v58-ll-06b-table-myturn.png`.
- **M4 — Laptop landing: content ends at 436/800, ~45% dead plum void below.** Design laptop landing fills the viewport (large card fan anchored bottom-left, form right). Live: small 5-card fan centred in the left column, grid top-aligned, nothing below ~436px. Fits (no scroll) but wastes nearly half the viewport. Evidence: live-shot `v58-ll-05-landing-laptop.png` vs design `Love-Letter-Laptop-trang-chủ.png`.
- **M5 — Laptop lobby hero fan is small vs design's large fan.** Design laptop lobby: large 4-card fan filling the left panel. Live: same 4-card fan (Guard/Priest/Princess/King) but small, centred in a tall panel with empty space around it. Evidence: live-shot `v58-ll-04-lobby-laptop.png` vs design `Love-Letter-Phòng-chờ-laptop.png`.

## LOW severity

- **L1 — Landing CTA label: design "Tạo phòng mới", live "Tạo Phòng".** Evidence: live-shot `v58-ll-01-landing-phone.png` vs design `Love-Letter-Trang-chủ.png`.
- **L2 — Lobby start label: design "Bắt đầu ván", live "Chia bài, bắt đầu!".** Evidence: live-shot `v58-ll-03-lobby-phone.png` vs design `Love-Letter-Phòng-chờ.png`.
- **L3 — Card names in English in live vs Vietnamese in design.** Design cards/rows use VI names (Lính gác, Giáo sĩ, Nam tước, Hầu gái, Hoàng tử, Quốc vương, Nữ bá tước, Công chúa); live uses EN names (Guard, Priest, …) in both languages — a documented decision in code ("Card names stay in English — they are the original game's names", `GameApp.tsx` + `i18n.ts`), but a visible label difference vs the design. Evidence: code + live-shots `v58-ll-01/06b/07`.
- **L4 — "CHANCELLOR" name clipped to "ANCELLO" on the landing fan.** The 10-letter name truncates at the 76px card edge (plus overlap by the King card). Evidence: live-shot `v58-ll-01-landing-phone.png`.
- **L5 — Lobby player-count line wraps with an orphan "2".** Live phone lobby: "Người chơi 3/6 · cần ít nhất / 2" — the "2" drops to a second line. Evidence: live-shot `v58-ll-03-lobby-phone.png`.
- **L6 — Deck count placement: design shows a deck pill top-right on the phone table ("7"); live shows "Chồng bài rút · N" under the card-back inside the table panel.** Same information, different placement. Evidence: live-shot `v58-ll-06b-table-myturn.png` vs design `Love-Letter-Bàn-chơi.png`.
- **L7 — Results winner card is md (76×112) with amber ring; design hero card is large with glow + floating hearts.** Live has floating-hearts animation but a much smaller winner card. Evidence: live-shot `v58-ll-09-results-phone.png` vs design `Love-Letter-Kết-quả.png`.
- **L8 — Results has an extra "Thành tích của bạn: 0 thắng · 1 thua · 0 ❤" record box with no design counterpart.** Harmless extra, no design match. Evidence: live-shot `v58-ll-09-results-phone.png`.
- **L9 — Help/cards reference scrolls internally (modal `max-h-[85vh] overflow-auto`).** The 10-card reference + tutorial cannot fit one viewport; it scrolls inside the modal. Low: reference modals scroll by pattern, and the design cards screen itself also scrolls on phone (list cut off at Hoàng tử). Evidence: code `GameApp.tsx:133` + design `Love-Letter-Các-lá-bài.png`.
- **L10 — Design's own laptop results screen omits the hearts/tokens grid that its phone results screen has** (phone: "TIM THƯ · THẮNG 4 LÀ CHIẾN THẮNG" grid per player; laptop: only final-hands list + buttons). Live shows the hearts grid on both sizes. Design-internal inconsistency, not a live defect. Evidence: design `Love-Letter-Kết-quả.png` vs `Love-Letter-Kết-quả-laptop.png`.

## DO-NOT-COPY (design content that contradicts the 2019 engine — never downgrade the engine to match)

- **D1 — "16 lá bài" / "2–4 NGƯỜI" (phone landing, phone lobby subtitle, cards screen).** 2012 edition. Engine is 21 cards, 2–6 players. The design set is internally inconsistent: laptop landing correctly says "2–6 NGƯỜI / 21 lá bài", phone landing says "2–4 NGƯỜI / 16 lá bài". Live is correct ("TRÒ CHƠI BÀI · 2–6 NGƯỜI", "Chỉ với 21 lá bài."). Evidence: design `Love-Letter-Trang-chủ.png`, `Love-Letter-Phòng-chờ.png`, `Love-Letter-Các-lá-bài.png` vs `logic.ts:26-35`.
- **D2 — Card counts Guard ×5 and "8 lá bài" framing (cards screen).** Design: "8 lá bài / 16 lá", Lính gác ×5, Giáo sĩ ×2, Nam tước ×2, Hầu gái ×2, Hoàng tử ×2. 2019: 10 roles, 21 cards, Guard ×6, plus Spy ×2 and Chancellor ×2. Live "Xem 10 lá bài và cách chơi / 10 lá bài / 21 lá" is correct. Evidence: design `Love-Letter-Các-lá-bài.png` vs `logic.ts:CARD_COUNT`.
- **D3 — Card values 1–8 (Princess 8, King 6, Prince 5, Handmaid 4, Baron 3, Priest 2, Guard 1).** 2012 numbering. 2019: Spy 0, Guard 1, Priest 2, Baron 3, Handmaid 4, Prince 5, Chancellor 6, King 7, Countess 8, Princess 9. Live values are correct. Evidence: all 12 design PNGs vs `logic.ts:CARD_VALUE`.
- **D4 — Lobby "Sẵn sàng" (teal) / "Đang chờ" ready pills per player.** The engine has no ready mechanic (players join, host starts); live correctly has no ready pills. Do not add them. Evidence: design `Love-Letter-Phòng-chờ.png` vs `GameApp.tsx` lobby (no ready state anywhere).
- **D5 — Laptop table "Diễn biến" log sidebar.** Removed in v57 by Hải Anh's order (no feed/log panel in any game); live correctly shows only the one-line last-play banner + chat aside. Do not restore it. Evidence: design `Love-Letter-Bàn-chơi-laptop.png` vs `GameApp.tsx:523` (removal comment).
- **D6 — Laptop lobby "Bắt đầu ván" giant amber block filling half the right column.** Appears to be a design-render artifact (button stretched to column height); live's normal-size button is correct. Do not copy the size. Evidence: design `Love-Letter-Phòng-chờ-laptop.png` vs live-shot `v58-ll-04-lobby-laptop.png`.
- **D7 — Picker guess list has no Spy (2012 has no Spy).** Live correctly lists Spy (0) as guessable per 2019 `GUESSABLE`. Do not remove it. Evidence: design `Love-Letter-Chọn-mục-tiêu.png` vs `logic.ts:35`.
- **D8 — Design phone results shows no buttons (cut off below the hearts grid).** The design screen itself scrolls; live results fits with "Chơi ván tiếp / Về Phòng Chờ" visible. Do not copy the missing-buttons layout. Evidence: design `Love-Letter-Kết-quả.png` vs live-shot `v58-ll-09-results-phone.png`.

## Matches (design vs live — no action)

- Landing structure (kicker, title, subtitle, card fan, name input, create/join, "HOẶC VÀO PHÒNG" divider, help link) and palette (plum bg, amber CTA, pink join button) match on both sizes; live adds sound button + "← Sảnh game" text, which the phone design lacks — live is better, not a mismatch.
- Lobby structure (room-code box + "Chép link", player rows with avatars, host pill, bot add, rules box "Thắng N tim / 21 lá / 1 lá úp bỏ ra", amber start button) matches; live's rules numbers come from the engine and are correct (3 players → "Thắng 5 tim").
- Table structure (opponent tiles with discard chips + hearts, dashed centre panel with card-back + drawn-card effect text, last-play banner, hand with effect text on cards, "Bài bạn đã đánh" chips) matches the design closely.
- Picker content matches: target tiles with discard counts, guess rows with "còn N" remaining counts, pink confirm CTA "Đoán: {card} cho {player}".
- Results structure matches: winner headline + winner's final card + "BÀI CUỐI CÙNG" rows (winner ringed amber) + hearts/token standings + two buttons.
- Round-end screen has no design counterpart (design set has only "Kết quả"); live round-end reuses the results structure (final hands + standings + buttons) and fits.
- `playHint` ("Rút 1 lá rồi đánh 1 lá.") exists in `i18n.ts` but is NOT rendered — live already complies with the v58 "no instruction text for obvious turn steps" rule (the v50 shot still showed it; v57 removed it).
- No fake UI found: no fake countdown, no fake event banner, no placeholder states.

## Could not check

- **6-player fit** (lobby / table / results at MAX_PLAYERS=6): session played was host + 2 bots (3 players). Opponent tile row scrolls horizontally by design (`overflow-x-auto`), but 6-player results/round-end height was not measured.
- **Laptop table / picker / round-end / results live screenshots**: phone was screenshotted live for all screens; laptop was screenshotted live only for landing + lobby. Laptop table/picker/results were compared against code only (same components as phone, plus the 340px chat aside on table). The v50 laptop picker shot confirms the picker is the same centred modal on laptop.
- **2-player game**: face-up removed cards row (`faceUpRemoved`, 3 cards set aside face-up) not exercised live.
- **Chancellor keep-one picker and Priest peek modal visually**: not screenshotted (neither occurred as the captured turn in this session); H4 rests on code inspection of the identical `card-cream` pattern.
- **EN locale**: all live shots are VI; EN strings were read in `i18n.ts` only (same layout keys, longer/shorter strings could wrap differently).
- **Real-device check**: headless Chromium only; no check on a real phone (touch, 125% zoom) or Safari.
