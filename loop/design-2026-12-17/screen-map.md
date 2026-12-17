# Bản đồ màn thiết kế 2026-12-17 (2 bản Claude Design, 531 màn)

Nguồn: `p1/` (bản 1 "thiết kế lại", 345 màn) + `p2/` (bản 2 "phần 2", 186 màn).
Mỗi game có màn phone (`XX-*.dc.html`) + màn laptop (`Desktop-XX-*.dc.html`) tương ứng.
Hub có ở cả 2 bản — **lấy bản p2** (mới hơn, ghi "Sảnh (19 game)", featured Hanabi);
bản p1 cũ hơn. Live hiện có 22 game (thêm For Sale, Trio, No Thanks! sau khi thiết kế xong).

## Tiền tố → game

| Tiền tố | Game | Bản | Màn phone | Màn laptop | Ghi chú |
|---|---|---|---|---|---|
| Hub | Sảnh (hub) | p1 + p2 (lấy p2) | Hub-Home-fon2 | Desktop-Hub-w99t | featured = game mới nhất lúc thiết kế (Hanabi) |
| Avatar | Chọn avatar | p1 | Avatar-Pick | Desktop-Avatar-Pick | |
| Join | Vào phòng qua link mời | p1 | Join-Invite, Join-Invite-Error | Desktop-Join-Invite | thiết kế vẽ tên host + chồng avatar — transport không có presence peek, không dựng được |
| (không tiền tố) | Chuột Phô Mai | p1 | Main, Lobby, Role, Night, Recruit, Day, Vote, Results | Desktop-Home/Lobby/Role/Night/Recruit/Day/Vote/Results | |
| Uno | Uno | p1 | Uno-Home/Lobby/Table/Color/Results (hậu tố hash) | Desktop-Uno-* | |
| MaSoi | Ma Sói | p1 | MaSoi-Home/Lobby/Role/Night/Witch/Day/Vote/Results/Roles | Desktop-MaSoi-* | |
| Meo | Mèo Nổ | p1 | Meo-Home/Lobby/Table/Nope/Explode/Insert/Future/Results/Guide | Desktop-Meo-* | thiết kế ghi "Không!" — tên lá đúng là NOPE cả VI/EN |
| LL | Love Letter | p1 | LL-Home/Lobby/Table/Guess/Results/Guide | Desktop-LL-* | |
| SP | **Ai là Gián Điệp?** (Spyfall) | p1 | SP-Home/Lobby/Role/Spy/Round/SpyRound/Vote/Results | Desktop-SP-* | |
| CP | Coup | p1 | CP-Home/Lobby/Table/Respond/Block/Reveal/Lose/Results/Guide/Exchange/Target | Desktop-CP-* | |
| SG | Sushi Go! | p1 | SG-Home/Lobby/Pick/Chopsticks/Wait/RoundEnd/Results/Guide | Desktop-SG-* | |
| SB | Saboteur | p1 | SB-Home/Lobby/Role/Role-Sab/Table/Place/Break/Map/Reveal/GoldPick/RoundEnd/Results/Guide | Desktop-SB-* | |
| TR | The Resistance | p1 | TR-Home/Lobby/Role/Role-Spy/Table/Pick/Vote/VoteReveal/Mission/Mission-Spy/MissionResult/Results/Guide | Desktop-TR-* | không có màn Avalon riêng trong thiết kế |
| WL | Wavelength | p1 | WL-Home/Lobby/Lobby-Coop/Psychic/Wait/Silent/Guess/LR/Reveal/Coop/Reveal-Coop/Results/Results-Coop/Guide | Desktop-WL-* | |
| CN | Codenames | p1 | CN-Home/Lobby/Clue-Spy/Clue-Wait/Guess/Guess-Spy/Wait-Other/Assassin/Results/Guide | Desktop-CN-* | thay thế bản thiết kế Codenames riêng 2026-12-07 |
| SK | Skull | p1 | SK-Home/Lobby/Lobby-Solo/Ante/Ante-Wait/Place/Place-Must/Place-Wait/Bid/Bid-Turn/Bid-Wait/Flip/Flip-Wait/Lose/Win/Fail/Lost/Elim/Results/Guide | Desktop-SK-* | |
| JO | Just One | p1 | JO-Home/Lobby/Pick/Pick-Wait/Clue/Clue2/Clue-Err/Clue-Sent/Eyes/Compare/Guess/Guess-Wait/Correct/Wrong/Pass/Cancelled/Results/Guide | Desktop-JO-* | |
| PG | **Poker Gián** (Cockroach Poker) | p1 | PG-Home/Lobby/Lobby-Solo/Offer/Offer-Target/Offer-Claim/Offer-Wait/Decide/Must/Decide-Wait/Pass/Pass-Wait/Reveal-Right/Reveal-Wrong/Results/Results-Empty/Guide | Desktop-PG-* | |
| DX | Dixit | p2 | DX-Home/Lobby/Lobby-Solo/Clue/Clue-Wait/Submit/Submit2/Submit-Done/Submit-Wait/Vote/Vote-Done/Vote-Story/Reveal/Reveal-All/Results/Results-Tie/Guide | Desktop-DX-* | |
| NM | 6 Nimmt! | p2 | NM-Home/Lobby/Lobby-Solo/Choose/Choose-Sel/Choose-Wait/Resolve/Choose-Row/Choose-Row-Wait/Sixth/Took-Low/Round/Results/Results-Tie/Results-33/Guide | Desktop-NM-* | |
| SH | Secret Hitler | p2 | SH-Home/Lobby/Lobby-Solo/Role-*/Nominate*/Vote*/Chaos/President-Discard*/Chancellor-Discard*/Enacted-*/Veto-*/Investigate*/Special/Peek/Execute*/Executed/Power-Wait/Results-*/Guide | Desktop-SH-* | có màn veto hỏi/đáp — nút veto chưa từng được bấm kiểm chứng ở live |
| HN | Hanabi | p2 | HN-Home/Lobby/Lobby-Solo/Turn/Turn-Select/Play-Confirm/Discard-Confirm/Discard-Full/Clue-Target/Clue-Pick/Clue-None/Wait/Final/Ev-*/Results/Results-Win/Results-Boom/Guide | Desktop-HN-* | |

