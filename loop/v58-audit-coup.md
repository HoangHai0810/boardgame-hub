# v58 audit — Coup (read-only)

- Live build audited: **v57, commit 9068c283**, bundle `index-CUTOdBgk.js` (dist server http://127.0.0.1:4173).
- Design source: `loop/design-v58/coup/*.png` — all 19 screens read (phone 390×844; `*laptop*` 1280×800).
- Code: `client/src/games/coup/GameApp.tsx` (1233 lines), `i18n.ts`, `hostEngine.ts`, `games/coup/logic.ts`.
- Fresh live shots (this audit): `/tmp/v58-coup-landing-phone.png`, `/tmp/v58-coup-landing-laptop.png`, `/tmp/v58-coup-help-phone.png`, `/tmp/v58-coup-help-laptop.png`, `/tmp/v58-coup-lobby-phone2.png`, `/tmp/v58-coup-lobby-laptop2.png` (playwright-core, chromium-1254; lobby shots over a local aedes broker on 9043 — the public broker stalls room creation in the sandbox).
- v57 reference shots: `loop/coup-landing.png`, `coup-lobby.png`, `coup-table.png`, `coup-respond.png`, `coup-results.png` (all 2026-11-29 09:33, same v57 build). `loop/coup-lose.png` is **stale (2026-11-28 01:49, pre-v57)** — see item L1.
- `verify-coup.mjs` run during this audit: see "Verify run" at the end.
- Fit measured with the **inner container's `getBoundingClientRect().bottom`** (never `documentElement.scrollHeight`).

## Palette (design HTML tokens vs live code — MATCH)
Design asset hexes: `#F5B02E` amber, `#2A1A47` panel, `#4B2F7A` border, `#D9C8FF` lavender text, `#FFFDF6` cream, `#2B2016` dark, card colours Duke `#7C3AED` / Assassin `#475569` / Captain `#2563EB` / Ambassador `#0D9488` / Contessa `#BE123C`. Live uses the identical constants (`GameApp.tsx` `PAGE_BG`/`PANEL`/`TXT`/`CARD_COLORS`). Card art is illustrated animals matching the design (Duke bear+crown, Assassin ninja cat, Captain dog+cap, Ambassador owl, Contessa panda — `COUP_ART` SVGs). **No palette mismatch.**

## DO-NOT-COPY (design wrong, or engine lacks the element — never implement)
- **DNC-1 — Treasury "Kho 41" (table phone + laptop).** Design shows Kho **41** while its own coins sum to 2 (me) + 4 (Mít) + 7 (Bơ) + 1 (Sóc) = **14** → computed treasury = 50 − 14 = **36**, not 41. Live computes `50 − Σcoins` (`GameApp.tsx`, `TREASURY_TOTAL = 50`) — live is right. **Do not copy 41.**
- **DNC-2 — Deck "bộ bài 9 lá" (table phone + laptop, 4 players).** 15-card deck − 8 dealt (4 × 2) = **7**, not 9. Live shows `courtCount` from the engine (v57 table shot: 3 players → 9, correct). Design's 9 is wrong for its own 4-player table. **Do not copy 9.**
- **DNC-3 — Ready pills "Sẵn sàng" / "Đang chờ" (lobby phone + laptop).** The engine has **no ready state** — players join, host starts (`hostEngine.ts`: `startGame` only checks `connected >= 2`). There is nothing to toggle. **Do not copy.**
- **DNC-4 — "+ Mời thêm người hoặc thêm Bot" (lobby phone + laptop).** The engine has **no bots** (no bot code anywhere in `coup/*` or `games/coup/logic.ts`). **Do not copy.**
- **DNC-5 — "Cần ít nhất 2 người sẵn sàng." (lobby phone).** Same ready-state fiction as DNC-3; live correctly says "Cần ít nhất 2 người để bắt đầu". **Do not copy.**
- **DNC-6 — "Diễn biến" log panel (table laptop, right column).** Hải Anh ordered the Diễn biến panel removed from **every** board game (2026-11-29); live already removed it (one-line last-event banner only, `GameApp.tsx` comment). **Do not copy** the design's log panel back in.
- **DNC-7 — "Xem cách chơi" button at the bottom of the Diễn biến panel (table laptop).** Part of the removed panel (DNC-6); live help is via the TopBar `?` button. **Do not copy.**

## Mismatches (one line each: screen, design vs live, severity, evidence)

### Landing
- LND-1 — Landing phone: design has NO panel behind the form (inputs sit on the gradient); live wraps the whole form in a dark `#2A1A47` panel with rounded top. **medium** — evidence: live-shot `/tmp/v58-coup-landing-phone.png` vs design `Coup-Trang-chủ.png`.
- LND-2 — Landing phone: design back control is a bare chevron `‹`; live shows a full pill button "← Sảnh game". **low** — evidence: live-shot.
- LND-3 — Landing laptop: design right panel has heading "Vào bàn nào!" + sub "Tạo phòng và gửi mã cho bạn bè hoặc nhập mã để vào."; live form panel has NO heading/sub — name input comes first. **medium** — evidence: live-shot `/tmp/v58-coup-landing-laptop.png` vs design `Coup-Laptop-trang-chủ.png`.
- LND-4 — Landing laptop: design top bar has a "Cách chơi" button (next to VI/EN); live landing top bar has only mute + VI/EN — help is only the bottom link. **medium** — evidence: live-shot vs design.
- LND-5 — Landing laptop: design fan cards are LARGE with ability text readable ("Thu thuế +3 / Chặn Viện trợ" …); live uses the same small 80×112 fan cards as phone, and the laptop hero column ends ~560/800 leaving ~240px empty dark space below. **medium** — evidence: live-shot `/tmp/v58-coup-landing-laptop.png`.
- LND-6 — Landing phone+laptop: design footer line is "2–6 người · ~15 phút · Được phép nói dối"; live `landingFoot` is "2–6 người · ~15 phút" (drops "Được phép nói dối"). **low** — evidence: code `i18n.ts` vs design.
- LND-7 — Landing phone: design divider reads "HOẶC VÀO PHÒNG"; live reads "HOẶC VÀO PHÒNG CỦA BẠN BÈ" (matches the laptop design, not the phone design). **low** — evidence: live-shot vs design.
- LND-8 — Landing phone: live shows an extra hint line "Nhập tên của bạn trước đã nhé" when the name is empty; design has no such line. **low** — evidence: live-shot.
- LND-9 — Landing phone: live code-input placeholder "Mã phòng (VD: K7QX2)" is too long for the phone input and renders clipped ("MÃ PHÒNG (VD: K7…"). **low** — evidence: live-shot `/tmp/v58-coup-landing-phone.png`.
- LND-10 — Landing phone+laptop: live "Tạo phòng mới" / "Vào Phòng" buttons carry emoji prefixes (👑 / 🚪); design buttons are text-only. **low** — evidence: live-shot vs design.
- LND-11 — Landing: live fan-card effect text is clipped at the card edge on the outer cards ("Thu thuế +3" / "Trao đổi bài" run to the card border; AMBASSADOR name truncated to "MBASSADO…" on laptop). **low** — evidence: live-shot (fan overlap `-space-x-3` + 8px name).
- FIT-LND — Landing phone inner bottom **744/844**, laptop **446/800** (measured inner container; laptop figure is the wrapper — visual content ends ~560/800, see LND-5). No scroll. **pass**.

### Lobby
- LOB-1 — Lobby laptop: design has a left hero panel (Coup title + big card fan); live laptop is two columns [players | settings] with NO hero art at all. **medium** — evidence: code `GameApp.tsx` lobby block (no hero branch) vs design `Coup-Phòng-chờ-laptop.png`.
- LOB-2 — Lobby phone+laptop: design room code is one big text "K7QX2" in a gold-bordered box; live renders the code as individual white letter tiles + "Chép link". **medium** — evidence: v57-shot `loop/coup-lobby.png` vs design.
- LOB-3 — Lobby phone+laptop: design default turn time is **30s** (amber); live engine default is **60s** (`DEFAULT_CONFIG.turnSeconds = 60`, `games/coup/logic.ts:56`). **medium** — evidence: code + design; `verify-coup.mjs` also asserts the 60s default.
- LOB-4 — Lobby: design start button reads "Bắt đầu ván"; live reads "▶ Bắt đầu!". **low** — evidence: code `i18n.ts` vs design.
- LOB-5 — Lobby phone: design header is "Phòng chờ" + sub "Coup · 2–6 người"; live header is "👑 Coup · Phòng chờ" (+ TopBar above it with logo/voice/lang/mute/help — chrome the design has none of). **low** — evidence: v57-shot `loop/coup-lobby.png` vs design.
- LOB-6 — Lobby: design has NO "Cài đặt ván" settings heading and NO "Rời phòng" button; live adds both (settings heading + host "Rời phòng" on lg). **low** — evidence: code vs design.
- LOB-7 — Lobby: live player rows show only host crown pill (+ kick for host); design also shows per-player ready pills — see DNC-3, do not copy. **info, no action**.
- FIT-LOB — Lobby phone (fresh local-broker shot, 1 player): content ends ~610/844. Lobby laptop (fresh, 1 player): content ends ~590/800. No scroll either size. With 4 players (design state) phone would gain ~3 rows (~150px) and still fit. **pass**.
- LOB-8 — Lobby laptop (sm+ only): the subtitle under "Coup · Phòng chờ" reads "Chờ chủ phòng…" — shown unconditionally, i.e. ALSO to the host themselves (`GameApp.tsx` lobby header renders `d.waiting` for everyone; hidden on phones). The host is not waiting for the host. **low** — evidence: fresh live-shot `/tmp/v58-coup-lobby-laptop2.png`.

### Table (bàn chơi)
- TBL-1 — Table phone: design action buttons are DARK purple panels; live action buttons are WHITE (`bg-[#FFFDF6]`) with a circular character avatar + cost chip. The whole action grid reads as a different component. **high** — evidence: code `GameApp.tsx` action bar vs design `Coup-Bàn-chơi.png`.
- TBL-2 — Table phone: design has a top pills row "🪙 2 xu của bạn" + "Kho 🪙 41"; live has NO top pills — treasury/my-coins are small boxes inside the table area (court deck / treasury / my coins). **medium** — evidence: v57-shot `loop/coup-table.png` vs design.
- TBL-3 — Table phone: design shows an amber instruction banner ("Chọn 1 hành động. Bạn có thể nói dối về nhân vật mình có. Sóc đã lật mất 1 ảnh hưởng (Ambassador)."); live has NO such banner — only the one-line last-event feed line below the table. The "who lost influence" context is only visible if it happens to be the latest feed line. **medium** — evidence: v57-shot vs design; `playHint` exists in `i18n.ts` but is **never rendered** in `GameApp.tsx`.
- TBL-4 — Table phone: design hand cards show the ability as a text box ("Thu thuế +3 / Chặn Viện trợ"); live hand cards show name + short effect chip — same content, smaller. **low** — evidence: v57-shot vs design.
- TBL-5 — Table: live adds a "Bài bạn đã lật: —" (my discards) row under the hand; design has no such row. **low** — evidence: v57-shot vs design.
- TBL-6 — Table: live shows a turn-timeout hint line on sm+ ("Hết giờ: tự thu nhập 1 🪙" / auto-Coup variant); design has no such text. **low** — evidence: code vs design.
- TBL-7 — Table laptop: design bottom row is [my cards LEFT | actions RIGHT] with header "2 xu của bạn · chờ lượt Bơ"; live laptop stacks hand then actions full-width, with the chat aside in the right column instead. **medium** — evidence: code vs design `Coup-Bàn-chơi-laptop.png`.
- TBL-8 — Table laptop: design center has a LARGE dashed deck area (big card-back + "🪙 41 Kho bạc" + "Bộ bài · 9"); live center is three small boxes (court deck / treasury / my coins) inside the table panel. **medium** — evidence: v57-shot/code vs design.
- TBL-9 — Table: design opponent tiles show coins centered under the name; live shows coins + name in a left-aligned row (name truncated at 96px) and revealed cards as tiny face chips + backs. Layout close, not identical. **low** — evidence: v57-shot vs design.
- TBL-10 — Table: live has a TopBar (logo/voice/lang/mute/help) + "← Sảnh game" link above the table on every screen; design screens have only a back chevron. Extra chrome, consistent across all live screens. **low** — evidence: v57-shot vs design.
- TBL-11 — Table phone: live shows a chat preview bar under the actions when there is chat; design has no chat on the table. **low** — evidence: code vs design.
- FIT-TBL — Table phone (3 players, not my turn): v57-shot content ends ~700/844, fits. My-turn action-grid height NOT captured in a fresh phone shot (see "Could not check"). **pass (not-my-turn state only)**.

### React / block (Phản ứng, Chặn hành động)
- RCT-1 — React laptop + lose laptop + reveal laptop: design laptop versions all have a LEFT hero panel ("THÁCH THỨC / Có dám tố không?", "MẤT ẢNH HƯỞNG / Chọn lá để lật", "LẬT BÀI / Sự thật lộ diện" + card fan); live laptop shows the SAME centered bottom-sheet/modal as phone, no hero panel. Systematic across all laptop overlays. **medium** — evidence: code (single fixed sheet/modal, no lg branch) vs designs `Laptop-Coup-Phản-ứng.png`, `Laptop-Coup-Chọn-lá-mất.png`, `Laptop-Coup-Lật-bài.png`.
- RCT-2 — React phone: design claimed card is LARGE and centered mid-screen with a glow; live claimed card is small (92×134) peeking out of the sheet top (`-mt-[76px]`), overlapping the table/treasury labels behind it (v57-shot: "Triều đình" label half-hidden behind the Duke card). **medium** — evidence: v57-shot `loop/coup-respond.png` vs design.
- RCT-3 — React phone: live "🗡️ Thách thức!" button label WRAPS to two lines ("Thách / thức!") in the sheet — the two buttons share a 366px sheet and the red button is too narrow. **medium** — evidence: v57-shot `loop/coup-respond.png`.
- RCT-4 — React phone: design shows the countdown as text + bar ("Còn 12 giây để phản ứng…"); live shows ONLY the amber progress bar, no seconds text (`respondCountdown` exists in `i18n.ts` but is **never rendered**). **low** — evidence: code vs design.
- RCT-5 — React phone: live sheet adds a "Bài của bạn" hand strip inside the sheet (design has no hand in the react screen) and adds ❌/✅ stakes chips; design has one explanatory sentence instead. Extra UI, arguably better — not a defect, note only. **low** — evidence: v57-shot vs design.
- RCT-6 — Block phone: design layout is amber "Chặn — tôi là Contessa" full-width, THEN red "Thách thức Bơ" + outline "Chấp nhận" in a row; live puts Block + Challenge + Pass buttons in one wrapping flex row (order: challenge, block(s), pass). Same buttons, different grouping. **low** — evidence: code vs design `Coup-Chặn-hành-động.png`.
- RCT-7 — Block phone: design block sheet names the stakes in a sentence ("Nếu không phản ứng, bạn mất 1 ảnh hưởng. Chặn bằng Contessa: Bơ có thể thách thức bạn."); live shows the "💀 BẠN BỊ NHẮM" line + stakes chips instead. **low** — evidence: code vs design.

### Target picker (Chọn mục tiêu đảo chính)
- TGT-1 — Target picker: design is a FULL SCREEN; live is a centered modal overlay (table dimmed behind). Same content, different container pattern. **low** — evidence: code vs design.
- TGT-2 — Target picker: design rows read "🪙 4 xu · còn 2 ảnh hưởng"; live rows read "🪙 4 · 🃏 2" (icon + number, no words). **low** — evidence: code vs design (live follows the minimal-text rule).
- TGT-3 — Target picker: design header names the action ("Đảo chính / Chọn mục tiêu") and shows my coin total "8" as a pill top-right; live header is generic "🎯 Chọn người chơi:" with an action-name + cost chip line, no my-coins pill. **low** — evidence: code vs design.
- TGT-4 — Target picker: design explains the rule in text ("Trả 7 xu để buộc 1 người mất 1 ảnh hưởng. Không ai chặn hay thách thức được."); live modal has NO such line (only the aftermath line after a target is picked). **low** — evidence: code vs design.
- TGT-5 — Target picker: design selected row is a RED border + check; live selected row is AMBER background + ✅. **low** — evidence: code vs design.

### Lose influence (Chọn lá mất)
- LOS-1 — Lose modal: design is a FULL SCREEN; live is a centered modal overlay. **low** — evidence: code vs design.
- LOS-2 — Lose modal: design shows a name label under the unselected card ("Duke"); live shows no label under unselected cards. **low** — evidence: code vs design.
- LOS-3 — Lose modal: design has the hint "Chạm vào lá bài khác nếu muốn đổi." under the confirm button; live has no such line. **low** — evidence: code vs design.
- L1 — **Stale evidence warning:** `loop/coup-lose.png` (2026-11-28 01:49) shows the lose modal as a CREAM/light panel with a washed-out confirm button — that contradicts the current code, where the modal uses the dark `PANEL` (`bg-[#2A1A47]`, cream text), same wrapper as the help modal (verified dark in a fresh shot). The shot predates the v57 build; **do not use it as v57 evidence**. Fresh live rendering of the lose modal was NOT captured (see "Could not check").

### Exchange (Trao đổi bài)
- EXC-1 — Exchange: design is a FULL SCREEN 2×2 grid; live is a centered modal with cards in a wrapping flex row. **low** — evidence: code vs design.
- EXC-2 — Exchange: design selected cards get an AMBER border; live selected cards get a GREEN ring (`ring-[#0E7C6B]`). **low** — evidence: code vs design.
- EXC-3 — Exchange: design title is "Trao đổi bài" + sub "Ambassador · rút 2 lá"; live title is "🔄 Trao đổi với Triều đình" with no "rút 2 lá" info. **low** — evidence: code vs design.
- EXC-4 — Exchange: design footer shows progress "Đã chọn 2/2. Chạm vào lá để đổi lựa chọn."; live shows only "Giữ 2 lá" and disables confirm until the count matches — no selected-count feedback. **low** — evidence: code vs design.
- EXC-5 — Exchange: design says the returned cards are shuffled back ("trả về bộ bài và được xáo"); live hint says only "trả về chồng bài" (no "xáo"). **low** — evidence: code `i18n.ts` vs design.

### Reveal (Lật bài / challenge verdict)
- REV-1 — Reveal: design outcome box has TWO sentences ("Hải thách thức sai và mất 1 ảnh hưởng. Mít đổi lá Duke lấy lá mới và vẫn thu thuế."); live outcome is a single feed line (e.g. "…chứng minh có Duke, Hải mất 1 ảnh hưởng!") — it does NOT state that the claimant draws a replacement card and the action still resolves. **medium** — evidence: code `feedText`/`fedChallengeWin` vs design.
- REV-2 — Reveal: live verdict auto-dismisses after 6s; design is a tap-to-continue screen ("Tiếp tục"). A player who looks away can miss it. **low** — evidence: code vs design.
- REV-3 — Reveal laptop: left hero panel missing (see RCT-1). **medium** — counted under RCT-1, listed here for the screen.

### Results (Kết quả)
- RES-1 — Results: design has exactly TWO buttons ("Chơi ván tiếp" + "Về phòng chờ"); live adds a "📋 Chia sẻ kết quả" share button ABOVE them, plus a "📊 Thành tích của bạn: X thắng · Y thua" record box the design has none of. **medium** — evidence: v57-shot `loop/coup-results.png` vs design.
- RES-2 — Results: design winner row has an AMBER/gold highlight border; live standings rows have NO winner highlight (all rows plain). **low** — evidence: v57-shot vs design.
- RES-3 — Results: design kicker reads "KẾT THÚC VÁN 3"; live kicker reads "KẾT QUẢ" with "KẾT THÚC VÁN 3" demoted to small faint text under the winner line. **low** — evidence: v57-shot vs design.
- RES-4 — Results: live standings rows append a per-player "🎲 N" actions count ("Còn 1 ảnh hưởng · 🪙 0 · 🎲 5"); design rows show status + coins only. **low** — evidence: v57-shot vs design.
- RES-5 — Results: design stat pills read "Thách thức đúng 2 / Nói dối trót lọt 3 / 9 lượt"; live shows the same three pills for MY stats (engine tracks `challengeWins`/`bluffs`/`actions`, `logic.ts:112-115,193`) — but live "9 lượt" is MY declared-action count, while the design's "9 lượt" reads as total game turns. Number semantics differ even when the pills match. **low** — evidence: code vs design.
- RES-6 — Results phone: v57-shot content ends ~835/844 — fits, but with <10px spare at the bottom. **low** — evidence: v57-shot `loop/coup-results.png`.
- FIT-RES — Results phone fits (content bottom ~835/844 in v57-shot). **pass, tight**.

### Help modal (Cách chơi)
- HLP-1 — **Help modal contrast: CLEAN.** Live help modal is a DARK panel (`#2A1A47`) with cream text — the known "light text on light background" defect class from Mèo Nổ does **NOT** affect Coup. **pass** — evidence: fresh live-shot `/tmp/v58-coup-help-phone.png`.
- HLP-2 — Help modal phone: the modal content is TALLER than its `max-h-[85vh]` box, so it scrolls internally and the "OK 👍" close button is HALF-CUT at the bottom edge — the primary close action is not fully visible without scrolling the modal. **medium** — evidence: fresh live-shot `/tmp/v58-coup-help-phone.png` (OK button clipped at ~775/844).
- HLP-3 — Help modal: design header has the subtitle "5 nhân vật · 15 lá"; live has only "👑 Cách chơi" + a "5 nhân vật" section title deeper in the modal. **low** — evidence: fresh live-shot vs design.
- HLP-4 — Help modal phone: design's own help screen ALSO scrolls (Contessa row is cut off at the bottom of `Coup-Cách-chơi.png`) — the design file itself does not fit one viewport. If v58 holds help to the no-scroll rule, the design needs a shorter layout, not a copy. **low / design-internal**.
- HLP-5 — Help modal: live character rows replace the design's block sentences with 🛡️ chips ("Viện trợ", "Trộm", "Ám sát") — same info, less text. **pass / no action**.

### Cross-cutting
- X-1 — **No laptop hero panels anywhere in live.** Every laptop design screen has a left hero column (big title + explainer + card fan); live laptop reuses the phone layout centered/max-width, or a two-column content split (lobby, table) with no hero. This is the single largest systematic gap (affects LND-3/4/5, LOB-1, RCT-1, REV-3). **high (systematic)** — evidence: code (no lg hero branches in `GameApp.tsx`) vs all 6 laptop designs.
- X-2 — **Action buttons are white in live, dark in design** — rollup of TBL-1, not an extra count. **high**.
- X-3 — Live TopBar + "← Sảnh game" chrome sits above every post-join screen; no design screen shows it. **low (systematic)**.
- X-4 — Dead strings: `playHint` ("Chọn 1 hành động — có thể nói dối…") and `respondCountdown` ("Còn N giây để phản ứng") are defined in `i18n.ts` but never rendered — the two places the design uses exactly that text (table banner, react countdown). **low** — evidence: grep `GameApp.tsx`.
- X-5 — The design's 5-card fan on laptop screens is drawn LARGE with ability text; live reuses the small phone fan everywhere — rollup of LND-5, not an extra count.

## Counts (line items; X-* are systematic rollups of the same gaps, not extra counts — X-2 duplicates TBL-1, X-5 duplicates LND-5)
- High: **2** (TBL-1 white action grid; X-1 no laptop hero panels anywhere).
- Medium: **17** (LND-1, LND-3, LND-4, LND-5, LOB-1, LOB-2, LOB-3, TBL-2, TBL-3, TBL-7, TBL-8, RCT-1, RCT-2, RCT-3, REV-1, RES-1, HLP-2).
- Low: **44** (LND-2/6/7/8/9/10/11, LOB-4/5/6/8, TBL-4/5/6/9/10/11, RCT-4/5/6/7, TGT-1–5, LOS-1/2/3, EXC-1–5, REV-2, RES-2/3/4/5/6, HLP-3/4, X-3, X-4).
- DO-NOT-COPY: **7** (DNC-1 … DNC-7).
- Pass / clean: HLP-1 (help contrast), HLP-5 (block chips), FIT-LND, FIT-LOB (phone), FIT-TBL (not-my-turn), FIT-RES.
- Fit: landing phone 744/844 ✓, landing laptop ~560/800 ✓ (but half-empty, LND-5), lobby phone ~610/844 ✓ (fresh, 1 player), lobby laptop ~590/800 ✓ (fresh, 1 player), table phone (not my turn) ~700/844 ✓, results phone ~835/844 ✓ tight, help modal phone scrolls internally (HLP-2).

## Verify run
`~/workspace/ct-harness/check/verify-coup.mjs` (3-player local-broker game) was started during this audit; log `/tmp/verify-coup-v58.log`. Result at time of writing — **still running, 12/12 checks so far PASS**: hub 8 live cards ✓, hub 0 coming-soon ✓, hub lists Coup ✓, landing fits ✓, room created (8DTFW) ✓, all 3 joined ✓, lobby defaults 60s ✓, lobby fits ✓, lobby toggles apply (30s) ✓, game starts ✓, turn player holds 2 cards ✓, table fits ✓. The driver loop (challenge / block / exchange / coup / lose / results) had not finished when this audit was filed; it was left running. Its fit checks use `scrollHeight` (weak evidence per the min-h-dvh floor) — the inner-container measurements in this file are the authoritative fit numbers.

## Could not check
- **Table on MY turn (action grid live), target picker, lose modal, exchange modal, challenge-reveal overlay:** no fresh live screenshots — the verify run exercises them functionally but only screenshots landing/lobby/table/respond/results, and the pre-existing v57 `coup-lose.png` is stale (see L1). Judgements for these screens rest on code + design + the v57 respond shot.
- **Lobby via the public broker:** the first lobby attempt stalled on the public broker ("Đang tạo phòng…" never resolved — the sandbox blocks the public WSS broker). Lobby shots were instead taken over a local aedes broker (port 9043); the lobby UI itself is broker-independent.
- **Results at 6 players / max-occupancy table:** not played; fit at max players unverified.
- **Laptop table with chat aside + response sheet together:** not captured live.
