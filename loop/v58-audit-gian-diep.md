# v58 audit — Ai là Gián Điệp (gian-diep / Spyfall), live build v57 (commit 9068c283)

Read-only audit. Design source: `loop/design-v58/gian-diep/*.png` (15 screens, phone 390x844, "laptop" = 1280x800).
Live evidence: fresh headless-Chromium shots in `/tmp/v58-gd/` (landing/lobby phone+laptop, table phone+laptop,
reveal local+spy phone, vote phone, round-end phone+laptop, 8-player lobby phone) + v57 shots under `loop/gian-diep-*.png`
+ code `client/src/games/gian-diep/GameApp.tsx`, `games/gian-diep/logic.ts`, `client/src/games/gian-diep/i18n.ts`.
Fit measured with the INNER content container's `getBoundingClientRect().bottom` (never `scrollHeight`).

## Palette (matches — no item)
Live palette per `GameApp.tsx` header comment: page `#042F2E`, hero `#021A19`, panels `#0B403D`, panel-alt `#1E6F69`,
secondary `#0F766E`, amber `#F59E0B`, text `#F0FDFA`, mint `#99F6E4`/`#5EEAD4`, red `#DC2626` — same teal/amber/red
as the design PNGs on every screen. Location tiles use the same mint line icons (`LOC_ICONS`, `#5EEAD4`).

## Fit table (inner-container bottom / viewport)
| Screen | Phone 390x844 | Laptop 1280x800 |
|---|---|---|
| Landing | 772/844 FIT | 600/800 FIT |
| Lobby (5 players) | 844/844 FIT (0px spare) | 796/800 FIT |
| Lobby (8 players) | **928/844 OVERFLOW +84** | not measured |
| Reveal local / spy | 746/844 FIT / 761/844 FIT | not shot (code: single centred column, see M1) |
| Question table (5p) | 787/844 FIT | 679/800 FIT |
| Vote overlay | 844/844 FIT (inner content 651) | not shot (same centred overlay, see M2) |
| Round-end (4 players) | **976/844 OVERFLOW +132** | 640/800 FIT |
| Session results | not re-measured (v57 shot fits) | not measured |

## Scoring — verified correct in live, DO NOT CHANGE
Fresh round-end run (4 humans, local VA accuses spy VD, unanimous yes): VA (accuser) **+2 điểm**, VB **+1 điểm**,
VC **+1 điểm**, VD (spy) —. Matches `endRound` (`logic.ts:489-493`: spy-caught → accuser 2, other locals 1).
Design results screens show **+2 for every local — that is a DESIGN ERROR, see D1, do not copy.**

## HIGH — live defects
- H1 | Round-end, phone | Design: all rows + headline fit one screen (buttons not drawn). Live: inner bottom **976/844 (+132px)** — "VD chia bài vòng sau." line and "Chơi ván tiếp / Về Phòng Chờ" buttons are BELOW the fold at 4 players (worse at 8: 1-col grid). | high | live-shot `/tmp/v58-gd/roundend-phone.png` (also v57 `loop/gian-diep-roundend.png`, same cut)
- H2 | Lobby, phone, 8 players | Design: 5-player lobby fits. Live: 5 players = 844/844 exactly (0px spare); **8 players = 928/844 (+84px)** — "Bắt đầu ván" button below the fold. | high | live-shot `/tmp/v58-gd/lobby-8p-phone.png`
- H3 | Reveal + question sidebar + round-end location card | Design: per-location art (cloche = Nhà hàng only). Live: **one generic `CLOCHE_ART` for all 12 locations** — v57 shot shows a cloche for "Ga tàu"; fresh laptop table shows a cloche in the "Thẻ của bạn" card for "Văn phòng". Wrong art on 11/12 locations. | high | v57-shot `loop/gian-diep-reveal-local.png`, live-shot `/tmp/v58-gd/table-laptop.png`, code `GameApp.tsx` (all three uses of `CLOCHE_ART`)
- H4 | Round-end, laptop | Design: full player names/roles visible. Live: names/roles **truncate in the 2-col grid** — "VA (B…" and role "Gi…" (for "Gián điệp") at 1280px, 4 players. | high | live-shot `/tmp/v58-gd/roundend-laptop.png`

