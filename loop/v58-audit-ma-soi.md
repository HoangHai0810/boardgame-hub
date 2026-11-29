# v58 audit — Ma Sói (ma-soi) — READ-ONLY, live build v57 (commit 9068c283)

- Scope: 14 design screens in `loop/design-v58/ma-soi/*.png` (the 2 `Sảnh-Board-Game*` PNGs are the new HUB design — NOT audited here, hub auditor covers them).
- Live: `http://127.0.0.1:4173/?game=ma-soi`, dist server. Fresh screenshots: `/tmp/v58-audit-ms-*.png` (landing phone+laptop, lobby 12p phone+laptop, reveal, night-wolf 12p, day phone+laptop, vote, results). Older v57 captures used as secondary evidence: `loop/hunt-v57/masoi-*.png`, `loop/v57-sweep/ma-soi-*.png`.
- Method: headless playwright-core + local aedes broker (`?broker=ws://127.0.0.1:900x`), host + 5–11 bots. Fit measured by inner container `#root > div > div` `getBoundingClientRect().bottom` vs viewport (never `scrollHeight`).
- Palette verified matching: navy `#15122B`, cream `#FFF3CF`, amber `#F5B02E`, text `#2B2016`, red `#C23B32`, role colours wolf `#C23B32` / seer `#2E7CD6` / guardian `#0E7C6B` / witch `#7C4DBD` / hunter `#B45309`.
- Role counts verified matching design: 8p = Sói ×2, Tiên tri ×1, Bảo vệ ×1, Phù thủy ×1, Dân làng ×3; 6p = 2/1/1/2; 12p = Sói ×3, Tiên tri ×1, Bảo vệ ×1, Phù thủy ×1, Thợ săn ×1, Dân làng ×5 (`games/ma-soi/logic.ts` `defaultRoleConfig`/`roleTable`).

## Fit table (inner-container bottom vs viewport; negative = fits)

| Screen | Phone 390×844 | Laptop 1280×800 |
|---|---|---|
| Landing | 796 (−48) PASS | 436 (−364) PASS but huge empty gap — covered by diagnosis, see C1 |
| Lobby 12p | **857 (+13) FAIL** — scrolls, "Rời phòng" half-cut | 654 (−146) PASS |
| Nhận vai (reveal) | 695–797 PASS | not measured |
| Đêm — sói chọn mồi, 12p | 777 (−67) PASS | not measured |
| Đêm — sleeping (non-actor) | 455 PASS | not measured |
| Trời sáng (day) | 744 (−100) PASS | 627 (−173) PASS |
| Bỏ phiếu (dead spectator, 6p) | 659 (−185) PASS | not measured |
| Kết quả | 732 (−112) PASS | v57-shot fits (content ends ~500/800) |

## Mismatches (one line each: screen | design vs live | severity | evidence)

