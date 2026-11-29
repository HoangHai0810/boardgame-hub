# v58 — consolidated fix list (audit 9/9 + diagnosis)

Source: `loop/v58-audit-<game>.md` (9 files) + `~/workspace/goals/cheese-thief-multiplayer-game/hidden_files/v58-diagnosis.md`.
Audit totals (new findings only, diagnosis items excluded): CT 7H/50M/9L, MS 3H/8M/15L, Uno 4H/10M/14L, MN 7H/9M/26L, GD 4H/7M/25L, LL 4H/5M/10L, Coup 2H/17M/44L, Sushi 7H/17M/21L, Hub 4H/4M/5L.
Diagnosis items (already specified, NOT re-counted in audit totals) are listed under each game as [D].

## COORDINATOR DECISIONS (do not re-litigate; flag in final report if you disagree)
- D1. "Vào bàn nào!" heading: DO NOT add to MS/Uno/Coup/Sushi/MN laptop landings even though v58 laptop designs show it. It is CT's pattern; each game's mobile board has no such heading; Hải Anh's rule is minimal text. Fill the laptop dead space with bigger art / bottom-anchored fans instead.
- D2. Love Letter: do NOT add a "Giữ X / Đánh Y" confirm step. Settled: tap-to-play since v49.
- D3. Coup lobby default stays 60s (settled v51). Do NOT change to 30s even though the design highlights 30s.
- D4. Uno hand stays a curved fan (settled v47). But unplayable cards must NOT be grey — full colour, just no ring (generalises the Mèo Nổ un-grey fix + "lá bài phải to, đẹp, rõ — không nhỏ, xấu hay bị xám").
- D5. MS TopBar on in-game screens: do NOT remove (voice controls live there). Compact it instead (icon-only back link, tighter padding) to save vertical space.
- D6. MS "Các lá vai trong làng" role-deck screen: implement as a role-deck section inside the HelpModal (all roles with art + counts), NOT a new route.
- D7. GD scoring UNCHANGED (accuser +2, others +1). Only add round-end reason + accuser display.
- D8. Coup treasury stays computed 50−Σ; deck count stays 15−2n. Design's "Kho 41" / "9 lá" are wrong — never copy.
- D9. Nope popup: REMOVED per Hải Anh's latest order (overrides the design's "Cửa sổ Không!" screen). Slim non-modal banner + glowing tappable NOPE cards + small "Bỏ qua" for early resolve.
- D10. No worker touches `client/src/index.css` except the hub worker. Animations elsewhere: inline styles / Web Animations API / existing keyframes only. Do NOT run `tsc -b` or `/tmp/v57-test-run.sh` in parallel (shared writes) — run only your own game's logic tests with UNIQUE temp filenames (e.g. /tmp/v58-<game>-*.mjs), delete them after. Coordinator runs tsc + the build once at the end.

## CROSS-GAME DEFECT CLASSES (every game worker checks its own game)
- C1. Light text on light background (root cause: `card-cream` / cream panels with no explicit text colour on a dark root). CONFIRMED: MN HelpModal + chat aside, LL help + picker + Chancellor/peek modals, Uno colour-picker title. CLEAN: Coup, Sushi. CHECK + FIX: CT, MS, GD help modals + every modal/picker/sheet with a cream background.
- C2. Laptop landing dead space (content ends ~410–560/800). Fix per game: bigger art, bottom-anchored fans, vertically centred layout (NOT the heading — see D1).
- C3. Lobby overflow at max players (CT 4–7p, GD 8p, MS 12p, Uno 4p, Sushi 5p). Compact each lobby to fit 390×844 at max players.
- C4. Selected card / overlay z-index: no hand card may render above an open modal (MN H-2: selected card z-60 > modal z-50). Check all games.
- C5. No screen may scroll at 390×844 or 1280×800. Measure with inner-container getBoundingClientRect().bottom.

