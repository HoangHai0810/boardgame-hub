# v58 audit — Uno (design-v58 vs live build v57, commit 9068c283)

Read-only audit. No code edited. Live build: `http://127.0.0.1:4173` (dist server, already up).
Design source: `loop/design-v58/uno/*.png` (9 screens, phone 390×844; "laptop" 1280×800).
Diagnosis already read: `~/workspace/goals/cheese-thief-multiplayer-game/hidden_files/v58-diagnosis.md`.

## How the live screens were obtained
- Landing (phone + laptop): fresh headless Chromium screenshots, `/tmp/v58-uno-landing-phone.png`, `/tmp/v58-uno-landing-laptop.png`.
- Lobby / table / color picker / results: public-broker room creation stalls in this sandbox ("Đang tạo phòng…" never resolves — the sandbox blocks the public WSS broker, a known limit, not a game bug). Probed instead with a local aedes broker on 127.0.0.1:9015 (same pattern as `ct-harness/check/verify-uno.mjs`): host + 3 bots, auto-played a full round to results. Shots: `/tmp/v58-uno-lobby-bots-phone.png`, `/tmp/v58-uno-table-phone.png`, `/tmp/v58-uno-table-laptop.png`, `/tmp/v58-uno-color-phone.png`, `/tmp/v58-uno-results-phone.png`, `/tmp/v58-uno-results-laptop.png`.
- Fit measured with the inner container's `getBoundingClientRect().bottom` (never `documentElement.scrollHeight`).
- `verify-uno.mjs` full run was NOT executed; the probe above covered lobby/table/color/results instead.

## Fit measurements (inner-container bottom vs viewport)
| Screen | Phone 390×844 | Laptop 1280×800 |
|---|---|---|
| Landing | 755 — fits (but cream panel ends early, see L4) | 456 — fits (but 344px empty navy below, see L4) |
| Lobby (4 players, incl. 3 bots) | **877 — OVERFLOWS +33px** (see B1) | not screenshot-verified |
| Table (7 cards in hand) | 710 — fits | 694 — fits |
| Color picker | 705 — fits | not checked |
| Results | 715 — fits | 479 — fits |

## Palette check (design HTML hexes vs live code)
Match: navy `#15122B`, cream `#FFF3CF`, amber `#F5B02E`, ink `#2B2016`, card gradients red `#E5483B→#A3201A`, yellow `#F9BE35→#C98A0C`, green `#25B067→#0E7A44`, blue `#2B63D1→#1F4DA6`, flat colors red `#C23B32`, yellow `#F5B02E`, green `#0E7C6B`, blue `#2B63D1` — live `GameApp.tsx` `CARD_FACE` / `FLAT_COLORS` use the same hexes.