## HIGH — design errors (DO NOT COPY; live is correct)
- D1 | Results (round-end), phone + laptop | Design: **+2 for every local** ("Hải/Mít/Na/Sóc +2, bắt đúng gián điệp"). Engine (`logic.ts:489-493`): only the accuser +2, other locals +1. Live verified +2/+1/+1. | high (design) | code `logic.ts:489-493`, live-shot `/tmp/v58-gd/roundend-phone.png`
- D2 | Results, phone + laptop | Design role names **"Phục vụ" and "Khách"** for Nhà hàng are not engine roles — engine roles are Đầu bếp, Bồi bàn, Thực khách, Quản lý, Thu ngân, Người giao hàng, Rửa bát (`logic.ts`). Live shows Bồi bàn / Quản lý / Thu ngân. | high (design) | code `logic.ts` LOCATIONS[Nhà hàng]
- D3 | Question grid, phone + laptop | Design location tiles include **Tàu ngầm, Ngân hàng, Trạm vũ trụ** — none exist in the engine. Engine 12: Bãi biển, Bệnh viện, Trường học, Nhà hàng, Sân bay, Ga tàu, Rạp chiếu phim, Công viên, Siêu thị, Khách sạn, Văn phòng, Phòng tập gym. Live uses engine names. | high (design) | code `logic.ts` LOCATIONS
- D4 | Vote, laptop | Design hero text: **"Đa số phiếu sẽ bị lật thẻ"** (majority) — contradicts the engine's unanimous-vote rule (`logic.ts` header: "only a UNANIMOUS vote convicts") AND the phone vote design ("Cả nhóm phải đồng ý mới tố cáo được"). | high (design) | code `logic.ts:13-14`, design `Laptop-Ai-là-Gián-Điệp-Bỏ-phiếu.png` vs `Ai-là-Gián-Điệp-Bỏ-phiếu.png`
- D5 | Landing, laptop | Design footer: **"~15 phút"** — wrong for the default config (5 rounds × 8 min = 40 min + reveals). Live footer "~1 giờ" (`i18n.ts` `landingFoot`) is the honest one. | high (design) | code `logic.ts` DEFAULT_CONFIG `{roundMinutes: 8, roundsTotal: 5}`

## MEDIUM
- M1 | Reveal, laptop | Design: two-column (hero panel left + card right). Live: **narrow centred single column** (`max-w-md lg:max-w-lg mx-auto`, no `lg:grid`) — hero art panel missing on laptop. | medium | code `GameApp.tsx` roleReveal block
- M2 | Vote, laptop | Design: two-column (spy hero art left + vote panel right). Live: **same centred `max-w-md` overlay as phone** — no hero, no two-column layout on laptop. | medium | code `GameApp.tsx` vote overlay block, live-shot `/tmp/v58-gd/vote-phone.png`
- M3 | Question, phone | Design secret bar: "Nhà hàng · Đầu bếp / **Chạm giữ để ẩn thẻ**" + eye icon. Live secret bar always shows location + role, **no hold-to-hide, no eye icon**. | medium | design `Ai-là-Gián-Điệp-Vòng-hỏi.png`, code `GameApp.tsx` secret bar, live-shot `/tmp/v58-gd/table-phone.png`
- M4 | Landing, phone | Design: **art above text** (spy art top, then kicker/title/subtitle). Live: **text above art** (kicker/title/subtitle first, art below). Layout order swapped. | medium | design `Ai-là-Gián-Điệp-Trang-chủ.png`, live-shot `/tmp/v58-gd/landing-phone.png`
- M5 | Lobby, phone + laptop | Design player rows carry **"Sẵn sàng" / "Đang chờ" ready pills**. Engine has NO lobby ready state (ready exists only in `roleReveal`). DO-NOT-COPY — not a live mismatch to implement. | medium | design `Ai-là-Gián-Điệp-Phòng-chờ*.png`, code (no lobby ready in `logic.ts`/`GameApp.tsx`)
- M6 | Vote, phone + laptop | Design: **per-player vote counts** (Mít 1 phiếu, Bơ 3 phiếu, Na 0, Sóc 1) + red **"Chốt phiếu cho Bơ"** + **"Hủy, quay lại hỏi đáp"**. Engine vote is yes/no on ONE suspect (unanimous), counts are deliberately secret in live ("Vote counts stay secret", `GameApp.tsx`), and there is no cancel-vote. DO-NOT-COPY. | medium | design `Ai-là-Gián-Điệp-Bỏ-phiếu.png`, code `logic.ts:305` + `GameApp.tsx` vote overlay
- M7 | Reveal, phone + laptop | Design cards carry a **back arrow (‹)** top-left. Live has no back control on the reveal screen (only the TopBar "← Sảnh game" above the flow). DO-NOT-COPY a mid-reveal back arrow on a secret card. | medium | design `Ai-là-Gián-Điệp-Thẻ-*.png`, code `GameApp.tsx` roleReveal block

