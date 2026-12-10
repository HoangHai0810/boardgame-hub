// Dixit — the v1 picture deck (48 cards, AI-painted watercolour art in
// client/public/art/dixit/dixit-NN.webp). The official box has 84 cards;
// v1 ships 48 and reshuffles the discard pile when the draw pile runs
// short, exactly as the Libellud 2021 Refresh rulebook allows, so a
// 48-card deck still plays full games to 30 points at any player count.
//
// Tags are the bots' way of "seeing" a picture: a human looks at the
// art and invents a clue; a bot matches clue words against the tags of
// the cards it can see. Tags are NEVER shown to human players. A tag
// list is deliberately short (3–5 words) and concrete, so a bot clue
// ("whale") is a real word a human could also have said.
export interface DixitCard {
  id: string;
  tagsVi: string[];
  tagsEn: string[];
}

export const CARDS: DixitCard[] = [
  { id: 'dixit-01', tagsVi: ['cá voi', 'đèn lồng', 'trăng', 'thang', 'mơ'], tagsEn: ['whale', 'lantern', 'moon', 'ladder', 'dream'] },
  { id: 'dixit-02', tagsVi: ['ốc sên', 'nhà', 'sao', 'sông'], tagsEn: ['snail', 'house', 'stars', 'river'] },
  { id: 'dixit-03', tagsVi: ['câu cá', 'mây', 'mái nhà', 'cần câu'], tagsEn: ['fishing', 'clouds', 'rooftop', 'rod'] },
  { id: 'dixit-04', tagsVi: ['sách', 'chim', 'thư viện', 'bay'], tagsEn: ['books', 'birds', 'library', 'flying'] },
  { id: 'dixit-05', tagsVi: ['ấm trà', 'sông', 'đường', 'trà'], tagsEn: ['teapot', 'river', 'road', 'tea'] },
  { id: 'dixit-06', tagsVi: ['mèo', 'chìa khóa', 'vương miện'], tagsEn: ['cat', 'keys', 'crown'] },
  { id: 'dixit-07', tagsVi: ['cây', 'rễ', 'đèn', 'trời'], tagsEn: ['tree', 'roots', 'lantern', 'sky'] },
  { id: 'dixit-08', tagsVi: ['tàu', 'bướm', 'đồng hồ', 'sa mạc'], tagsEn: ['train', 'butterfly', 'clock', 'desert'] },
  { id: 'dixit-09', tagsVi: ['nàng tiên cá', 'lá', 'bồn tắm', 'biển'], tagsEn: ['mermaid', 'leaves', 'bathtub', 'sea'] },
  { id: 'dixit-10', tagsVi: ['cờ vua', 'người', 'bàn cờ'], tagsEn: ['chess', 'people', 'board'] },
  { id: 'dixit-11', tagsVi: ['hải đăng', 'nhạc', 'ánh sáng'], tagsEn: ['lighthouse', 'music', 'light'] },
  { id: 'dixit-12', tagsVi: ['ô', 'mưa', 'vườn', 'hoa'], tagsEn: ['umbrella', 'rain', 'garden', 'flowers'] },
  { id: 'dixit-13', tagsVi: ['gấu', 'đan', 'bầu trời', 'sao'], tagsEn: ['bear', 'knitting', 'sky', 'stars'] },
  { id: 'dixit-14', tagsVi: ['cửa', 'biển', 'lúa', 'đồng'], tagsEn: ['door', 'sea', 'wheat', 'field'] },
  { id: 'dixit-15', tagsVi: ['hạc giấy', 'thành phố', 'tách trà'], tagsEn: ['paper crane', 'city', 'teacup'] },
  { id: 'dixit-16', tagsVi: ['gương', 'rừng', 'sa mạc'], tagsEn: ['mirror', 'forest', 'desert'] },
  { id: 'dixit-17', tagsVi: ['cối xay gió', 'nhạc', 'gió'], tagsEn: ['windmill', 'music', 'wind'] },
  { id: 'dixit-18', tagsVi: ['cáo', 'thư', 'nến', 'cây'], tagsEn: ['fox', 'letter', 'candle', 'tree'] },
  { id: 'dixit-19', tagsVi: ['khinh khí cầu', 'bong bóng', 'nhà'], tagsEn: ['balloon', 'bubble', 'house'] },
  { id: 'dixit-20', tagsVi: ['sông', 'cá', 'mây', 'trời'], tagsEn: ['river', 'fish', 'clouds', 'sky'] },
  { id: 'dixit-21', tagsVi: ['người tuyết', 'mùa hè', 'vũng nước'], tagsEn: ['snowman', 'summer', 'puddle'] },
  { id: 'dixit-22', tagsVi: ['vĩ cầm', 'nhện', 'tơ', 'nhạc'], tagsEn: ['violin', 'spider', 'silk', 'music'] },
  { id: 'dixit-23', tagsVi: ['cầu thang', 'tách trà', 'sao'], tagsEn: ['staircase', 'teacup', 'stars'] },
  { id: 'dixit-24', tagsVi: ['thỏ', 'mũ', 'trăng', 'ảo thuật'], tagsEn: ['rabbit', 'hat', 'moon', 'magic'] },
  { id: 'dixit-25', tagsVi: ['nấm', 'nhà', 'rừng', 'đèn'], tagsEn: ['mushroom', 'house', 'forest', 'light'] },
  { id: 'dixit-26', tagsVi: ['thợ lặn', 'sứa', 'biển', 'đèn'], tagsEn: ['diver', 'jellyfish', 'sea', 'lantern'] },
  { id: 'dixit-27', tagsVi: ['bánh', 'nến', 'hải đăng'], tagsEn: ['cake', 'candles', 'lighthouse'] },
  { id: 'dixit-28', tagsVi: ['lồng chim', 'giấy', 'bay', 'chim'], tagsEn: ['birdcage', 'paper', 'flying', 'bird'] },
  { id: 'dixit-29', tagsVi: ['đồng hồ', 'cánh', 'thị trấn', 'ngủ'], tagsEn: ['clock', 'wings', 'town', 'sleeping'] },
  { id: 'dixit-30', tagsVi: ['tưới', 'sao', 'vườn', 'nước'], tagsEn: ['watering', 'stars', 'garden', 'water'] },
  { id: 'dixit-31', tagsVi: ['thuyền', 'lá', 'sương', 'biển'], tagsEn: ['ship', 'leaves', 'fog', 'sea'] },
  { id: 'dixit-32', tagsVi: ['ngựa vằn', 'đàn', 'phím', 'nhạc'], tagsEn: ['zebra', 'piano', 'keys', 'music'] },
  { id: 'dixit-33', tagsVi: ['giếng', 'trăng', 'xô', 'nước'], tagsEn: ['well', 'moon', 'bucket', 'water'] },
  { id: 'dixit-34', tagsVi: ['thợ may', 'mây', 'áo', 'khổng lồ'], tagsEn: ['tailor', 'clouds', 'coat', 'giant'] },
  { id: 'dixit-35', tagsVi: ['rùa', 'làng', 'vỏ', 'nhà'], tagsEn: ['turtle', 'village', 'shell', 'house'] },
  { id: 'dixit-36', tagsVi: ['đom đóm', 'rồng', 'đêm', 'lửa'], tagsEn: ['fireflies', 'dragon', 'night', 'fire'] },
  { id: 'dixit-37', tagsVi: ['đàn piano', 'cây', 'đồng', 'rễ'], tagsEn: ['piano', 'tree', 'field', 'roots'] },
  { id: 'dixit-38', tagsVi: ['diều', 'rồng', 'mái nhà', 'gió'], tagsEn: ['kite', 'dragon', 'rooftops', 'wind'] },
  { id: 'dixit-39', tagsVi: ['tách trà', 'biển', 'thuyền'], tagsEn: ['teacup', 'sea', 'sailboat'] },
  { id: 'dixit-40', tagsVi: ['bù nhìn', 'bí ngô', 'đồng hồ', 'đồng'], tagsEn: ['scarecrow', 'pumpkin', 'clock', 'field'] },
  { id: 'dixit-41', tagsVi: ['băng', 'trượt', 'ánh sáng', 'hồ'], tagsEn: ['ice', 'skating', 'light', 'lake'] },
  { id: 'dixit-42', tagsVi: ['ong', 'đèn lồng', 'mật'], tagsEn: ['bees', 'lanterns', 'honey'] },
  { id: 'dixit-43', tagsVi: ['đu quay', 'cá', 'chợ', 'đêm'], tagsEn: ['carousel', 'fish', 'market', 'night'] },
  { id: 'dixit-44', tagsVi: ['núi', 'người khổng lồ', 'ngủ', 'đá'], tagsEn: ['mountain', 'giant', 'sleeping', 'stone'] },
  { id: 'dixit-45', tagsVi: ['hòm thư', 'trăng', 'thư'], tagsEn: ['mailbox', 'moon', 'letters'] },
  { id: 'dixit-46', tagsVi: ['thợ rèn', 'sét', 'kiếm', 'lửa'], tagsEn: ['blacksmith', 'lightning', 'sword', 'fire'] },
  { id: 'dixit-47', tagsVi: ['mê cung', 'sách', 'vườn'], tagsEn: ['maze', 'books', 'garden'] },
  { id: 'dixit-48', tagsVi: ['bồ công anh', 'khinh khí cầu', 'gió'], tagsEn: ['dandelion', 'balloons', 'wind'] },
];

export const CARD_BY_ID: Record<string, DixitCard> = Object.fromEntries(
  CARDS.map(c => [c.id, c]),
);

/** Art URL for a card id (served from client/public/art/dixit). */
export function artUrl(cardId: string): string {
  return `/art/dixit/${cardId}.webp`;
}