## Chuột Phô Mai (audit: loop/v58-audit-cheese-thief.md)
- [D] Cheese wedge covers 4th animal's face on landing → move right onto the table bar.
- [D] No back-to-hub button on landing → add "← Sảnh game" (only game missing it).
- [D] howLink "Cách chơi trong 1 phút" → "Cách chơi" / "How to play".
- H1 Lobby phone 4–7p: "Bắt Đầu" below fold (888/844 at 4p) — compact lobby; only 8p fits. Also room-code tiles wrap to 2 rows — one row.
- H2 Night laptop 8p awake: peek buttons at 939/800, unreachable — compact night layout on laptop.
- H3 Results phone: role names truncated ("GU…", "HO…") + clipped vote counts in 2-col grid — fix.
- H4 Landing: crescent moon overlaps title, covers "C" of "Chuột" (1408px²) — move moon.
- H5 Results village-win: title duplicates subtitle — remove duplication.
- H6 Day phone: quick-phrase chips invisible (8-emoji row pushes them off-screen); live phrases differ entirely from design's — use design's phrases, drop the emoji row or make chips visible.
- M (50): fix all medium items in the audit file (palette already exact — no palette work).
- DO-NOT-COPY: results "Lan 2" session wins on round 1 (impossible); 6p results omitting Fall Mouse; results-phone/avatar-phone designs overflow; day-phone design 3rd chip cut; laptop results "Diễn biến đêm qua" panel (removed by order).

