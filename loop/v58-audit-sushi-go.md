# v58 audit — Sushi Go! (read-only, live build v57, commit 9068c283)

- Live build: `http://127.0.0.1:4173/?game=sushi-go`, bundle `index-CUTOdBgk.js`.
- Design source: `loop/design-v58/sushi-go/*.png` (14 screens) + `loop/design-v58/sushi-go/assets/*.html` (hex census).
- Method: all 14 design PNGs read; live landing + lobby screenshotted on phone 390×844 and laptop 1280×800 with a fresh Playwright script (`/tmp/v58-sushi-shots.mjs`); a full 3-player game was played via a temp copy of `ct-harness/check/verify-sushi-go.mjs` (17/17 PASS) with added inner-container measurements and laptop/round-end shots; a 5-player lobby was probed separately; waiting/chopsticks screens were compared against code only (no live shot captured this run).
- Fit was measured with the INNER container's `getBoundingClientRect().bottom` (never `documentElement.scrollHeight` — root is `min-h-dvh` so it floors at viewport height). The verify script's own fit checks used scrollHeight and are NOT relied on here.
- Palette: PASS — page `#2B1512`, panels `#432019` / border `#7A3A2C`, amber `#F5B02E`, coral `#FF8A65`, cream `#FFF3CF`, muted `#D8CDB4` match the design HTML hex census exactly (`client/src/games/sushi-go/GameApp.tsx:17-22`).
- Help-modal contrast: PASS — Sushi Go's help modal is a dark `#432019` panel with cream `#FFF3CF` text, readable; the light-text-on-light-background defect class from Mèo Nổ is NOT present here (evidence: live-shot `/tmp/v58-sushi-help-phone.png`).
- Counts: **7 high, 17 medium, 21 low** (+ 2 DO-NOT-COPY design elements + 1 design-number contradiction, listed separately, not counted as live mismatches).

## Fit table (inner-container bottom vs viewport, live)

| Screen | Phone 390×844 | Laptop 1280×800 |
|---|---|---|
| Landing | 743 — OK (but fan cards small, see L-03/L-04) | 412 — OK (but ~48% empty, see L-01) |
| Lobby (3 players) | 771 — OK | 566 — OK (but ~30% empty, see B-02) |
| Lobby (5 players) | **909 — OVERFLOW +65px** (see B-01) | not measured |
| Table round 1 | 797 — OK | 606 — OK (but ~24% empty, see T-02) |
| Round-end | 586–614 — OK | 542 — OK (but ~32% empty, see R-01) |
| Results | 715 — OK | 643 — OK |

## Audit list (one line per item: screen — design vs live — severity — evidence)