- H1 | Lobby phone 12p | live scrolls +13px, "Rời phòng" button half-cut at bottom edge (innerBottom 857/844) — design 8p lobby fits fully | high | live-shot `/tmp/v58-audit-ms-lobby-12p-phone.png` + probe fit log
- H2 | Các lá vai (role deck) | design has a full screen "BỘ VAI / Các lá vai trong làng" (Sói + Dân làng cards, scrollable deck); live has NO such screen anywhere (no route, no i18n key, zero grep hits for deck/Các lá vai) — only the text tutorial in HelpModal and your own RoleCard on reveal | high | code grep `GameApp.tsx`+`i18n.ts` + design PNG `Ma-Sói-Các-lá-vai.png`
- H3 | Bỏ phiếu phone | design grid is 2 columns; live grid is 3 columns (`grid-cols-3`), cards cramped, status "Đang suy nghĩ…" wraps to 2 lines ("Đang suy / nghĩ…") | high | live-shot `/tmp/v58-audit-ms-vote-phone.png` vs design `Ma-Sói-Bỏ-phiếu.png`
- M1 | ALL in-game screens (systematic) | design has NO TopBar and NO back link on any screen (lobby/night/day/vote/results/reveal); live adds a TopBar row (logo + voice/mic/speaker/?/lang, ~56px) + "← Sảnh game" link on every joined screen — eats vertical space on all of them and contributes to H1 | medium | live-shots all phases + code `TopBar` in `platform/ui.tsx`, `GameApp.tsx`
- M2 | Landing laptop | design has heading "Vào bàn nào!" + subtitle "Tạo phòng và gửi mã cho bạn bè hoặc nhập mã để vào."; live laptop has neither (form starts directly with "TÊN CỦA BẠN") | medium | live-shot `/tmp/v58-audit-ms-landing-laptop.png` vs design `Ma-Sói-Laptop-trang-chủ.png` — NOTE: v57 deliberately removed this heading (see diagnosis re stale screenshot); design v58 re-adds it, so this needs a PM call, not a blind re-add
- M3 | Landing laptop + phone ("Cách chơi") | design laptop has a "Cách chơi" button top-right and design phone has NO Cách chơi link; live has NO top-right button on laptop and DOES show a "Cách chơi" link at the bottom of the form on both | medium | live-shots landing phone+laptop vs both design landings
- M4 | Lobby phone | design shows discussion-time selector 1:00/2:00/3:00 openly under the role pills; live phone hides it inside the collapsed "⚙️ Cài đặt vai" section (host must tap ▸) and non-hosts never see it (laptop live shows it openly, matching laptop design) | medium | live-shot lobby-12p-phone + code `RoleSettings collapsible` in `GameApp.tsx`
- M5 | Đêm phone (sói) | design phone has NO "Chốt lựa chọn" confirm button (pick = done: "Bạn đã chọn Lan" only); live phone requires an extra tap on "Chốt lựa chọn" — laptop design DOES have the confirm button, so the design itself is inconsistent phone-vs-laptop | medium | live-shot `/tmp/v58-audit-ms-night-phone.png` vs design `Ma-Sói-Đêm-sói-chọn-mồi.png` + `Ma-Sói-Đêm-laptop.png`
- M6 | Nhận vai | design reveal is clean (kicker + subtitle + card + button + dots + host link); live adds the secret bar ABOVE the card, showing your role in plain text ("BÍ MẬT Vai: BẢO VỆ") — redundant with the card it is supposed to hide behind ("Che màn hình lại") | medium | live-shot `/tmp/v58-audit-ms-reveal2-phone.png` + code `secretBar` in `GameApp.tsx`
- M7 | Kết quả | design host button reads "Chơi lại"; live host button reads "Về Phòng Chờ" (i18n has an unused `playAgain: 'Chơi Lại'`; code uses `backLobby`) | medium | live-shot `/tmp/v58-audit-ms-results-phone.png` + `i18n.ts` vs design `Ma-Sói-Kết-quả-laptop.png`
- M8 | Đêm phone 12p (fit, fragile) | fresh probe FITS (−67px) but the v57 hunt capture `masoi-night-12p-phone.png` shows the same screen overflowing ("Không ăn ai đêm nay" cut at bottom edge) — that capture predates the mate-line `truncate` compaction; margin is thin and depends on prompt/mate-line wrapping, re-verify if those lines change | medium | live-shot `/tmp/v58-audit-ms-night-phone.png` (fits) vs v57-shot `loop/hunt-v57/masoi-night-12p-phone.png` (overflows)
- L1 | Landing phone | design cream form is flush to the bottom edge; live cream ends at 796/844 leaving a 49px navy strip below | low | live-shot landing-phone + landfit probe (contentBottom 796)
- L2 | Landing phone | design code field shows value "K7QX2"; live placeholder "MÃ PHÒNG (VD: K7QX2)" truncates to "MÃ PHÒNG (VD: K7Q…" beside the join button | low | live-shot landing-phone
- L3 | Landing phone | MoonVillage art smaller than design on phone too (moon ~150px vs design ~170px, wolf face smaller, village houses shorter) — laptop instance of the same art is covered by diagnosis (C1); phone instance is smaller | low | live-shot landing-phone vs design `Ma-Sói-Trang-chủ.png`
- L4 | Nhận vai + Các lá vai | design role-card header icon is per-role (eye for Tiên tri, moon for Sói); live `RoleCard` header icon is a generic "◉" for every role | low | code `RoleCard` in `platform/GameCard.tsx` vs design PNGs
- L5 | Các lá vai (art) | design Sói is a GREY wolf face close-up; live `role-wolf.webp` is a WHITE full-body wolf (subject wolf+moon+mountains matches, colour does not); Tiên tri art matches well (owl + crystal ball) and Dân làng matches well (bunny + straw hat + village) | low | `client/public/art/role-*.webp` vs design `Ma-Sói-Các-lá-vai.png`
- L6 | Lobby role pills | design Dân làng pill uses a house icon; live pill uses 🧑 (`ROLE_EMOJI.villager`) | low | code `ROLE_EMOJI` + live lobby shots vs design lobby PNGs
- L7 | Đêm — Phù thủy (code-compared only) | design save button "♡ Cứu người này (còn 1 lọ)" and kill label "🧪 Dùng thuốc độc giết một người"; live uses "💚 Cứu người này (còn 1 lọ)" and "☠️ Dùng thuốc độc giết một người" — emoji differs, wording identical | low | code `i18n.ts` `witchSaveBtn`/`witchKillBtn` vs design `Ma-Sói-Đêm-Phù-thủy.png`
- L8 | Trời sáng laptop (chat) | design chat input placeholder "Nói gì đó..."; live placeholder "Nhập tin nhắn…" | low | code `i18n.ts` `chatPh` vs design `Ma-Sói-Trời-sáng-laptop.png`
- L9 | Trời sáng | design has no timeout line, no host skip link, no reaction row in the chat panel; live adds "Hết giờ: tự chuyển sang bỏ phiếu", host red link "Kết thúc thảo luận — bỏ phiếu", and a reaction emoji row (👀🐺😱🤔👍👎😂❓) above the chat input | low | live-shots day phone+laptop + code `chatAside` vs design day PNGs
- L10 | Bỏ phiếu | design has no timeout line and no post-vote confirmation line; live adds "Hết giờ: tự tính phiếu" and "Bạn đã bầu cho X. Đang chờ mọi người…" | low | live-shot vote-phone vs design `Ma-Sói-Bỏ-phiếu.png`
- L11 | Lobby | design shows neither "Thêm bot" nor "Rời phòng" (ends at "Bắt đầu ván chơi"); live shows both — functional extras that also contribute to the H1 overflow at 12p | low | live-shots lobby phone+laptop vs design lobby PNGs
- L12 | Lobby phone | design empty slots are blank dashed boxes; live shows "Đang chờ…" text in them (laptop design DOES show the text, so live matches laptop design) | low | live-shot lobby-12p-phone vs design `Ma-Sói-Phòng-chờ.png`
- L13 | Landing | typing a room code (≥4 chars) HIDES the amber "Tạo phòng" button in live (join becomes primary); design always shows both actions | low | code `joinMode` in `GameApp.tsx` vs design landing PNGs
- L14 | Nhận vai (host link style) | design "Vào đêm ngay (chủ phòng)" is a plain underlined link; live renders it as a dark pill button | low | live-shot reveal2-phone vs design `Ma-Sói-Nhận-vai.png`
- L15 | Lobby phone <6 players | "Cần ít nhất 6 người để bắt đầu" caption is laptop-only (`hidden lg:block`); phone relies on the header "n/12 · cần ít nhất 6" | low | code `need6` in `GameApp.tsx`