## Ma Sói (audit: loop/v58-audit-ma-soi.md)
- [D] Laptop landing: MoonVillage art too small (width=390 fixed) + 364px empty navy gap — enlarge on laptop + vertically centre/fill viewport. (Parent note: Hải Anh's screenshot was a stale pre-v57 build — do not follow it.)
- H1 Lobby phone 12p scrolls +13px ("Rời phòng" half-cut) — compact lobby (see C3).
- H2 "Các lá vai trong làng" role-deck screen missing — implement per D6 (HelpModal section, all roles + art + counts).
- H3 Vote grid phone 3 cols vs design 2 — change to 2 cols.
- M: phone lobby hides discussion-time selector in collapsed settings — surface it; night extra "Chốt lựa chọn" confirm button (phone design lacks it) — remove, tap = confirm; reveal secret bar duplicates role in plain text above card — remove duplicate; results host button "Về Phòng Chờ" → "Chơi lại" (design wording, same action); TopBar compact per D5.
- DO-NOT-COPY: design day-death card reveals role + cause ("bị sói ăn thịt") and night grid reveals dead player's role — both violate the settled 2026-11-25 names-only rule; live is correct. Lobby code 4 chars (laptop design) vs 5 (phone) — keep 5.
- Owns: client/src/platform/avatars.tsx — MoonVillage sizing ONLY. Do not touch other avatars.

## Uno (audit: loop/v58-audit-uno.md)
- [D] Drawn card: big ON the table (as if holding), tap card = play, "Giữ lại" = card flies back to hand. Remove the "Lá vừa rút đánh được!" text banner + "Giữ lại — qua lượt" button row as the primary flow.
- [D] Draw fly animations: self draw AND other players drawing; +4 draws 1,2,3,4 one by one with cards flying to the hand (staggered, ~150–200ms apart). No more instant appearance.
- [D] Table size stability: move +4 panel + colour-pick panel OUT of the table into a fixed slot below; min-height for the table.
- [D] Remove draw-btn under the table; deck (draw-pile, already a button) is the draw control.
- [D] Glow ONLY the deck when canDraw; remove anim-turn-glow from the whole table div.
- [D] Arrows: redraw prettier (thick curved arrows, big heads, closed ↻-style arc so direction reads); colour = FLAT_COLORS[pub.currentColor] (last played card); visible reverse animation on direction change (not just a state flip); Skip → ⛔ slam overlay + shake on the SKIPPED player's avatar (not just the middle banner).
- H1 Lobby phone 4p overflows +33px ("Rời phòng" half-cut) — compact (extra "Thêm bot" + "Rời phòng" rows).
- H2 Colour-picker title cream-on-cream — fix contrast (see C1).
- H3 Colour picker is a small cream modal vs design's full-screen navy page with pie wheel — restyle as a full-screen navy overlay, pie-wheel arrangement, big heading + hint line.
- H4 Results rows lack "Còn N lá · X điểm" — add per-player remaining cards (from handCount) + points (add a display-only handPoints field to Pub in hostEngine publicState: sum of card values in hand; NO rule change; add/extend a logic test).
- M: landing laptop hero cards small/centred mid-column (design: large, bottom-left, cropped) — enlarge + bottom-anchor; legend box missing (i18n cardLegend defined, never rendered) — render compactly; add the design's "Đánh một lá đỏ hoặc số 7" playable hint (one short line, only on your turn); arrows overlap the draw-pile card back — reposition as part of the arrow redraw; hand fan per D4 (keep fan, unplayable full-colour, no ring).
- DO-NOT-COPY: design timer "12s" (engine 30s); design "HÔ UNO!" text button (bell is settled); design laptop "Diễn biến" panel (removed by order).

## Mèo Nổ (audit: loop/v58-audit-meo-no.md)
- [D] Remove "Chạm một lá để xem công năng của nó" (tapCardHint, GameApp:911). Keep the "?" card-guide button (relocate to header if needed).
- [D] REMOVE the Nope popup sheet entirely (GameApp ~1042–1067). Replace with: slim non-modal banner (one line + countdown bar + small "Bỏ qua" button keeping early resolve) + NOPE cards in hand glow/pulse and are tappable off-turn while a Nope window is open.
- [D] Un-grey hand off-turn: remove opacity-45 + disabled when not my turn; cards always full colour; tap = view detail; only playable cards play; NOPE playable during a Nope window even off-turn.
- [D] Cat cards show NAME ONLY on the card (no ability text). Ability text stays in the HelpModal guide only.
- [D] Rename 5 cat variants: tabby/siamese/calico/black/white → tacocat (Mèo Bánh Kẹp) / rainbow (Mèo Cầu Vồng) / cattermelon (Mèo Dưa Hấu) / bikini (Mèo Béo) / potato (Mèo Khoai Tây). EN names: Tacocat, Rainbow-Ralphing Cat, Cattermelon, Overweight Bikini Cat, Hairy Potato Cat. Update logic CAT_VARIANTS + deck build + i18n catVariant + CAT_TINT/CAT_VARIANT_COLORS + CardIcon art per variant (distinct tint/mark per variant; pair-steal matches on variant) + logic tests. NOTE: design PNGs show one generic "MÈO THƯỜNG" — the 5 names come from Hải Anh's order + official art, not the design.
- [D] Rename card "Không!" → NOPE (VI + EN, everywhere: card label, Nope sheet/banner text, help guide, i18n).
- [D] Remove "xem cảnh bị loại" preview button + elimPreview state (defuse modal). Elimination explosion plays automatically.
- [D] Bigger explosion effects: particles/fire streaks, strong screen shake, exploding-kitten card grows + flash (CSS/SVG/WAAPI only, no external assets). Keep anim-ek-shake as the base, add on top.
- [D] HelpModal light-text-on-cream → force text-[#2B2016] for the whole modal (see C1).
- [D] Vertical scroll: measure + fix (suspect hand + table + banner > 844px).
- H-1 Chat aside (laptop) heading + empty-state unreadable (light on cream) — fix text colour (C1, new instance).
- H-2 Selected hand card (z-60) renders above HelpModal (z-50) — fix stacking (C4).
- H-3 Hero "Exploding Kitten" truncates to "EXPLODING…" (118px card header) — fit the full name.
- H-4 Laptop landing half empty (~340px dead navy) — add the design's 5-card fan at the bottom (see C2).
- H-5/6/7 Design itself overflows (results phone cuts share button; guide scrolls both sizes; laptop table cuts hand) — do NOT copy as-is; live must fit.
- M-7 Attack banner likely overflows phone table (~858) — compact table when banner shows. U-3 Opponent row overflows with 3 opponents on phone — fix row layout.
- DO-NOT-COPY: Nope modal screen; "Nhật ký ván" log panels; Vietnamese card labels (names stay English); generic single "MÈO THƯỜNG" card; design reinsert options 1/2/3/9/17 + footer "17 lá" (engine at reinsert has deck 16 → options 1/2/3/8/17, footer 16 — engine is right).
- Owns: client/src/platform/GameCard.tsx (cat variants). Do not touch other games' cards.

## Gián Điệp (audit: loop/v58-audit-gian-diep.md)
- [D] Round-end: ADD reason + accuser display ("Gián điệp đoán sai địa điểm — cả làng +1" / "<Accuser> tố cáo đúng <Spy> — +2"). NO scoring change (D7). Verify in browser: human correct accusation shows +2.
- H1 Round-end phone scrolls +132px (4p; worse at 8p) — "Chơi ván tiếp / Về Phòng Chờ" + next-dealer line below fold — compact.
- H2 Lobby phone 8p scrolls +84px ("Bắt đầu ván" below fold; 5p fits exactly 844) — compact (see C3).
- H3 Generic cloche art on ALL 12 locations — use per-location art (LocIcon SVGs already exist for tiles) on the round-end location card.
- H4 Round-end laptop truncates names ("VA (B…", role "Gi…") in 2-col grid — fix.
- M: reveal + vote on laptop are single centred columns vs design's two-column hero layouts — implement two-column on laptop; landing phone text-above-art vs design art-above-text — match design order; no hold-to-hide on the question secret bar ("Chạm giữ để ẩn thẻ") — add hold-to-hide.
- DO-NOT-COPY: design results give +2 to EVERY local on spy-caught (engine: only accuser +2 — live verified +2/+1/+1); role names "Phục vụ"/"Khách" (not engine roles); 3 fake locations (Tàu ngầm, Ngân hàng, Trạm vũ trụ vs engine Ga tàu, Văn phòng, Phòng tập gym); laptop vote "Đa số phiếu" (rule is unanimous); "~15 phút" footer (default config is 5×8 min); lobby "Sẵn sàng" pills; vote per-player counts + "Chốt phiếu"/"Hủy"; reveal back arrow.

## Love Letter (audit: loop/v58-audit-love-letter.md)
- H1 Help modal text invisible (white #FFFBEF on cream #FFFBef: title + all tutorial steps) — fix text colour (C1; GameApp:133, index.css:29).
- H2 Picker title + section headers invisible ("Đánh Guard", "1 · Chọn người chơi:", "2 · Đoán họ đang giữ lá:") — same root cause, fix.
- H3 Table palette wrong: playing-phase background hot pink/magenta (#BE185D→#500724) vs design deep plum — sample the design's plum hex from the PNGs and use it for the playing shell.
- H4 Chancellor + Priest-peek modal titles invisible — same root cause (code evidence; fix + verify visually).
- M: picker is a centred cream modal vs design's full dark-plum screen/panel — restyle picker to a dark-plum panel (keep modal behaviour); no round number on table — add a small round indicator; laptop landing ~45% dead space below content — fill per C2.
- Per D2: do NOT add a confirm step (tap-to-play stays).
- DO-NOT-COPY: design is 2012 edition (phone screens: 2–4 players, 16 cards, Guard ×5, values 1–8; laptop landing correctly says 2–6/21 — internally inconsistent). Engine stays 2019 (21 cards, 2–6p). Lobby "Sẵn sàng"/"Đang chờ" ready pills; laptop table "Diễn biến" sidebar (removed by order); no Spy in design picker guess list; giant stretched "Bắt đầu ván" block in laptop lobby (render artifact).

## Coup (audit: loop/v58-audit-coup.md)
- H1 Action grid is WHITE in live vs dark purple panels in design — restyle grid to dark purple panels.
- H2 No laptop hero panels anywhere in live — every laptop design has a left hero column (title + explainer + big card fan); add it to landing/lobby/table/results laptop layouts.
- M: landing form wrapped in a dark panel (design: no panel) — remove panel; lobby room code as letter tiles (design: one big text) — change to one big text; no top "2 xu của bạn / Kho" pills on table — add (Kho = computed 50−Σ, D8); missing amber instruction banner on table — add compact banner; laptop table not split [cards | actions] — implement two-column on laptop; small claimed card peeking from response sheet — fix z/overflow; "Thách thức!" button wraps to two lines — fix (nowrap/smaller); reveal outcome omits the replacement-draw consequence — add the line; results Share button + record box (design has neither) — remove; help modal OK button half-cut (internal scroll on phone) — fix modal fit.
- Per D3: lobby default stays 60s.
- DO-NOT-COPY: treasury "Kho 41" (design's own coins sum to 14 → computed 36; live right); deck "9 lá" for 4p (15−8=7); ready pills + "2 người sẵn sàng"; "thêm Bot"; "Diễn biến" log panel + "Xem cách chơi" button (removed by order).
- Palette exact match already — no palette work. Help-modal contrast clean already.

## Sushi Go (audit: loop/v58-audit-sushi-go.md)
- H1 5-player lobby overflows phone +65px (909/844; start button cut off; 3p fits) — compact (see C3).
- H2 Hand card names truncate ("SALMO…", "PUDDI…", "TEMPU…", "EGG NI…", "DUMP…", 86px cards) — use the design's full short names (check design PNGs for exact strings) and/or smaller font so names fit.
- H3 Laptop landing half-empty (ends 412/800) — add the design's large bottom-anchored card fan (see C2).
- H4 Laptop lobby has no art panel (design: full-height left art panel) — add it; content ends 566/800.
- H5 Laptop round-end has no art panel — add it; centred narrow column ends 542/800.
- H6 Winner avatar tiny on results (40px + 28px crown vs design ~110px + large crown) — enlarge.
- Palette exact match already — no palette work. Help modal readable already (C1 not present).
- DO-NOT-COPY: "Sẵn sàng"/"Đang chờ" ready pills; "+ Mời thêm hoặc thêm Bot" row; design round-end mock internally inconsistent (Mít chips +11 but row says +19; Maki footnote swapped Hải +6/Mít +3 vs chips Hải +3/Mít +6) — live sums verified correct, keep live.

## Hub (audit: loop/v58-audit-hub.md)
- [D] Compact header to one row (logo + avatar/lang); drop kicker + subtitle; laptop card banners 180→~120px; tighten card text; phone → compact 2-col tiles (art + name + players·minutes; no long tag, no "Chơi ngay" button) so all 8 games fit one screen.
- NEW (not in diagnosis): phone header overflow — VI/EN toggle pushed off-screen on 390px (right edge 441px; EN button an unusable amber sliver) caused by the wide "Chọn avatar của bạn" pill + 3-line wrapped title. Fix: icon-only avatar button on narrow screens + title on one line.
- Design PNGs themselves don't fit (laptop design cuts row 2 mid-banner; phone design shows ~2.5 cards) — a literal copy reproduces the scroll; follow the diagnosis direction, not the design PNGs, for fit.
- DO-NOT-COPY: "ĐANG MỞ" pill (every laptop design card) and "ĐANG CHƠI ĐƯỢC" pill (every phone design card) — the repeated identical labels Hải Anh ordered removed. Live correctly has neither.
- Low: Uno tag missing "khi còn một lá" vs design; Mèo Nổ tag wording differs; Coup banner art differs (partially verifiable).
- Owns: client/src/platform/Hub.tsx + client/src/index.css. Also owns the global scroll sweep: after game workers finish, re-measure hub + all landings/lobbies/tables/results at 390×844 and 1280×800 and report any remaining overflow (do not edit other games' files — report them to the coordinator).
