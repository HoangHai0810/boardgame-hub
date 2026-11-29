# v58 audit — Hub (Sảnh Board Game), READ-ONLY

- Build audited: live v57 served from `client/dist` at http://127.0.0.1:4173/ (bundle `index-CUTOdBgk.js`, matches stated v57 commit 9068c283).
- Design source: `loop/design-v58/ma-soi/Sảnh-Board-Game-Laptop.png` (1280×800) and `loop/design-v58/ma-soi/Sảnh-Board-Game-Chọn-game.png` (390×844).
- Live shots: `/tmp/v58-hub-live-laptop.png`, `/tmp/v58-hub-live-phone.png` (script `/tmp/hub-shot.mjs`, `/tmp/hub-measure.mjs`).
- Fit measured with inner container `.max-w-3xl` `getBoundingClientRect().bottom` (never `documentElement.scrollHeight`).
- Rule applied: any design element the engine lacks / that conflicts with Hải Anh's standing rules is flagged DO-NOT-COPY, never a mismatch to implement.
- Counts: HIGH 4 · MEDIUM 4 · LOW 5 · DO-NOT-COPY 2 · MATCHES 3. Items already specified in `v58-diagnosis.md` are marked "covered by diagnosis" and are NOT presented as new findings.

## HIGH

1. [laptop · scroll] Live inner bottom 990/800px — row 2 of 4 cards is cut off mid-banner, ~190px overflow, scroll required. Design laptop PNG itself is also cut at 800 (row 2 truncated mid-banner), so a literal copy of the design does NOT fit either; fit needs the diagnosis shrink (banner 180→~120px + compact header) beyond what the design PNG shows. — covered by diagnosis. Evidence: live-shot laptop + measure (grid 224→990).
2. [phone · scroll] Live inner bottom 2427/844px — 8 full-width rows, cards 253–273px each, only ~1.5 cards visible without scrolling. The phone design PNG itself also overflows 844 (only ~2.5 cards visible), so the design phone layout cannot be the fit target either. — covered by diagnosis (compact 2-column tiles). Evidence: live-shot phone + measure (grid 212→2427).
3. [phone · header overflow / visible defect] NEW — the VI/EN language toggle is pushed off-screen on 390px: toggle right edge = 441px (viewport 390), EN button cut to an amber sliver at the right edge, effectively unusable. Cause: header row holds the 3-line wrapped title ("Sảnh / Board / Game") + the wide avatar pill ("Chọn avatar của bạn") + the toggle; the pill text squeezes the toggle out. Not in diagnosis. Evidence: live-shot phone (amber sliver at right edge) + measure (langToggleRight 441, docScrollW stays 390 so there is no horizontal scroll to reach it — it is clipped, not scrollable-to).
4. [laptop · design source does not fit] The laptop design PNG (1280×800) shows row 2 cut mid-banner — the design as rendered is not a one-screen layout. Any worker copying the design PNG literally (banner ~170px, hero title + subtitle, 4-col grid) will reproduce the scroll. Fit is only achievable via the diagnosis direction (drop kicker/subtitle, banner ~120px, tighter card text), which goes beyond the design PNG. Evidence: design PNG itself (row 2 truncated at y=800).

## MEDIUM