## Game KHÔNG có thiết kế

- **For Sale** (game 20), **Trio** (game 21), **No Thanks!** (game 22) — ra sau khi thiết kế xong.
  Áp dụng ngôn ngữ thiết kế chung (tile hub, landing/lobby/bàn/kết quả theo mẫu game cùng loại) khi tới đợt của chúng.
- Avalon (mode của The Resistance) không có màn riêng; dùng ngôn ngữ TR + màn hiện tại.

## Lưu ý chung khi áp dụng (mọi đợt)

- Nguyên tắc Hải Anh thắng thiết kế: hiệu ứng thay chữ, một màn hình không scroll
  (phone + laptop + 800×600 + zoom 125% + bàn đông nhất), lá to rõ, viền vàng thở + mũi tên
  cho lượt tới, tick xanh khi xong, hiệu ứng chính ≤600ms, **không panel Diễn biến**
  (thiết kế desktop có vẽ Diễn biến ở vài game — từ chối), glyph SVG không emoji.
- Không sao chép số liệu sai từ thiết kế (vd tile Love Letter ghi 2–4, live đúng 2–6;
  đếm tên 12 ký tự ở Join, live 20). Không dựng UI giả: nút "+ Bot" ở game không có bot
  (Codenames, Just One), tên host/chồng avatar ở Join (không có presence peek).
- Màn thiết kế phone 390×844, desktop 1440×900; hub là màn duyệt nên scroll nhẹ được
  (thiết kế hub desktop cũng dài 1490px ở 19 game).