## LOW
- L1 | Landing, laptop | Design right panel heading **"Vào bàn nào!"** + subtitle "Tạo phòng và gửi mã cho bạn bè…" — absent in live (title lives on the hero instead). | low | design `Ai-là-Gián-Điệp-Laptop-trang-chủ.png`, live-shot `/tmp/v58-gd/landing-laptop.png`
- L2 | Landing, laptop | Live content ends 600/800 — **~200px empty below**; design fills the viewport. | low | live-shot `/tmp/v58-gd/landing-laptop.png`
- L3 | Landing, phone + laptop | Live "Cách chơi" is a **small text link under the form**; design laptop shows it as a top-right pill, design phone shows no how-to-play affordance at all. | low | live-shot `/tmp/v58-gd/landing-phone.png`
- L4 | Landing | Live primary buttons carry emoji prefixes (**🕵️ Tạo phòng mới, 🚪 Vào Phòng, 🔗 Chép link**); design buttons are clean text. | low | live-shots `/tmp/v58-gd/landing-*.png`
- L5 | Landing | Live divider reads **"HOẶC VÀO PHÒNG CỦA BẠN BÈ"**; design phone reads "HOẶC VÀO PHÒNG" (design laptop matches live). | low | design `Ai-là-Gián-Điệp-Trang-chủ.png`, `i18n.ts` `orJoinFriend`
- L6 | Lobby, phone | Live header **"🕵️ Ai là Gián Điệp? · Phòng chờ" wraps to 2 lines**; design header is "Phòng chờ" + subtitle "Ai là Gián Điệp? · 3–8 người". | low | live-shot `/tmp/v58-gd/lobby-phone.png`
- L7 | Lobby, phone | Design footnote **"Cần ít nhất 3 người. Ai cũng thấy thẻ của mình trên điện thoại riêng."** absent in live (live shows "5/8 · cần ít nhất 3" in the players header + the "need2" warning only when < 3). | low | design `Ai-là-Gián-Điệp-Phòng-chờ.png`, code `GameApp.tsx` lobby block
- L8 | Lobby, laptop | Design laptop lobby **omits the "Cài đặt ván" card entirely** (phone design has it); live correctly shows settings on both. Design-internal inconsistency. | low | design `Ai-là-Gián-Điệp-Phòng-chờ-laptop.png` vs `Ai-là-Gián-Điệp-Phòng-chờ.png`
- L9 | Lobby | Live shows bot UI (**🤖 BOT tags, "✖ Bỏ bot", "Thêm bot"**) which the design never draws; engine supports bots, so this is live-exceeds-design, not a defect. | low | live-shot `/tmp/v58-gd/lobby-phone.png`
- L10 | Reveal, phone + laptop | Live card label reads **"THẺ CỦA BẠN · Vòng n/t"**; design card label reads **"ĐỊA ĐIỂM · Ván n/t"**. | low | design `Ai-là-Gián-Điệp-Thẻ-địa-điểm.png`, live-shot `/tmp/v58-gd/reveal-local-phone.png`
- L11 | Reveal, phone + laptop | Live header is the dealer-starts line (**"VA là người chia bài, hỏi đầu tiên."**); design header is **"Thẻ bí mật của bạn / Đừng cho ai thấy màn hình"** — the "don't show anyone" warning is absent in live. | low | live-shot `/tmp/v58-gd/reveal-local-phone.png`, `i18n.ts` `dealerStarts`
- L12 | Reveal | Live button reads **"Đã xem xong — Sẵn sàng!"**; design reads "Đã xem, sẵn sàng". | low | live-shot `/tmp/v58-gd/reveal-local-phone.png`, `i18n.ts` `revealReady`
- L13 | Reveal, spy | Spy subtext **"Bạn không biết địa điểm. Nghe kỹ và đoán trước khi bị lộ."** renders dim (`#CCFBF1` on `#0F766E`) in the v57 shot — readable but low contrast. | low | v57-shot `loop/gian-diep-reveal-spy.png`
- L14 | Question, phone | Live shows **two timer pills** (round "8:00" + ask "30s"); design shows a single "05:42" pill. Extra info, not a defect. | low | live-shot `/tmp/v58-gd/table-phone.png`
- L15 | Question, phone | Live header names the asker (**"Đến lượt bạn hỏi!"** / "Đến lượt VC hỏi"); design header is generic "Đang hỏi đáp". | low | live-shot `/tmp/v58-gd/table-phone.png`
- L16 | Question, phone | Design phone screen has **no player tiles at all** (no way to pick whom to ask) while the laptop design does — design-internal gap; live has tiles on both. | low | design `Ai-là-Gián-Điệp-Vòng-hỏi.png` vs `Ai-là-Gián-Điệp-Vòng-hỏi-laptop.png`
- L17 | Question, phone + laptop | Live grid is **4 cols × 3 rows**; design phone is 3 cols × 4 rows (laptop design is 4 cols, matching live). | low | live-shot `/tmp/v58-gd/table-phone.png`
- L18 | Question | Live tile labels wrap to 2 lines (**"Rạp chiếu phim"**, **"Phòng tập gym"**); design uses short "Rạp phim" (same location, shorter label). | low | live-shot `/tmp/v58-gd/table-phone.png`
- L19 | Question, spy | Live spy secret bar reads **"BẠN LÀ GIÁN ĐIỆP — Đoán đúng: thắng ngay 4 điểm!"**; design spy bar reads "Bạn là Gián điệp / Gạch bớt địa điểm theo suy đoán". | low | live-shot v57 `loop/gian-diep-table.png`
- L20 | Vote, phone | Live timer pill is **teal-bordered "30s"**; design timer is **red-bordered "00:20"**. | low | live-shot `/tmp/v58-gd/vote-phone.png`
- L21 | Vote, phone | Design vote rows list **only 4 of 5 players** (accuser Hải missing); live lists the suspect + all voters. | low | design `Ai-là-Gián-Điệp-Bỏ-phiếu.png`, live-shot `/tmp/v58-gd/vote-phone.png`
- L22 | Vote, phone | Vote overlay has a **large empty middle gap** (rows end ~340px, buttons pinned at bottom) — same hollowness is in the design, cosmetic on both. | low | live-shot `/tmp/v58-gd/vote-phone.png`
- L23 | Round-end, phone + laptop | Live kicker reads **"HẾT VÒNG · Vòng n/t"**; design reads "KẾT THÚC VÁN 2". Live consistently uses "Vòng", design mixes "Ván"/"Vòng" ("Ván 2/5", "KẾT THÚC VÁN 2", "Vòng hỏi"). | low | live-shot `/tmp/v58-gd/roundend-phone.png`
- L24 | Round-end, phone | Design phone results **draws no next-round buttons at all** (frame ends at the last player row); live has them, but below the fold (see H1). | low | design `Ai-là-Gián-Điệp-Kết-quả.png`
- L25 | Round-end, laptop | Design laptop results **omits the location card** (phone design has it); live shows the location card on both. Design-internal inconsistency. | low | design `Ai-là-Gián-Điệp-Kết-quả-laptop.png` vs `Ai-là-Gián-Điệp-Kết-quả.png`