5. [both · header text overload] Live header+hero word count: laptop 30 words (title "Sảnh Board Game" 3 + avatar pill "Chọn avatar của bạn" 4 + kicker 6 + "Chọn game nào?" 3 + subtitle 14), phone 34 words (subtitle 18). Design laptop has 20 words — it has NO kicker line and NO avatar-name text (bare avatar circle). Live adds the kicker on laptop (design laptop omits it) and the avatar pill text on both. — covered by diagnosis (one-row header: logo + avatar/lang, drop kicker + subtitle). Evidence: live-shot both + i18n.ts:6–9,40.
6. [phone · header title wraps to 3 lines] Live "Sảnh / Board / Game" stacks 3 lines (header height 76px, bottom 88); design phone shows it on 2 lines. Caused by the avatar pill text narrowing the title space (same root cause as #3). Evidence: live-shot phone + measure (headerH 76 phone vs 48 laptop).
7. [laptop · card banner 180px] Live banner `h-[180px]` (Hub.tsx, grid card banner) vs design laptop banner ~170px — nearly matching the design, but both exceed the fit budget; the fix target is ~120px per diagnosis, i.e. the mismatch is against fit, not against the design PNG. — covered by diagnosis. Evidence: code (Hub.tsx banner div) + live-shot laptop.
8. [phone · card layout matches design but produces the scroll] Live phone cards match the phone design layout exactly (96px art thumb + name + 2-line tag + 3 outline chips + "▶ Chơi ngay" amber button; CT/MS tag text identical to design). That layout is precisely what yields 2427px — matching the design here is the bug, not the goal. The phone design is superseded by the diagnosis direction (compact 2-col tiles: art + name + players·minutes, no long tag, no "Chơi ngay" button). — covered by diagnosis. Evidence: live-shot phone vs design phone PNG + Hub.tsx mobile card block.

## LOW

9. [laptop · Uno tag text] Design: "Đánh hết bài trước, nhớ hô UNO khi còn một lá." Live tagWide: "Đánh hết bài trước, nhớ hô UNO." — missing "khi còn một lá". Evidence: code (i18n.ts unoTag/tagWide) vs design laptop PNG.
10. [laptop · Mèo Nổ tag wording] Design: "Bốc bài lần lượt, né mèo nổ. Ai nổ mà không có bom gỡ thì bị loại." Live tagWide: "Bốc bài lần lượt. Ai bốc trúng mèo nổ mà không có bom gỡ thì bị loại." — same meaning, different wording. Evidence: code (i18n.ts meoTagWide) vs design laptop PNG.
11. [laptop · Coup banner art] Design row 2 shows a large gold crown + coins on purple rays; live shows a smaller crown + dark card motif on a dark background. Below the fold in both the design PNG and the live shot, so only partially verifiable. Evidence: live-shot laptop (row 2, 3rd card, cut off) vs design laptop PNG (row 2, 3rd card, cut off).
12. [laptop · avatar pill text vs design] Design laptop header shows a bare avatar circle (no name text); live shows the pill with "Chọn avatar của bạn" (4 words) — extra text vs design, and it contributes to header crowding. Evidence: live-shot laptop vs design laptop PNG + Hub.tsx header (~line 180–186).
13. [phone · "Có voice" chip] Live phone cards show the "🎧 Có voice" chip (3rd chip) exactly as the phone design does — consistent with design, but it is a third chip the diagnosis's compact tile drops. Listed low because it disappears with the prescribed tile redesign, not as a standalone fix. — covered by diagnosis. Evidence: live-shot phone vs design phone PNG.

## DO-NOT-COPY (design elements that must NOT be implemented)

- DNC-1. "ĐANG MỞ" pill on every laptop design card (top-right of each banner). Live correctly has none. It is the exact repeated identical label Hải Anh ordered removed (2026-11-28: identical label on every tile = noise). Do not add it.
- DNC-2. "ĐANG CHƠI ĐƯỢC" pill on every phone design card (under each game name). Same repeated-label rule; live correctly has none. Do not add it.
- (Note) The phone design's full-width card rows + long tags + "▶ Chơi ngay" buttons and the laptop design's title + subtitle hero are reference only; both are superseded by Hải Anh's minimal-text / one-screen order as specified in v58-diagnosis.md. Do not treat "matches design" as "correct" for these.

## MATCHES (design vs live, verified — no action)

- M-1. Laptop card tags CT + MS match the design word-for-word (CT wide: "Một con chuột đã ăn trộm phô mai. Đêm xuống, tìm ra kẻ gian trước khi trời sáng."; MS wide: "Sói ẩn trong làng. Ban đêm chúng săn mồi, ban ngày cả làng bỏ phiếu loại."). Evidence: i18n.ts:12,15 vs design laptop PNG.
- M-2. Laptop banner art CT / MS / Uno / Mèo Nổ matches the design (mouse+cheese, wolf+moon, Uno fan with +4, black bomb-cat on red rays); phone art thumbs match the phone design. Evidence: live-shot laptop vs design laptop PNG.
- M-3. Phone card tags CT + MS match the phone design word-for-word (CT: "Một con chuột lén trộm phô mai lúc nửa đêm. Cả bàn phải tìm ra nó."; MS: "Tìm sói đang trà trộn giữa làng trước khi trời sáng."). Evidence: i18n.ts:11,14 vs design phone PNG.

## COULD NOT CHECK

- Row-2 laptop card tags (Gián Điệp / Love Letter / Coup / Sushi Go!): the design laptop PNG cuts row 2 off below the fold, so there is no design text to compare live tagWide against.
- EN locale rendering: only VI was screenshotted; EN header/hero/tag strings (i18n.ts:50–53) were read in code only, not rendered.
- Coup banner art in full: below the fold in both the design PNG and the live shot (see LOW #11).
- Git commit of the served dist could not be confirmed from the repo (no git output in `~/workspace/cheese-thief-game`); build identity rests on the bundle name `index-CUTOdBgk.js`, which matches the stated v57 build.
- No code was edited (read-only audit). Live shots and measure scripts are in /tmp, not in the repo.