## Matches worth recording (design = live, no action)

- Landing phone: kicker, title, subtitle, MoonVillage placement, name input, amber "🌙 Tạo phòng", divider "HOẶC VÀO PHÒNG CỦA BẠN BÈ", code + dark "🚪 Vào phòng", footer line, back button, VI/EN toggle — all match.
- Lobby: dark code bar + tiles + amber "🔗 Chép link" (phone), bare code tiles top-right (laptop), host amber card + 👑, empty dashed slots, coloured role pills (laptop), "Cài đặt vai" toggles (Sói 2/3, Phù thủy, Thợ săn), discussion 1:00/2:00/3:00 with 2:00 amber, amber "▶ Bắt đầu ván chơi" — all match.
- Nhận vai: kicker "VAI BÍ MẬT CỦA BẠN", subtitle, RoleCard structure (title + faction + art + ability box + inverted footer title), amber "✓ Đã xem vai — Sẵn sàng!" button, ready dots + "n/m người đã sẵn sàng", host "Vào đêm ngay" — match (except M6/L14).
- Đêm sói: secret pill ("BÍ MẬT Vai: Sói / Đồng bọn: …"), phase tabs with current filled in role colour, prompt, mate-picking line ("Na (đồng bọn) đang chọn: Lan"), pick grid with selected pink/red ring + "đã chọn", "Bạn đã chọn X", "Không ăn ai đêm nay", timeout note, wolf-chat panel on laptop ("Chat riêng của sói" + input "Nhắn cho đồng bọn…" + amber send) — match.
- Đêm phù thủy (code): victim banner ("Đêm nay sói tấn công" + dead-state avatar + name), green save button, poison grid (self excluded), potion counts in secret bar — match (except L7).
- Trời sáng: sun icon + "Trời sáng · Ngày N" + "Cả làng thảo luận", timer, death card titled "Sáng nay, người ta phát hiện:" (names ONLY in live — see D1), "Thảo luận! Ai là sói?" grid with dead greyed + strikethrough, chat preview bar with unread badge, dark "✓ Xong rồi — bỏ phiếu ngay!" + "n/m muốn bỏ phiếu ngay" — match.
- Bỏ phiếu: wolf icon + "Bỏ phiếu loại sói", "n/m người còn sống đã bỏ phiếu", timer, hint box text, per-player status ("Đã bỏ phiếu" / "Đang suy nghĩ…" / self "Bạn — không tự bầu được"), green ✓ badge on voted players (settled 2026-11-25 rule — live satisfies it), footer tie note — match (except H3/L10).
- Kết quả: kicker "KẾT QUẢ", "Dân làng thắng! / Sói thắng!" + subtitle, player rows (wolf pink, dead grey + strikethrough, alive cream) with role labels, "Số ván thắng cả buổi" card, "Thành tích của bạn / n thắng · n thua / Bạn là …" pink card, "📣 Chia sẻ kết quả" button — match (except M7).
- Vote/dead states: dead players see "Bạn đã chết — chỉ xem thôi." and cannot vote; night death card lists names only (no role/cause) — live is CORRECT per settled rules (see D1/D2).