## Covered by the v58 diagnosis — NOT re-listed as a new finding
- Round-end shows **no reason line and no accuser name** ("Gián điệp đoán sai địa điểm — cả làng +1" / "Anhh tố cáo đúng Bot Chi — +2"). The diagnosis already specifies this as the ONLY GD fix; `i18n.ts` already has the reason strings (`reasonCaught`, `reasonGuessWrong`, `reasonTimeout`, …) but `GameApp.tsx` round-end never renders them and never names `roundResult.accuserId`. Scoring itself is correct (see above) — no scoring change.

## Not covered by the 15 design screens (could not audit vs design)
- Session-results screen (HẾT VÁN / rankings / "Chơi ván tiếp / Rời phòng") — no design PNG; v57 live shot fits one screen.
- Final phase ("HẾT GIỜ!" accuser rotation), accuse-confirm sheet, spy-guess sheet — no design PNGs; code paths exist and match the design's intent (spy "Đoán địa điểm" button, final-phase rotation chips).
- 8-player question table / 8-player round-end / 8-player vote — only 5-player table and 4-player round-end were driven live; 8-player round-end will overflow more than H1's +132px (1-col grid).
- Live browser on a real phone / real-player voice — not checked (headless only).

## Counts
- HIGH live defects: 4 (H1–H4) — round-end phone overflow, lobby 8p overflow, generic cloche art, laptop round-end truncation.
- HIGH design errors (do not copy): 5 (D1–D5) — all-locals +2, wrong role names, 3 fake locations, "đa số phiếu", "~15 phút".
- MEDIUM: 7 (M1–M7) — reveal/vote laptop not two-column, no hold-to-hide, landing order swap, lobby ready pills, vote-count model, reveal back arrow.
- LOW: 25 (L1–L25).
- Total: 41 items. Top fix priority: H1 (round-end phone scroll hides the next-round buttons), H2 (lobby 8p scroll hides "Bắt đầu ván"), H3 (cloche art on non-restaurant locations).