## Already covered by the v58 diagnosis (NOT re-listed as new findings)
- Drawn card shown as text banner + "Giữ lại — qua lượt" button instead of a big card lying on the table (tap to play / keep flies back to hand).
- No draw fly animations (incl. +4 one-by-one, own draws and opponents').
- +4 panel and color panels in-flow inside the table, so the table resizes.
- "Bốc bài" draw button exists (must be removed; tap the deck instead).
- Whole table glows on my turn (`anim-turn-glow` on the table div); only the deck should glow.
- Arrows: thin fixed-amber curves, flip by `scaleY`, hard to read; must be prettier, colored by last played card, with a visible reverse animation.
- Skip has only a center text flash, no slam effect on the skipped player's avatar.
- (These are confirmed present in live code: `drawnCardId` banner ~GameApp.tsx:872, `draw-btn` ~:848, `+4`/color panels in-flow ~:794–824, `anim-turn-glow` on table ~:752, `DirArrow` stroke `#F5B02E` ~:92–104, `fx-flash` center overlay ~:762.)

## DO-NOT-COPY flags (design elements the engine / settled decisions contradict — never implement as mismatches)
- D1. Design table timer "12s" contradicts the engine: `TURN_MS = 30000` (`games/uno/logic.ts:44`); live shows 29s/28s. The 12s is a wrong design number.
- D2. Design table "HÔ UNO!" text button contradicts the settled bell decision (UNO is called with the bell, not a text button — live `uno-bell`).
- D3. Design laptop table "Diễn biến" activity-log panel: Hải Anh ordered the Diễn biến panel removed from ALL board games (2026-11-29). Live correctly shows the chat aside instead.
- D4. Design results numbers are internally consistent, NOT wrong: winner +62 = 18+29+15 (Hải+Na+Sóc); Bơ's 1 remaining card is worth 0 (a 0 card). No contradiction.
- D5. Design "2–10 người" matches engine `MIN_PLAYERS = 2`, `MAX_PLAYERS = 10`. Design lobby "5 / 10" format matches live.

## Mismatches (one line each: screen — design vs live — severity — evidence)

### Landing
- L1. Landing laptop — design right panel has heading "Vào bàn nào!" + subtitle "Tạo phòng và gửi mã cho bạn bè hoặc nhập mã để vào."; live form starts directly with "Tên của bạn", no heading/subtitle — medium — live-shot `/tmp/v58-uno-landing-laptop.png`.
- L2. Landing laptop — design hero cards are large (~200px tall), anchored bottom-left and cropped by the viewport edge; live hero cards are small (76×110 `lg`) centered mid-column — medium — live-shot `/tmp/v58-uno-landing-laptop.png`.
- L3. Landing laptop — design has a "Cách chơi" pill button top-right next to VI/EN (+ mute); live has no top-right pill, "Cách chơi" is a small underline link at the bottom of the form — medium — live-shot `/tmp/v58-uno-landing-laptop.png`.
- L4. Landing phone + laptop — design cream panel fills to the bottom edge (phone) / full-height right column (laptop); live cream panel ends early (phone bottom 755/844, laptop 456/800) leaving a large empty navy void below — medium — live-shot + fit measure.
- L5. Landing phone — design top bar has only "‹ Sảnh game" + VI/EN; live adds a mute button — low — live-shot `/tmp/v58-uno-landing-phone.png`.
- L6. Landing phone + laptop — design create button "+ Tạo phòng" (phone) / "Tạo phòng mới" (laptop), join button "Vào phòng"; live "🃏 Tạo Phòng" / "🚪 Vào Phòng" on both sizes (emoji prefix + different wording) — low — live-shot.
- L7. Landing — design label "TÊN CỦA BẠN" uppercase; live label sentence-case "Tên của bạn" — low — live-shot.
- L8. Landing fan + hand + color modal — design +4/wild card is a black card with a 4-color oval; live wild face is 4 quadrant squares (`UnoCardFace` wild branch) — medium — live-shot `/tmp/v58-uno-landing-phone.png`, `/tmp/v58-uno-table-phone.png`.
- L9. Landing laptop — design footer "2–10 người · ~15 phút · Hô UNO khi còn 1 lá"; live shows the phone footer text ("…chơi trên điện thoại hoặc laptop") on laptop too — low — live-shot.

### Lobby
- B1. Lobby phone (4 players) — design fits one viewport; live OVERFLOWS: inner bottom 877/844 (+33px), "Rời phòng" button half-cut at the viewport bottom — high — live-shot `/tmp/v58-uno-lobby-bots-phone.png` + fit measure.
- B2. Lobby phone — design shows only code, players, rules, start button, waiting note; live adds a "Thêm bot" button + hint line and a "Rời phòng" button, whose extra rows push the lobby over the viewport — medium — live-shot `/tmp/v58-uno-lobby-bots-phone.png`.
- B3. Lobby — live player tile truncates the name: "Hải (…" in the tile; design laptop shows full "Hải (bạn)" — low — live-shot `/tmp/v58-uno-lobby-bots-phone.png`.
- B4. Lobby — design depicts only human players; live bot tiles carry a "🤖 BOT" tag + red ✖ remove button (engine feature, design is silent on bots — not a defect, noted for completeness) — low — live-shot.
- MATCH (no mismatch): room-code tiles + amber "Sao chép" button, 5-column player grid with dashed "Đang chờ…" empty slots, "N / 10 · cần ít nhất 2" count, 3 house-rule toggles with identical labels/subs (Cộng dồn +2/+4, Bắt buộc hô UNO, Rút đến khi có lá đánh được), amber "Chia bài, bắt đầu!" button, self tile amber highlight.

### Table
- T1. Table — design legend box under the piles ("+2 — người kế tiếp bốc 2 lá và mất lượt. / Cấm: mất lượt · Đảo: đổi chiều · +4: bốc 4, chọn màu"); live renders no legend at all — i18n `cardLegend` is defined but never used in `GameApp.tsx` — medium — code + live-shot `/tmp/v58-uno-table-phone.png`.
- T2. Table — design turn subtitle "Đánh một lá đỏ hoặc số 7" under "Lượt của bạn"; live shows no playable hint, only "hết lượt sau — hết giờ tự rút 1 lá" — medium — live-shot `/tmp/v58-uno-table-phone.png`.
- T3. Table phone + laptop — live direction arrows overlap the piles: the left arrow crosses the UNO draw-pile card back (arrow restyle itself is covered by diagnosis; the overlap is an additional visible defect) — medium — live-shot `/tmp/v58-uno-table-phone.png`, `/tmp/v58-uno-table-laptop.png`.
- T4. Table — design hand is a straight overlapping row, all cards full color, +4 separated at the right with a gap; live hand is a curved fan and unplayable cards are dimmed (`opacity-40`) — medium — live-shot `/tmp/v58-uno-table-phone.png`.
- T5. Table phone — design "Màu hiện tại: Đỏ · Chiều: thuận" on one line; live wraps to two lines ("Màu hiện tại: Xanh lá · / Chiều: thuận") — low — live-shot `/tmp/v58-uno-table-phone.png`.
- T6. Table — design deck shows the UNO back with a "42" count badge on the card; live shows the count as text below ("Chồng bài rút · 79") — low — live-shot.
- T7. Table — live adds "Bài đã đánh · 1" under the discard pile and "Rút 1 lá" under the draw pile; design shows neither — low — live-shot.
- T8. Table — design opponent avatars are distinct animals (mouse, bear, fox, rabbit); live reuses the same mouse/bear base with tint variations (`PlayerAvatar` / `MouseAvatar` fallback) — low — live-shot `/tmp/v58-uno-table-phone.png`.
- MATCH (no mismatch): turn header "Lượt của bạn!" + timer pill, opponent chips (cream card, avatar above name, count badge top-right, red when 1 card), "Màu hiện tại: X · Chiều: thuận" format with color dot, deck = UNO back, discard = top card face, table fits one viewport (phone 710/844, laptop 694/800).

### Color picker
- C1. Color picker phone — live modal title "Chọn màu:" is unreadable: cream text (`#FFF3CF` inherited from the navy root) on a cream card (`#FFFBef`) — same bug class as the Mèo Nổ help-modal contrast issue in the diagnosis — high — live-shot `/tmp/v58-uno-color-phone.png`.
- C2. Color picker — design is a full-screen navy page ("BẠN VỪA ĐÁNH LÁ ĐA SẮC / Chọn màu tiếp theo", explanatory subtitle, pie wheel, 4 large color buttons with white oval + label, strategic hint line at the bottom); live is a small centered cream modal (card + 4 buttons only), no wheel, no heading/subtitle, no hint — high — live-shot `/tmp/v58-uno-color-phone.png`.
- C3. Color picker — design color buttons carry a white oval icon above the label; live buttons are flat color + label only — low — live-shot.
- C4. Color picker — live adds a "Hủy" cancel link; design has no cancel (player must pick) — low — live-shot.
- MATCH (no mismatch): 4 color buttons use the design flat hexes (red `#C23B32`, yellow `#F5B02E`, green `#0E7C6B`, blue `#2B63D1`); the +4 explanation line is present ("+4: người kế tiếp bốc 4 lá và mất lượt, bạn chọn màu."); modal fits (705/844).

### Results
- R1. Results phone + laptop — design loser rows show "Còn N lá · X điểm" per player (e.g. "Còn 3 lá · 18 điểm"); live rows show only the name (winner only: "Hết bài" + "+N"). The engine cannot render the points part: `Pub` exposes only `handCount`/`wins`/`points` (session total), no per-player remaining-hand points — `GameApp.tsx` comment confirms this; the card-count part IS renderable from `handCount` but is not shown either — high — live-shot `/tmp/v58-uno-results-phone.png`, `/tmp/v58-uno-results-laptop.png` + code (`games/uno/logic.ts:594`, `GameApp.tsx` results block).
- R2. Results phone — the DESIGN itself overflows: its "Chia sẻ kết quả" button is cut off at the bottom edge of the 844px render; live phone fits (715/844) — design defect, live is better — low — design PNG `Uno-Kết-quả.png` vs live-shot.
- R3. Results laptop — live "Chơi ván nữa" button text wraps to two lines ("Chơi ván / nữa"); design shows one line — low — live-shot `/tmp/v58-uno-results-laptop.png`.
- R4. Results — live confetti is a few small sparse squares; design has ~20 colored rectangles across the top — low — live-shot.
- MATCH (no mismatch): kicker "HẾT VÁN", winner headline "X hết bài!", subtitle "X đánh lá cuối cùng và thắng ván này", winner row amber with "+N" right-aligned, standings card "Số ván thắng cả buổi" (wins>0 only), "Chia sẻ kết quả" + host "Chơi ván nữa" / "Về Phòng Chờ" buttons, both sizes fit one viewport (phone 715/844, laptop 479/800).

## Could not check
- Lobby on laptop visually (local-broker probe ran phone viewport only; public-broker room creation stalls in this sandbox). Code structure (`lg:grid-cols-2` players/rules) matches the design laptop layout, but no screenshot evidence.
- One-card warning banner + "Bắt UNO!" catch flow visually (no 1-card state was captured in screenshots; code exists: `NoticeBanner` + `catch-uno-btn`).
- Effect-card flash (`fx-flash`, 1.6s transient) and Skip/Reverse visuals beyond stills.
- Draw-fly / +4 one-by-one animations (covered by diagnosis; not observable in still screenshots anyway).
- Table fit with a large hand (10+ cards after a +4/debt) — measured only at 7 cards.
- Emoji rendering on real devices: headless Chromium shows tofu boxes for 🃏/🚪/📋 in buttons (font artifact in this environment, NOT counted as a defect).
- Full `verify-uno.mjs` run (not executed; the local-broker probe above covered lobby/table/color/results instead).

## Counts
- High: 4 (B1 lobby overflow, C1 unreadable color-picker title, C2 color-picker layout, R1 missing per-row cards/points)
- Medium: 10 (L1, L2, L3, L4, L8, B2, T1, T2, T3, T4)
- Low: 14 (L5, L6, L7, L9, B3, B4, T5, T6, T7, T8, C3, C4, R2, R3, R4)
- Total new mismatches: 28
- Covered by diagnosis (not counted): 7 groups (drawn-card banner, draw fly animations, in-flow +4/color panels, draw button, whole-table glow, arrows, skip slam)
- DO-NOT-COPY flags: 3 (12s timer, "HÔ UNO!" text button, laptop "Diễn biến" panel) + 2 design numbers verified correct (+62 sum, 2–10 players)