## DO-NOT-COPY — design errors (live is correct; do NOT "fix" live to match design)

- D1 | Trời sáng | design death card reveals role AND cause ("Lan · Dân làng / bị sói ăn thịt", "Cải · Tiên tri / bị hạ độc") — contradicts the settled Ma Sói rule (2026-11-25): morning lists the dead by name ONLY, no cause, role stays secret until results. Live correctly shows names only. | design `Ma-Sói-Trời-sáng.png` + `Ma-Sói-Trời-sáng-laptop.png`
- D2 | Đêm (sói) | design dead tile reveals the dead player's role ("Tếp / Dân làng" under a struck-through name) — same rule violation as D1. Live dead tiles show name only. | design `Ma-Sói-Đêm-laptop.png` + `Ma-Sói-Đêm-sói-chọn-mồi.png`
- D3 | Lobby | design room code is "K7M2" (4 chars) on laptop but "K7QX2" (5 chars) on phone — inconsistent; live uses 5-char codes everywhere. | design `Ma-Sói-Phòng-chờ-laptop.png` vs `Ma-Sói-Phòng-chờ.png`
- D4 | Kết quả phone | design phone has NO "Chia sẻ kết quả" / "Chơi lại" buttons while laptop design has both — design inconsistency; live phone HAS both buttons (live exceeds design here). | design `Ma-Sói-Kết-quả.png` vs `Ma-Sói-Kết-quả-laptop.png`
- D5 | Đêm phone | design phone has NO "Chốt lựa chọn" button and NO wolf-chat UI, while laptop design has both — design inconsistency (see M5). | design `Ma-Sói-Đêm-sói-chọn-mồi.png` vs `Ma-Sói-Đêm-laptop.png`
- D6 | Các lá vai | the deck screen is inherently scrollable in design (cards stack past the fold) — the one-screen-no-scroll rule cannot apply literally to a card list; if H2 is implemented it needs its own scroll treatment, not a fit fix. | design `Ma-Sói-Các-lá-vai.png`

## Covered by diagnosis (already specified — NOT re-listed as new findings)

- C1 | Landing laptop | MoonVillage art small (width=390 fixed) with a large empty navy gap below (fresh measure: content ends 436/800, 364px gap) — already specified in `v58-diagnosis.md`.
- C2 | Hải Anh's screenshot was a STALE pre-v57 build ("Vào bàn nào!" heading) — audit was done against the current v57 build + design files, not that screenshot. (Note: design v58 laptop DOES re-add the heading — see M2, which needs a PM call.)

## Could not check

- Witch / seer / guardian / hunter night screens LIVE (host drew wolf once and guardian once; only wolf-pick + sleeping screens were captured live; witch compared against design from code only; seer/guardian/hunter have NO design screens at all).
- Bỏ phiếu as an ALIVE voter (probe host died night 1 both runs, so the vote screen was captured as dead spectator only; alive-voter layout follows the same `vote` grid code, 3-col — H3 stands on code + dead-spectator shot).
- EN strings against design (design files are VI only; EN presence checked in `i18n.ts` only).
- Voice chat (headless, no mic) and real multi-device play (bots only).
- The `verify-ma-soi.mjs` full-game script was NOT run (not required; the two custom probes covered landing/lobby/reveal/night/day/vote/results live).
