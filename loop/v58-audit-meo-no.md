# v58 audit — Mèo Nổ (meo-no), read-only, vs design-v58 PNGs

- Live build: v57, commit 9068c283, bundle index-CUTOdBgk.js (dist served on http://127.0.0.1:4173)
- Design source: `loop/design-v58/meo-no/*.png` (14 screens) + design HTML in `loop/design-v58/meo-no/assets/`
- Live evidence: fresh Playwright shots in `/tmp/v58-meo-*.png` (landing/lobby/table phone 390x844 + laptop 1280x800, 1 human + 3 bots via local aedes broker); fit measured via INNER container `getBoundingClientRect().bottom` (never `scrollHeight`)
- Code: `client/src/games/meo-no/GameApp.tsx` (1217 lines), `i18n.ts`, `hostEngine.ts`, `games/meo-no/logic.ts`, `client/src/platform/GameCard.tsx`
- Hải Anh's latest orders (v58-diagnosis.md) OVERRIDE the design files: items marked "covered by diagnosis (a)–(i)" are NOT re-listed as new findings; design elements contradicting them are flagged DO-NOT-COPY.

## Fit measurements (live, inner-container bottom vs viewport)

| screen | phone 390x844 | laptop 1280x800 |
|---|---|---|
| Landing | 819 — fits | 456 — fits, ~340px empty navy below |
| Lobby 1 player | 797 — fits | 536 — fits |
| Lobby 4 players | 809 — fits | 545 — fits |
| Table (7-card hand, no banner) | 788 — fits | 724 — fits |
| Table (card selected) | 788 — fits | — |
| Table with Attack banner | NOT measured live (see U-1) | — |
| Results | NOT measured live (see U-2) | — |

No page-level horizontal scroll anywhere (`scrollWidth` 390 / 1280). Opponent row on phone scrolls horizontally internally (see M-1).

## Design palette (from design HTML + PNGs)

Navy `#0B0918` / `#15122B`, panel `#221D45` / `#3A3366`, cream `#FFFBEF` / `#FFFDF6` / `#FFF3CF`, ink `#2B2016`, amber `#F5B02E`, red `#C23B32`, teal `#0E7C6B`. Card gradients: defuse green, nope purple `#8B5CF6→#4C1D95`, skip blue, shuffle grey, peek cyan, attack orange, favor pink, cat `#E69A3B→#8A4B0F`, exploding dark. Live `MEO_CARD_COLORS` matches these exactly (cat `#E69A3B/#8A4B0F` is an exact match). Live navy `#15122B`, cream `#FFF3CF/#FFFBef`, ink `#2B2016`, amber `#F5B02E` all match.

## The 5 cat variants — what the design PNGs actually show

The 14 design PNGs do NOT depict 5 distinct named cat variants anywhere. Every cat card in the design is one generic **"MÈO THƯỜNG"** (orange cat + yarn ball, `#E69A3B→#8A4B0F`, ability line "Không có tác dụng riêng. Chỉ để giữ trên tay."). The 5 variant names come ONLY from Hải Anh's order in v58-diagnosis.md (official Exploding Kittens art): **(1) mèo cầu vồng — Rainbow-Ralphing, (2) mèo dưa hấu — Cattermelon, (3) mèo bánh kẹp — Tacocat, (4) mèo béo — Overweight Bikini, (5) mèo khoai tây — Hairy Potato**. Live code still has the wrong keys `tabby/siamese/calico/black/white` (VI: Mướp/Xiêm/Tam thể/Đen/Trắng) sharing one art (`cat-cat.webp`) with tint-only difference — covered by diagnosis (d), NOT a new finding.

## Mismatches (one line each: screen | design vs live | severity | evidence)

### High

- H-1 | Table laptop, chat aside | design right column is "Nhật ký ván" (DO-NOT-COPY, log removed) but live right column is the Chat aside — and its heading "💬 Chat" + empty text "Chưa có tin nhắn — chào cả phòng đi! 💬" render in light cream `#FFF3CF` on cream card `#FFFBef`, nearly invisible | high | live-shot `/tmp/v58-meo-table-laptop.png` + code (`chatAside`, `GameApp.tsx`, inherits navy-root light text)
- H-2 | Help modal (from table) | design guide is a full screen; live HelpModal is an overlay — and the SELECTED hand card (zIndex 60) renders ABOVE the modal (z-50), so the FAVOR card pokes through the modal text (the light-on-cream text itself is covered by diagnosis (h)) | high | live-shot `/tmp/v58-meo-help-table-phone.png` + code (fan `z: selected ? 60`, modal `z-50`)
- H-3 | Landing phone + laptop, hero cards | design hero card is "MÈO NỔ"; live EN name "Exploding Kitten" is too long for the 118px lg card header and truncates to "EXPLODING…" (upside-down footer also garbled-looking) | high | live-shots `/tmp/v58-meo-landing-phone.png`, `/tmp/v58-meo-landing-laptop.png` + `MeoCard` (`truncate`, `nameCls`)
- H-4 | Landing laptop | design left column fills the viewport with a 5-card fan (KHÔNG!, BỎ LƯỢT, MÈO NỔ, GỠ BOM, TẤN CÔNG) at the bottom; live shows only 3 cards mid-screen and ~340px of empty navy below (inner bottom 456/800) | high | live-shot `/tmp/v58-meo-landing-laptop.png` + code (landing fan renders only nope/exploding/defuse)
- H-5 | Results phone (DESIGN defect) | design itself overflows 844px: "Chia sẻ kết quả" button is cut in half at the bottom and "Chơi ván nữa" is not visible at all — the design violates the one-screen rule, do not copy its vertical layout as-is | high | design PNG `Mèo-Nổ-Kết-quả.png`
- H-6 | Guide laptop (DESIGN defect) | design itself scrolls: the 2-col grid is cut off mid-row (XIN BÀI / MÈO THƯỜNG half-visible, 9th kind below the fold) at 800px; guide phone likewise shows only 4 of 9 kinds | high | design PNGs `Mèo-Nổ-Hướng-dẫn-lá-bài-laptop.png`, `Mèo-Nổ-Hướng-dẫn-lá-bài.png`
- H-7 | Table laptop (DESIGN defect) | design itself overflows 800px: the hand fan is cut off at the bottom edge (only card tops visible) | high | design PNG `Mèo-Nổ-Bàn-chơi-laptop.png`

### Medium

- M-1 | Table phone | design fits all 3 opponent tiles; live opponent row is `overflow-x-auto` and the 3rd tile is already half cut off at 390px (tiles ~130px each, 3 × 130 > 366 available) — with 4 opponents it scrolls more | medium | live-shot `/tmp/v58-meo-table-phone.png` + code (opponents row)
- M-2 | Landing laptop | design right panel has heading "Vào bàn nào!" + subtext "Tạo phòng và gửi mã cho bạn bè hoặc nhập mã để vào."; live has no heading at all, form starts directly with "Tên của bạn" | medium | live-shot `/tmp/v58-meo-landing-laptop.png` vs design PNG `Mèo-Nổ-Laptop-trang-chủ.png`
- M-3 | Reinsert ("Nhét mèo nổ lại") | design hardcodes options 1 / 2 / 3 / 9 / 17 with footer "Chồng đang có 17 lá"; engine at reinsert time has the EK out of the deck, so with the depicted 17-card deck live shows 1 / 2 / 3 / 8 / 17 and footer "Chồng đang có 16 lá" — design mid (9) and footer (17) count the EK as already back in; never copy design numbers, engine math is correct (`mid = ceil(n/2)`, bottom `n+1`) | medium | code `reinsertPositions` (`logic.ts:504-519`), `reinsertFoot(pub.deckCount)` vs design PNG `Mèo-Nổ-Nhét-mèo-nổ-lại.png`
- M-4 | Reinsert | design "Lá thứ 3" has subtitle "Nổ sau hai lượt"; live `reinsert3Sub` is `''` (empty in both VI and EN) so the 3rd option renders with no subtitle | medium | code `i18n.ts` (`reinsert3Sub: ''`) vs design PNG
- M-5 | Peek ("Xem trước") | design explains "Lá bên trái là lá sẽ được bốc đầu tiên."; live `peekSub` is only "Chỉ mình bạn thấy." — the orientation cue (left = drawn first) is missing | medium | code `i18n.ts` (`peekSub`) vs design PNG `Mèo-Nổ-Xem-trước.png`
- M-6 | Results | design "Chơi ván nữa" button is amber `#F5B02E`; live renders it green (`btn-green`) | medium | code `GameApp.tsx` results (`btn-green` playAgain) vs design PNG `Mèo-Nổ-Kết-quả-laptop.png`
- M-7 | Table phone (unverified live) | design table fits 844px WITH the red Attack banner visible; live table measures 788/844 with NO banner, and the in-flow banner adds ~70px → ~858/844, i.e. likely overflow whenever the Attack banner shows (the exact state Hải Anh's "still a bit of scroll" (i) describes) | medium | arithmetic (788 + ~70) + code (`NoticeBanner` in-flow above opponents); NOT captured live, see U-1
- M-8 | Table phone + laptop | design table has NO TopBar/voice row (starts directly with "Lượt của bạn"); live adds a full TopBar (voice icons, ?, VI/EN) + a "← Sảnh game" link above the turn header, eating ~70px of the one-screen budget on every table | medium | live-shots `/tmp/v58-meo-table-phone.png`, `/tmp/v58-meo-table-laptop.png` vs design PNGs
- M-9 | Lobby phone + laptop | design header is just "‹ Mèo Nổ · Phòng chờ" (+ code tiles top-right on laptop); live adds the TopBar voice row AND a chat button AND a subtitle line "Đang chờ chủ phòng bắt đầu…" the design has none of | medium | live-shots `/tmp/v58-meo-lobby-phone-4p.png`, `/tmp/v58-meo-lobby-laptop-4p.png` vs design PNGs

### Low

- L-1 | Landing phone | live code-input placeholder "MÃ PHÒNG (VD: K7QX2)" truncates to "MÃ PHÒNG (VD: K7Q…" on 390px; design shows prefilled "K7QX2" | low | live-shot `/tmp/v58-meo-landing-phone.png`
- L-2 | Landing phone + laptop | live shows hint line "Nhập tên của bạn trước đã nhé" under the disabled "+ Tạo phòng" button (and the disabled button is washed-out pale amber); design shows no such line (name prefilled, button solid amber) | low | live-shots landing phone/laptop
- L-3 | Landing phone | live shows a "Cách chơi" link under the footer; phone design has no such link (laptop design has it as a top-right button, which live lacks) | low | live-shot `/tmp/v58-meo-landing-phone.png` vs design PNGs
- L-4 | Landing phone | live top bar adds a speaker/mute button next to VI/EN; phone design has VI/EN only (speaker exists only in laptop design) | low | live-shot `/tmp/v58-meo-landing-phone.png`
- L-5 | Landing phone | design shows a 4th teaser card below the fan ("Mèo thường. 2 lá giống nhau…" purple back); live renders only 3 fan cards | low | live-shot vs design PNG `Mèo-Nổ-Trang-chủ.png`
- L-6 | Landing laptop | design right side is a full-height cream panel to the viewport edge; live renders a floating rounded cream card with navy margins | low | live-shot `/tmp/v58-meo-landing-laptop.png`
- L-7 | Landing hero cards | live card ability text is cut mid-sentence by `line-clamp-2` ("Chặn 1 lá hành động khi cửa sổ…", "Bốc trúng là nổ tung, trừ khi bả…"); design shows the full 2-line ability on each hero card | low | live-shots landing phone/laptop + `MeoCard` (`line-clamp-2`)
- L-8 | Lobby phone | design shows a dashed empty player slot on phone; live empty-slot div is `hidden lg:block`, so no slot shows on phone | low | live-shot `/tmp/v58-meo-lobby-phone-4p.png` + code
- L-9 | Lobby phone | design footnote "Còn nhận thêm 1 người · cần tối thiểu 2 người" shows under the start button on phone; live `stillNeed` line is `hidden sm:block`, so it is invisible on phone (visible on laptop) | low | live-shot lobby phone vs code + design PNG `Mèo-Nổ-Phòng-chờ.png`
- L-10 | Lobby phone + laptop | design has no "🤖 Thêm bot" button, no "Chưa đủ người? Thêm bot vào chơi cùng." hint, and no "🚪 Rời phòng" button; live adds all three (engine feature, not in design) | low | live-shots lobby phone/laptop vs design PNGs
- L-11 | Lobby phone + laptop | design players have distinct animals (Hải cat, Mít mouse, Bơ bear, Na rabbit); live bots all show the same generic cat face (`CatAvatar` fallback, tint-only difference) | low | live-shots lobby phone/laptop vs design PNGs
- L-12 | Lobby phone | live player tiles are a 5-col grid; bot names truncate ("Bot B…"); design 4-tile row fits full names | low | live-shot `/tmp/v58-meo-lobby-phone-4p.png`
- L-13 | Lobby phone + laptop | live shows extra host hint "Chạm vào người chơi để đuổi." (laptop) / kick affordances; design has no such line | low | live-shot `/tmp/v58-meo-lobby-laptop-4p.png` + code (`kickHint`)
- L-14 | Lobby rules | live toggle sub-labels wrap to 2 lines ("Người khác có thể chặn lá bạn vừa đánh"); design shows each on 1 line | low | live-shots lobby
- L-15 | Table | design opponent tiles are vertical cards (avatar above name); live tiles are horizontal chips (avatar left, name right) — same info, different layout | low | live-shots table vs design PNGs
- L-16 | Table | design draw pile has no caption; live adds two caption lines under the pile ("Chồng bài rút" / "Bốc bài") | low | live-shots table vs design PNGs
- L-17 | Table, selected-card strip | design strip shows a mini MEO card thumbnail (header + art + ability); live strip shows a plain `CAT_ART` img thumb instead | low | live-shot `/tmp/v58-meo-table-phone-selected.png` + code (detail bar) vs design PNG
- L-18 | Table, hand | live phone fan shows ~35% of each card (tight 7-card overlap); design phone fan shows ~50% of each of ~5 cards — live cards read as strips until selected | low | live-shots table phone vs design PNG `Mèo-Nổ-Bàn-chơi.png`
- L-19 | Results | live adds a "📊 Thành tích của bạn: X thắng · Y thua" record box and a "Về Phòng Chờ" button; design has neither (only rankings + "Số ván thắng cả buổi" + "Chia sẻ kết quả" + "Chơi ván nữa") | low | code `GameApp.tsx` results vs design PNGs
- L-20 | Results (DESIGN inconsistency) | design "Số ván thắng cả buổi" lists Bơ 2, Mít 1, Hải (bạn) 0 but omits Na (also 0 wins) although 4 players played; live lists all players sorted by wins | low | design PNG `Mèo-Nổ-Kết-quả.png` vs code (standings maps all `pub.players`)
- L-21 | "Trúng mèo nổ" (DESIGN defect) | design EK hero card subtitle is truncated mid-word: "TIẾNG TÍCH TẮC CUỐI C…" — do not copy that string | low | design PNG `Mèo-Nổ-Trúng-mèo-nổ.png`
- L-22 | Nope card name | Hải Anh's order says the card is NOPE; live `cardNope` is `'Nope!'` (title case + `!`), which renders uppercase as "NOPE!" — the `!` survives; also the (to-be-removed) sheet button is still `'KHÔNG!'` in VI (`nopeBtn`) | low | code `i18n.ts` (`cardNope`, `nopeBtn`)
- L-23 | "Trúng mèo nổ" | design hint reads "Dùng Gỡ bom, rồi nhét mèo nổ lại chồng bài ở chỗ bạn muốn."; live `ekDefuseHint` drops "ở chỗ bạn muốn" ("Dùng Gỡ bom rồi nhét mèo lại chồng bài.") | low | code `i18n.ts` vs design PNG
- L-24 | Reinsert | design success banner sub reads "Gỡ bom đã dùng · bạn vẫn còn trong ván"; live `defusedSub` is only "Bạn vẫn còn trong ván" | low | code `i18n.ts` vs design PNG
- L-25 | Table | design table shows timer pill "24s" (implying timer ON) while the design lobby default is timer OFF; live correctly shows no pill when timer is OFF (design-internal contradiction — do not copy "24s" as a default) | low | code (`TimerPill` only when `config.timerEnabled`) vs design PNGs
- L-26 | Table laptop | design right column is a log; live right column is Chat (correct per the log-removal order) — noted only as a deliberate divergence, not a defect | low | live-shot `/tmp/v58-meo-table-laptop.png` + code (`chatAside`)

## DO-NOT-COPY (design elements the engine must NOT implement)

- D-1 | "Cửa sổ Không!" screen (`Mèo-Nổ-Cửa-sổ-Không.png`) | the whole modal Nope sheet ("Chặn lại? Còn 8 giây", KHÔNG! button, "Để nó qua") — superseded by diagnosis (a): slim non-modal banner + tap your NOPE card. Live sheet (`GameApp.tsx` ~1042–1067) still exists and must be removed, not restyled to the design.
- D-2 | "Nhật ký ván" log panel (table laptop + guide laptop) | the game log was removed per Hải Anh 2026-11-29; live correctly has no log (chat aside instead). Design references to it ("lưu trong Nhật ký", "xem lại được trong Nhật ký") must not be copied.
- D-3 | Vietnamese card labels on cards (GỠ BOM, KHÔNG!, BỎ LƯỢT, TẤN CÔNG, XÁO BÀI, XEM TRƯỚC, XIN BÀI, MÈO NỔ, MÈO THƯỜNG) | standing Hải Anh rule: card names stay English (live `Defuse/Nope!/Skip/Attack/Shuffle/See the Future/Favor/Cat/Exploding Kitten` is correct); design VI labels are wrong. This also covers the lobby toggle "Cho phép Không!" (live "Cho phép dùng Nope" is correct per (b)).
- D-4 | "Mèo thường" as a single generic cat card | design never shows the 5 variants; do not copy the generic card as the variant system — variants must be the 5 ordered names/art (see §5 cat variants above), per diagnosis (d).
- D-5 | Design numbers that contradict engine rules | reinsert 9/17 + footer 17 (see M-3); table "Chồng còn 17 lá · 3 mèo nổ" is only valid mid-game (engine start-of-game deck for 4 players is 25: 50-card deck − 28 dealt + 3 EK; risk 3/17 = 18% and 3/25 = 12% are both correct applications of `round(ek/deck*100)` — the formula matches, the moment differs).
- D-6 | Design "Xem trước" footer "bạn xem lại được trong Nhật ký" | references the removed log; live correctly omits it.
- D-7 | Design "Trúng mèo nổ" button "Không có Gỡ bom — xem cảnh bị loại" | covered by diagnosis (g) — remove the button; live `viewElimination`/`elimPreview` still exists.

## Covered by diagnosis (verified present in live, NOT new findings)

- (a) Nope popup still present in live (`showNopeSheet`, `GameApp.tsx` ~1042–1067, sheet + `KHÔNG!` / `Để nó qua` + countdown bar) — to be replaced by slim banner + tappable NOPE card. Note: live ALREADY shows a slim purple banner (`pendingNope && !showNopeSheet`) when the player holds no Nope.
- (b) Card named "Không!" in design; live card label is `Nope!` (see L-22 for the residual `!`).
- (c) Cat cards show ability text on the card (`cardAbility` → `abCat` "Mèo thường. 2 lá giống nhau…", rendered by `MeoCard` on table/hand/peek/spot) — must become name-only on table cards.
- (d) 5 cat variants wrong in code (`tabby/siamese/calico/black/white`, one shared art + tint).
- (e) Hint line "Chạm một lá để xem công năng của nó" present in live detail bar (`tapCardHint`, `GameApp.tsx` ~911).
- (f) Grey hand off-turn present in live (`opacity-45` + `disabled`, `GameApp.tsx` ~937–941; `onCardTap` early-returns when `!myTurn`).
- (g) "Không có Gỡ bom — xem cảnh bị loại" button + `elimPreview` state present in live (`GameApp.tsx` ~1130–1215).
- (h) Help modal light-text-on-cream CONFIRMED live from the table: computed `color: rgb(255,243,207)` (`#FFF3CF`) on `background: rgb(255,251,239)` (`#FFFBef`) — tutorial text, h2/h3 and guide-row names are unreadable; from the landing (dark-text root) the same modal reads fine, so the bug is root-inheritance on navy screens. Same root cause also breaks the laptop Chat aside (see H-1).
- (i) Vertical scroll: live landing/lobby/table (no-banner) all FIT one viewport by inner-container measurement (819/797/809/788 of 844; 456/536/545/724 of 800). The remaining scroll risk is the Attack-banner state (see M-7) and the unmeasured results screen (see U-2).

## Verified matches (design vs live agree)

- Landing: kicker, title, subtitle, footer text exact; 3-card fan composition; cream form panel; `+ Tạo phòng` / `Vào Phòng` buttons; VI/EN toggle.
- Lobby: room-code tiles + "Sao chép"; player count `4/5`; rules toggles default Nope ON / counts ON / timer OFF; toggle ON colour `#0E7C6B`; "▶ Chia bài, bắt đầu!"; host "(Bạn)" amber highlight; dashed empty slot on laptop ("Còn 1 chỗ trống").
- Table: "Lượt của bạn!" header; red Attack banner + "Đã hiểu" (stays until ack); opponent count badges; eliminated opponent greyed; draw pile dark card-back + bomb + count badge; danger meter text + red bar; risk math (`3/17→18%`, `3/25→12%`); selected-card strip (thumb + text + `?`); "Đánh lá đã chọn" + "Bốc bài" buttons; hand fan + selected lift.
- Nope (code): played-card-big + title + explanation above sheet; `Còn 8s` countdown; "Bạn đang có N lá Nope!"; chain line; no "lưu trong Nhật ký" footer (correctly omitted).
- Defuse/reinsert/peek/results (code): texts match design except M-3/M-4/M-5/L-23/L-24; `explodedAt` ("Nổ ở lượt N · hết Gỡ bom") shown only for the local player, plain for others — matches the design rows; standings list all players.
- Card palette: all 9 kinds match design gradients exactly (see §Palette).

## Could not check

- U-1 | Attack-banner table fit + Nope sheet / defuse / reinsert / peek live visuals | reaching them needs a live multi-player game driven to those states; the existing driver `~/workspace/ct-harness/check/verify-meo-no.mjs` plays a full 4-player round but takes up to 900s (Nope windows, favors, defuse recycling) — not run in this audit (optional per task). Compared against code instead; banner-overflow risk is flagged as M-7 by arithmetic.
- U-2 | Results screen fit + visuals live | same reason as U-1 (needs a finished round). Code-compared only (rankings/standings/buttons). Design itself overflows (see H-5), so live fit must be measured when a round is played, not assumed from the design.
- U-3 | 5-player table (4 opponents) fit on phone | measured with 4 players only (3 opponents); opponent row already overflows with 3 (M-1), so 5-player is worse by construction.
- U-4 | EN locale visuals | design files are VI-only; EN strings were code-checked (`i18n.ts` en) but no EN screenshots taken.
- U-5 | Elimination scene live | `elimPreview` / `showEliminated` overlay code-compared only (red radial bg + shake + "MÈO NỔ!" + "Xem tiếp ván"); not reached live.