### Landing
- L-01 | Landing laptop | Design fills the viewport (large bottom-anchored card fan + full-height right form panel) vs live content ends at 412/800px, bottom ~48% empty dark space | high | live-shot `/tmp/v58-sushi-landing-laptop.png`
- L-02 | Landing laptop | Design right column has heading "Vào bàn nào!" + subtitle "Tạo phòng và gửi mã cho bạn bè hoặc nhập mã để vào." vs live right column is just the form panel, no heading/subtitle | high | live-shot `/tmp/v58-sushi-landing-laptop.png`
- L-03 | Landing phone + laptop | Design fan cards show full names "Tempura / Cá hồi / Wasabi / Pudding / Maki" vs live names truncated ("TEMP…", "SALM…", "PUDD…") and in English ("SALMON NIGIRI" instead of design's "Cá hồi") | medium | live-shots `/tmp/v58-sushi-landing-phone.png`, `/tmp/v58-sushi-landing-laptop.png`
- L-04 | Landing phone + laptop | Design cards have the ability strip as the bottom element vs every live card adds an extra upside-down rotated name line at the bottom (`GameApp.tsx:198-200`), duplicating the (truncated) name and making cards taller | medium | live-shots + code `GameApp.tsx:198-200`
- L-05 | Landing phone + laptop | Design nigiri/maki cards show circled point badges ("2" on salmon, "×3" on wasabi, "2" on maki) vs live cards have no value badge (teal ×3 pill appears only when a nigiri is dipped) | medium | live-shots + code `GameApp.tsx:187-196`
- L-06 | Landing phone + laptop | Design subtitle "Chọn 1 lá, chuyển tay trái. Gom đủ bộ sushi để ghi điểm." vs live "Chọn 1 lá, chuyền tay trái — gom đủ bộ sushi ghi điểm." ("chuyền" vs "chuyển", missing "để") | low | code `i18n.ts` subtitle vs design PNG
- L-07 | Landing laptop | Design top bar has speaker + VI/EN + "Cách chơi" button vs live top bar has speaker + VI/EN only (how-to is only the small text link at the bottom of the form) | low | live-shot `/tmp/v58-sushi-landing-laptop.png`
- L-08 | Landing laptop | Design shows footer "2–5 người · ~20 phút · 3 vòng chuyền bài" under the join box vs live shows nothing there (`landingFoot` is defined in `i18n.ts:12,148` but never rendered in `GameApp.tsx`) | low | code grep `landingFoot`
- L-09 | Landing phone | Design top bar has only back chevron + VI/EN vs live adds a speaker/mute button | low | live-shot `/tmp/v58-sushi-landing-phone.png`

### Lobby (Phòng chờ)
- B-01 | Lobby phone, 5 players | Design (4 players + invite row + settings + start) fits 844px vs live 5-player lobby inner bottom is 909px (+65px overflow) — the amber "Chia bài, bắt đầu!" button is cut off below the fold, page scrolls | high | live-shot `/tmp/v58-sushi-lobby5-phone.png` + measurement (3-player lobby fits at 771/844)
- B-02 | Lobby laptop | Design left column is a full-height art panel (kicker + "Sushi Go!" + subtitle + big card fan at the bottom) vs live laptop lobby has no art panel at all (TopBar + room-code bar + 2-col grid), content ends 566/800, bottom ~30% empty | high | live-shot `/tmp/v58-sushi-lobby-laptop.png`
- B-03 | Lobby phone + laptop | Design shows full-width player rows (avatar + full name + pills) vs live shows a 4-col grid of small tiles that truncate names ("Hải (Ba…", "Mèo (B…") | medium | live-shots `/tmp/sushi-lobby-phone.png`, `/tmp/v58-sushi-lobby-laptop.png`
- B-04 | Lobby phone + laptop | Design lobby screens have no TopBar (just back chevron + "Phòng chờ" title) vs live adds the full TopBar (voice/mic/speaker/?/EN, ~48px) on top of the lobby | medium | live-shots
- B-05 | Lobby phone + laptop | Design settings show bare labels ("Thời gian chọn lá", "Vòng 2 chuyền phải") vs live adds long explanatory subtitles ("Hết giờ tự chọn ngẫu nhiên 1 lá — một người quên bấm không chặn được cả bàn", "Biến thể chính thức: vòng 1 và 3 chuyền trái, vòng 2 chuyền phải") — extra text vs the minimal-text rule | medium | live-shots + code `i18n.ts` `rulePickSecondsSub` / `rulePassRightSub`
- B-06 | Lobby phone + laptop | Design mocks show the "Vòng 2 chuyền phải" toggle ON (green, knob right) in both phone and laptop vs live default is OFF (`DEFAULT_CONFIG.passRightRound2: false`; verify asserts OFF as the per-design default) — ambiguous, confirm intended default before changing | low | design PNGs vs code `games/sushi-go/logic.ts` `DEFAULT_CONFIG`
- B-07 | Lobby phone + laptop | Design has no leave/kick UI in the lobby (only the back chevron) vs live adds a "Rời phòng" button inside the players panel, red "✖ Đuổi" pills under every non-host player, and the hint "Chạm vào người chơi để đuổi." | low | live-shots
- B-08 | Lobby phone + laptop | Design note under the start button is "Cần ít nhất 2 người sẵn sàng." vs live "Cần ít nhất 2 người để bắt đầu" (wording; design's "sẵn sàng" also implies the ready system that does not exist — see DO-NOT-COPY) | low | live-shots vs design PNG
- B-09 | Lobby laptop | Design has a "Cách chơi" button beside the start button vs live laptop lobby has none (only "?" in the TopBar) | low | live-shot `/tmp/v58-sushi-lobby-laptop.png`

### Table (Bàn chơi / Chọn lá)
- T-01 | Table phone + laptop | Design hand cards show full short names ("Cá hồi", "Sashimi", "Maki", "Dumpling", "Pudding", "Tempura", "Trứng") vs live grid cards (86px) truncate to "SALMO…", "PUDDI…", "TEMPU…", "EGG NI…", "DUMP…", "SQUID …" | high | live-shots `/tmp/sushi-table-phone.png`, `/tmp/v58-sushi-table-laptop.png`
- T-02 | Table laptop | Design right column is the selected-card panel + amber "Chọn lá này" + dark "Dùng đũa" buttons (no chat on the table) vs live right column is selected-card panel + a full CHAT panel, and the confirm button is a full-width bar below the hand instead | medium | live-shot `/tmp/v58-sushi-table-laptop.png`
- T-03 | Table laptop | Design laptop table fills the viewport with the hand row at the bottom edge vs live content ends 606/800, bottom ~24% empty | medium | live-shot `/tmp/v58-sushi-table-laptop.png` + measurement
- T-04 | Table laptop | Design header has the subline "Còn 1 người chưa chọn" under "Vòng 2/3 · chuyển sang phải →" vs live header has no such subline (only per-opponent "Đang chọn… / Đã chọn") | medium | live-shot `/tmp/v58-sushi-table-laptop.png`
- T-05 | Table phone + laptop | Design direction text is "Chuyển sang trái / Chuyển sang phải →" vs live "Chuyền sang trái ←" / "Vòng 2: chuyền sang phải →" ("chuyền" vs "chuyển", also inconsistent with live's own tutorial "chuyển tay") | low | code `i18n.ts` `passLeft` / `passRight`
- T-06 | Table phone + laptop | Design table screens have only back chevron + title + timer vs live adds the TopBar + a "← Sảnh game" link above the table | low | live-shots
- T-07 | Table phone + laptop | Design hand-card ability hints fit on one line ("nhất +6, nhì +3", "nhiều +6, ít −6") vs live grid cards wrap them to 2 lines ("nhất +6, nhì / +3", "nhiều +6, ít / −6") at 86px width | low | live-shots
- T-08 | Table phone + laptop | Design "Món đã gom" shows a row of mini card faces and opponent cards show mini tableau faces vs live uses art-squares with "×N" counts (tableau) and coloured "×N" chips (opponents) — readable adaptation, different look | low | live-shots + code `GameApp.tsx:730-790`

### Waiting (Chờ mọi người) — code-compared only, no live shot this run
- W-01 | Waiting phone | Design shows the explanatory line "Còn 1 người chưa chọn. Khi đủ người, cả bàn lật bài và chuyển tay cùng lúc." under "Đã chọn Cá hồi" vs live picked-state shows only "<name> đang chọn…" with no count and no explanation | low | code `GameApp.tsx:789-806` (picked-state panel)
- W-02 | Waiting phone | Design waiting card is large (~140px) and centred full-screen vs live picked card is size lg (118px) inside a panel within the table layout | low | code `GameApp.tsx:791-798`

### Chopsticks (Dùng đũa) — code-compared only, no live shot this run
- C-01 | Chopsticks phone | Design info box shows the chopsticks card at the left of "Đã chọn 2/2 lá. Đũa sẽ quay lại tay bạn và được chuyển cho người kế tiếp." vs live info banner has the same text but no chopsticks icon/card visual | low | code `GameApp.tsx:815-819`
- C-02 | Chopsticks phone | Design screen header is "Dùng đũa / Chọn 2 lá lượt này" vs live keeps the normal round header and puts "Đang dùng đũa — chọn 2 lá" in the hint bar — same info, different placement | low | code `GameApp.tsx:809-814`, `i18n.ts` `pickPromptChop`

### Round-end (Hết vòng)
- R-01 | Round-end laptop | Design laptop has a left art panel ("HẾT VÒNG / Bảng điểm vòng" + subtitle + big card fan) vs live is a centred narrow column with no art panel, content ends 542/800, bottom ~32% empty | high | live-shot `/tmp/v58-sushi-roundend1-laptop.png`
- R-02 | Round-end phone + laptop | Design rows show an avatar circle left of each name vs live rows have no avatars at all | medium | live-shots `/tmp/v58-sushi-roundend1-phone.png`, `/tmp/v58-sushi-roundend1-laptop.png`
- R-03 | Round-end phone + laptop | Design phone has small top-left "Hết vòng 2 / Đã tính điểm" and no big title vs live adds a big centred title "Điểm vòng này" + kicker and drops the "Đã tính điểm" subtitle | medium | live-shots
- R-04 | Round-end phone + laptop | Design rows show "+N VÒNG NÀY" and no running total vs live rows show a bare "+N" plus a running "Tổng điểm: N" the design does not have | medium | live-shots
- R-05 | Round-end phone | Design phone round-end fills the viewport with the button at the bottom edge vs live content ends 614/844, bottom ~27% empty | low | live-shot + measurement
- R-06 | Round-end phone | Design shows the "Chia bài vòng N" button (host view) vs non-host live shows waiting text "Chờ chủ phòng chia bài vòng tiếp…" instead — consistent with the engine (host-only action), noted only | low | live-shot `/tmp/v58-sushi-roundend1-phone.png` + code `GameApp.tsx:905-910`

### Results (Kết quả)
- E-01 | Results phone + laptop | Design winner avatar is large (~110px circle) with a large crown above vs live winner avatar is 40px with a small 28px crown | high | live-shots `/tmp/sushi-results-phone.png`, `/tmp/sushi-results-laptop.png`
- E-02 | Results phone + laptop | Design rows show name + subline "5 pudding · Pudding nhiều nhất +6" with the total score big at the right vs live rows cram score + pudding + note on one wrapping line ("40 điểm · 🍮×2 · Pudding nhiều nhất +6") | medium | live-shots
- E-03 | Results phone + laptop | Design pudding notes match the engine's split rule only for untied counts vs live shows the full "Pudding ít nhất −6" label on BOTH tied-fewest players (×1 pudding each) even though the engine splits −6 (`scorePuddings`: `Math.floor(6/n)` → −3 each); same static-label issue for tied-most ("Pudding nhiều nhất +6" vs +3 each) — the labels are static `i18n` text, not the computed amount | medium | live-shot `/tmp/sushi-results-phone.png` + `games/sushi-go/logic.ts` `scorePuddings`
- E-04 | Results phone + laptop | Design results is just winner + ranking + tie-break pill + 2 buttons vs live adds a whole "Số ván thắng cả buổi" standings panel + "Thành tích của bạn" + "Chia sẻ kết quả" button + chat bar — extra sections/text vs the minimal-text rule | medium | live-shots
- E-05 | Results phone + laptop | Design shows the tie-break pill "Hòa điểm: ai nhiều pudding hơn thắng" unconditionally (shown even with untied scores 74/66/61/55) vs live shows it only when there are multiple winners (`GameApp.tsx:929-931`) | medium | live-shots + code
- E-06 | Results laptop | Design laptop has the winner in the LEFT column and the ranking in the RIGHT column vs live is centred winner on top, ranking left + standings right below, chat bar full-width; live also adds TopBar + "← Sảnh game" which the design laptop results does not have | low | live-shot `/tmp/sushi-results-laptop.png`
- E-07 | Results phone | Design shows both buttons "Chơi ván nữa / Về phòng chờ" vs non-host live shows waiting text "Đang chờ chủ phòng bắt đầu…" instead — consistent with the engine (host-only action), noted only | low | live-shot `/tmp/sushi-results-phone.png`

### Help modal (Cách chơi)
- H-01 | Help modal phone | Design help rows show full card names + full art vs live mini cards (sm, 72px) truncate names to "TEM…", "SAS…" | medium | live-shot `/tmp/v58-sushi-help-phone.png` + code `GameApp.tsx:180-184` (`truncate`)
- H-02 | Help modal phone | Design help has a single intro paragraph + card rows vs live tutorial is an `<ol>` with no visible numbers/bullets, so the 5 paragraphs run together | low | live-shot + code `GameApp.tsx:224-228` (`HelpModal`)
- H-03 | Help modal phone | Design help screens show a back chevron at the top vs live modal has no close (×) button — only "Đã hiểu" at the bottom, which requires scrolling the 12-card list to reach | low | live-shot + code `GameApp.tsx:238`
- H-04 | Help modal phone | NOTE, not a mismatch: the 12-card guide list scrolls by design (the design itself presents it as a scrolling list), so modal scrolling here is design-intended, not a one-viewport violation | low | design PNGs `Sushi-Go-Cách-chơi.png`, `Laptop-Sushi-Go-Cách-chơi.png`

## DO-NOT-COPY (design elements the engine lacks — never implement as mismatches)
- D-01 | Lobby phone + laptop | Design player rows carry "Sẵn sàng" green pills and one "Đang chờ" pill vs the engine has NO ready state — players are in-or-out only; do not add a ready system to match the mock | — | design PNGs vs `games/sushi-go/logic.ts` (no ready field) + `GameApp.tsx` lobby
- D-02 | Lobby phone + laptop | Design has a dashed row "+ Mời thêm hoặc thêm Bot (tối đa 5)" vs the engine has NO bots; do not add bot players to match the mock | — | design PNGs vs `games/sushi-go/logic.ts` + `GameApp.tsx` lobby

## DESIGN-NUMBER CONTRADICTION (flagged, never copy from the design file)
- N-01 | Round-end phone + laptop | The design mock is internally inconsistent: Mít's chips sum to +11 (Maki +6, Nigiri +5) but the row total says +19 (off by 8); and the Maki footnote says "Hải nhất (+6), Mít nhì (+3)" while the chips say Hải "Maki +3" and Mít "Maki +6" — footnote and chips are swapped. (Hải +27, Sóc +15, Bơ +14 all sum correctly.) The engine computes totals from chips with Maki first +6 / second +3 — live round-end sums verified correct in this run (Bơ +18, Mít +10, Hải +9 all match their chips). Never copy the mock's +19 or its Maki labels | — | design PNGs `Sushi-Go-Hết-vòng.png`, `Laptop-Sushi-Go-Hết-vòng.png` vs `games/sushi-go/logic.ts`

## Design numbers verified CORRECT (do not "fix")
- 2–5 players, 3 rounds, 12 card kinds; pick-time options 20s/30s/45s/Tự do with 30s default; round 2 passes right (variant); Tempura 2 = 5, Sashimi 3 = 10, Dumpling 1/2/3/4/5+ = 1/3/6/10/15, Maki most +6 / second +3 (split on tie), Nigiri Squid 3 / Salmon 2 / Egg 1 with Wasabi ×3, Pudding most +6 / fewest −6 (split, no penalty in 2-player), chopsticks "Đã chọn n/2 lá. Đũa sẽ quay lại tay bạn…" — all match `games/sushi-go/logic.ts` and `i18n.ts`.

## Could not check
- Mid-game phone table with a full tableau (7+ kept cards) and the picked/waiting + chopsticks states: no live screenshots captured this run (the verify loop's mid-game shot never saved); waiting/chopsticks compared against code only (`GameApp.tsx:789-850`).
- 5-player table on phone (opponents row is horizontally scrollable by design; hand is 7 cards) — not screenshotted.
- EN locale visuals — all live shots were VI.
- One earlier verify-run lobby screenshot showed a LIGHT page background, but a direct re-check (computed background `rgb(43, 21, 18)` = `#2B1512` at 300ms and 1800ms after joining, two fresh screenshots, both dark) proves it was a harness screenshot-timing artifact, not a live defect — not reported as a mismatch.
