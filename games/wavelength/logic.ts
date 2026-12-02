// Wavelength — rules engine. One source of truth for the game's
// rules, used by the browser host
// (client/src/games/wavelength/hostEngine.ts). The dedicated
// Socket.IO server does NOT run this game (GAME_NOT_SUPPORTED); the
// public MQTT/PeerJS transports use the browser host engine.
//
// Wavelength, CMYK 2019 (Alex Hague, Justin Vickers, Wolfgang
// Warsch), 2–12 players. Two teams (or one team in the official
// cooperative mode). Each round the Psychic secretly sees where the
// hidden target sits on a spectrum between two opposites, gives ONE
// clue that belongs at that spot, and stays silent while their team
// turns the dial. The other team calls left-or-right. Scoring: center
// wedge 4, inner 3, outer 2, outside 0 (an edge scores the better
// wedge); a correct left/right call scores 1 unless the active team
// hit the 4-point center. The first team starts at 0, the second at
// 1; first to 10 wins, ties go to sudden death. A team that scores 4
// and is still behind takes another turn (catch-up rule). Cooperative
// mode: one team, a 7-card deck, the center wedge scores 3 and adds
// a bonus card, no left/right phase; the final total is read against
// the rulebook's results chart. The 72 spectrum pairs below are
// written for this hub (the box ships 168; no original card text is
// copied). Engine-side bots (bots.ts) can fill seats.
export type Phase = 'lobby' | 'playing' | 'results';
export type Stage = 'clue' | 'guess' | 'leftright' | 'reveal';
export type Mode = 'teams' | 'coop';
export type Side = 'left' | 'right';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 12;
export const WIN_SCORE = 10;
export const COOP_START_CARDS = 7;
export const REVEAL_SECONDS = 6;
/** Target zone half-widths on the 0–100 dial (edge scores better). */
export const ZONE_CENTER = 2.5;
export const ZONE_INNER = 7.5;
export const ZONE_OUTER = 12.5;

/** One scored clue from a spectrum's bank: [vi, en, position 0–100]. */
export type BankClue = [string, string, number];
export interface Spectrum {
  vi: [string, string];
  en: [string, string];
  clues: BankClue[];
}

/** 72 hub-written spectrum pairs, each with ~8 scored bank clues
 *  (0 = left pole, 100 = right pole). Bots clue and guess from these;
 *  human Psychics may also quick-pick one. */
export const SPECTRA: Spectrum[] = [
  { vi: ['Nóng', 'Lạnh'], en: ['Hot', 'Cold'], clues: [['lò nung', 'furnace', 3], ['nước sôi', 'boiling water', 10], ['cà phê nóng', 'hot coffee', 24], ['buổi trưa hè', 'summer noon', 34], ['trà ấm', 'warm tea', 44], ['nước mát', 'cool water', 66], ['tủ lạnh', 'fridge', 86], ['nước đá', 'ice', 97]] },
  { vi: ['Rẻ', 'Đắt'], en: ['Cheap', 'Expensive'], clues: [['kẹo mút', 'lollipop', 3], ['mì gói', 'instant noodles', 10], ['chợ đêm', 'night market', 16], ['cà phê vỉa hè', 'street coffee', 24], ['vé xem phim', 'movie ticket', 44], ['điện thoại tầm trung', 'mid-range phone', 62], ['xe máy mới', 'new motorbike', 80], ['biệt thự', 'villa', 99]] },
  { vi: ['Nhỏ', 'Khổng lồ'], en: ['Tiny', 'Huge'], clues: [['hạt cát', 'grain of sand', 1], ['con kiến', 'ant', 6], ['quả trứng', 'egg', 15], ['điện thoại', 'phone', 25], ['con chó', 'dog', 42], ['con voi', 'elephant', 78], ['tòa nhà', 'building', 90], ['trái đất', 'Earth', 100]] },
  { vi: ['Chậm', 'Nhanh'], en: ['Slow', 'Fast'], clues: [['ốc sên', 'snail', 3], ['rùa', 'turtle', 10], ['đi bộ', 'walking', 30], ['xe đạp', 'bicycle', 48], ['xe máy', 'motorbike', 64], ['ô tô', 'car', 76], ['tàu cao tốc', 'bullet train', 90], ['ánh sáng', 'light', 100]] },
  { vi: ['Buồn', 'Vui'], en: ['Sad', 'Happy'], clues: [['đám tang', 'funeral', 3], ['mưa cả tuần', 'a week of rain', 18], ['thứ hai', 'Monday', 36], ['ngày thường', 'an ordinary day', 50], ['cuối tuần', 'weekend', 66], ['sinh nhật', 'birthday', 80], ['trúng số', 'winning the lottery', 95], ['cưới người mình yêu', 'marrying your love', 99]] },
  { vi: ['Xấu', 'Đẹp'], en: ['Ugly', 'Beautiful'], clues: [['bãi rác', 'landfill', 4], ['nhà hoang', 'abandoned house', 16], ['bức tường xám', 'grey wall', 34], ['khu phố thường', 'ordinary street', 50], ['vườn hoa', 'flower garden', 70], ['hoàng hôn biển', 'sea sunset', 86], ['cực quang', 'aurora', 95], ['thiên thần', 'angel', 99]] },
  { vi: ['Dễ', 'Khó'], en: ['Easy', 'Hard'], clues: [['thở', 'breathing', 2], ['bật đèn', 'switching on a light', 8], ['nấu mì', 'cooking noodles', 22], ['học đi xe đạp', 'learning to ride a bike', 44], ['học ngoại ngữ', 'learning a language', 66], ['chơi piano', 'playing piano', 78], ['phẫu thuật não', 'brain surgery', 93], ['lên sao Hỏa', 'going to Mars', 99]] },
  { vi: ['Nguy hiểm', 'An toàn'], en: ['Dangerous', 'Safe'], clues: [['nhảy dù không dù', 'parachuting without a parachute', 1], ['lửa cháy nhà', 'house fire', 8], ['leo núi đá', 'rock climbing', 28], ['đi xe máy', 'riding a motorbike', 46], ['đi máy bay', 'flying', 62], ['ở nhà xem phim', 'watching a movie at home', 84], ['khu phố yên tĩnh', 'quiet neighbourhood', 92], ['két sắt', 'a safe', 99]] },
  { vi: ['Bình thường', 'Kỳ lạ'], en: ['Normal', 'Weird'], clues: [['ăn cơm', 'eating rice', 4], ['đi làm', 'going to work', 12], ['mặc áo ngược', 'wearing a shirt backwards', 34], ['nuôi cá cảnh', 'keeping pet fish', 46], ['nói chuyện với cây', 'talking to plants', 66], ['mặc đồ ngủ đi chợ', 'shopping in pyjamas', 78], ['ngủ trên cây', 'sleeping in a tree', 88], ['người ngoài hành tinh', 'an alien', 99]] },
  { vi: ['Nhàm chán', 'Hấp dẫn'], en: ['Boring', 'Exciting'], clues: [['ngắm tường', 'watching a wall', 3], ['họp cả ngày', 'all-day meeting', 12], ['đi chợ', 'grocery shopping', 32], ['xem phim hài', 'watching a comedy', 58], ['đi du lịch', 'travelling', 74], ['tàu lượn siêu tốc', 'roller coaster', 88], ['nhảy bungee', 'bungee jumping', 94], ['trúng giải độc đắc', 'winning the jackpot', 99]] },
  { vi: ['Cũ', 'Mới'], en: ['Old', 'New'], clues: [['kim tự tháp', 'pyramid', 2], ['sách cổ', 'ancient book', 12], ['xe đạp cũ', 'old bicycle', 30], ['áo mặc một năm', 'a year-old shirt', 48], ['điện thoại năm ngoái', 'last year\'s phone', 64], ['giày mới mua', 'new shoes', 82], ['em bé sơ sinh', 'newborn baby', 94], ['phát minh hôm nay', 'today\'s invention', 99]] },
  { vi: ['Yếu', 'Mạnh'], en: ['Weak', 'Strong'], clues: [['sợi chỉ', 'thread', 3], ['em bé', 'baby', 12], ['cành cây khô', 'dry twig', 22], ['người thường', 'ordinary person', 50], ['vận động viên', 'athlete', 70], ['voi', 'elephant', 84], ['siêu nhân', 'superhero', 95], ['núi lửa', 'volcano', 99]] },
  { vi: ['Tối', 'Sáng'], en: ['Dark', 'Bright'], clues: [['hang sâu', 'deep cave', 2], ['đêm không trăng', 'moonless night', 10], ['phòng tắt đèn', 'room with lights off', 24], ['trời nhiều mây', 'cloudy sky', 46], ['buổi sáng', 'morning', 66], ['trưa nắng', 'sunny noon', 82], ['đèn pha', 'floodlight', 92], ['mặt trời', 'the sun', 100]] },
  { vi: ['Im lặng', 'Ồn ào'], en: ['Quiet', 'Loud'], clues: [['thư viện', 'library', 4], ['tiếng thì thầm', 'whisper', 14], ['tiếng mưa', 'rain', 34], ['quán cà phê', 'café', 52], ['chợ sáng', 'morning market', 70], ['còi xe', 'car horn', 84], ['buổi hòa nhạc rock', 'rock concert', 93], ['tiếng sấm', 'thunder', 99]] },
  { vi: ['Nhẹ', 'Nặng'], en: ['Light', 'Heavy'], clues: [['lông vũ', 'feather', 2], ['tờ giấy', 'sheet of paper', 8], ['quả táo', 'apple', 22], ['cuốn sách', 'book', 40], ['ba lô đầy', 'full backpack', 58], ['bao gạo', 'sack of rice', 76], ['xe hơi', 'car', 90], ['tòa nhà', 'building', 99]] },
  { vi: ['Khô', 'Ướt'], en: ['Dry', 'Wet'], clues: [['sa mạc', 'desert', 2], ['bánh quy', 'biscuit', 10], ['khăn khô', 'dry towel', 22], ['áo ẩm', 'damp shirt', 48], ['tóc sau tắm', 'hair after a shower', 66], ['mưa rào', 'downpour', 84], ['hồ bơi', 'swimming pool', 94], ['đại dương', 'ocean', 100]] },
  { vi: ['Cứng', 'Mềm'], en: ['Hard', 'Soft'], clues: [['kim cương', 'diamond', 2], ['đá', 'stone', 8], ['gỗ', 'wood', 24], ['bánh mì cũ', 'stale bread', 42], ['bánh mì tươi', 'fresh bread', 60], ['gối', 'pillow', 80], ['bông', 'cotton', 92], ['mây', 'cloud', 99]] },
  { vi: ['Thấp', 'Cao'], en: ['Short', 'Tall'], clues: [['nấm', 'mushroom', 3], ['em bé', 'baby', 14], ['cái ghế', 'chair', 30], ['người thường', 'ordinary person', 50], ['cầu thủ bóng rổ', 'basketball player', 68], ['cây dừa', 'coconut tree', 82], ['tòa nhà chọc trời', 'skyscraper', 93], ['núi Everest', 'Mount Everest', 100]] },
  { vi: ['Gần', 'Xa'], en: ['Near', 'Far'], clues: [['bàn tay', 'your hand', 2], ['phòng bên', 'next room', 12], ['nhà hàng xóm', 'neighbour\'s house', 26], ['trường học', 'school', 44], ['thành phố khác', 'another city', 66], ['nước ngoài', 'another country', 82], ['mặt trăng', 'the moon', 94], ['ngôi sao xa', 'a distant star', 100]] },
  { vi: ['Sạch', 'Bẩn'], en: ['Clean', 'Dirty'], clues: [['phòng mổ', 'operating room', 2], ['nước lọc', 'filtered water', 10], ['áo mới giặt', 'freshly washed shirt', 24], ['bàn làm việc', 'desk', 48], ['giày đi mưa', 'shoes after rain', 68], ['chuồng heo', 'pig pen', 86], ['bãi rác', 'landfill', 95], ['cống rãnh', 'sewer', 99]] },
  { vi: ['Ngon', 'Dở'], en: ['Tasty', 'Gross'], clues: [['phở ngon', 'great pho', 4], ['bánh kem', 'cake', 14], ['cơm nhà', 'home cooking', 32], ['mì ăn liền', 'instant noodles', 52], ['cơm nguội', 'cold rice', 68], ['sữa chua hết hạn', 'expired yoghurt', 84], ['thuốc đắng', 'bitter medicine', 93], ['rác thối', 'rotten garbage', 100]] },
  { vi: ['Hiền', 'Dữ'], en: ['Gentle', 'Fierce'], clues: [['thỏ', 'rabbit', 4], ['cừu', 'sheep', 12], ['mèo nhà', 'house cat', 30], ['chó nhà', 'pet dog', 48], ['chó giữ nhà', 'guard dog', 66], ['sói', 'wolf', 80], ['hổ', 'tiger', 90], ['rồng', 'dragon', 99]] },
  { vi: ['Nhút nhát', 'Táo bạo'], en: ['Shy', 'Bold'], clues: [['trốn sau lưng mẹ', 'hiding behind mum', 4], ['ngại hỏi đường', 'afraid to ask directions', 16], ['nói nhỏ trong lớp', 'speaking quietly in class', 34], ['giơ tay phát biểu', 'raising a hand in class', 54], ['hát karaoke', 'karaoke singing', 68], ['thuyết trình trước đám đông', 'public speaking', 82], ['nhảy dù', 'skydiving', 92], ['tỏ tình trước trường', 'confessing love at school', 98]] },
  { vi: ['Quê', 'Sang'], en: ['Rustic', 'Fancy'], clues: [['nhà tranh', 'thatched hut', 4], ['chợ quê', 'village market', 16], ['quán cơm bình dân', 'cheap eatery', 34], ['quán cà phê', 'café', 52], ['nhà hàng đẹp', 'nice restaurant', 68], ['khách sạn 5 sao', 'five-star hotel', 84], ['du thuyền', 'yacht', 93], ['cung điện', 'palace', 99]] },
  { vi: ['Đơn giản', 'Phức tạp'], en: ['Simple', 'Complex'], clues: [['bật công tắc', 'flipping a switch', 3], ['pha trà', 'making tea', 14], ['nấu cơm', 'cooking rice', 30], ['lắp bàn ghế', 'assembling a table', 50], ['học lái xe', 'learning to drive', 64], ['lập trình', 'programming', 80], ['phẫu thuật', 'surgery', 90], ['tàu vũ trụ', 'spaceship', 99]] },
  { vi: ['Thật', 'Giả'], en: ['Real', 'Fake'], clues: [['vàng thật', 'real gold', 3], ['hoa thật', 'real flower', 12], ['ảnh chụp', 'photograph', 30], ['tranh vẽ', 'painting', 50], ['hoa nhựa', 'plastic flower', 70], ['đồ chơi', 'toy', 82], ['tiền giả', 'counterfeit money', 94], ['ảo giác', 'illusion', 99]] },
  { vi: ['Tốt', 'Xấu'], en: ['Good', 'Bad'], clues: [['cứu người', 'saving a life', 2], ['giúp đỡ bạn', 'helping a friend', 10], ['làm bài tập', 'doing homework', 28], ['nói dối nhỏ', 'a small lie', 52], ['trộm vặt', 'petty theft', 72], ['lừa đảo', 'scamming', 86], ['phá hoại', 'vandalism', 93], ['ác quỷ', 'a demon', 100]] },
  { vi: ['May mắn', 'Xui xẻo'], en: ['Lucky', 'Unlucky'], clues: [['trúng độc đắc', 'winning the jackpot', 2], ['nhặt được tiền', 'finding money', 12], ['được nghỉ học', 'a day off school', 30], ['ngày bình thường', 'an ordinary day', 50], ['kẹt xe', 'traffic jam', 66], ['mất ví', 'losing your wallet', 80], ['xe hỏng giữa đường', 'car breaking down', 90], ['bị sét đánh', 'being struck by lightning', 99]] },
  { vi: ['Bình dân', 'Quý tộc'], en: ['Common', 'Royal'], clues: [['cơm bụi', 'street rice stall', 4], ['xe đạp', 'bicycle', 16], ['xe máy', 'motorbike', 34], ['xe hơi', 'car', 54], ['nhà đẹp', 'nice house', 68], ['biệt thự', 'villa', 82], ['du thuyền riêng', 'private yacht', 92], ['vua', 'a king', 100]] },
  { vi: ['Trẻ con', 'Người lớn'], en: ['Childish', 'Mature'], clues: [['khóc đòi kẹo', 'crying for candy', 3], ['chơi đồ chơi', 'playing with toys', 14], ['xem hoạt hình', 'watching cartoons', 32], ['chơi game', 'playing games', 48], ['đi làm', 'having a job', 66], ['nuôi gia đình', 'raising a family', 82], ['lãnh đạo công ty', 'running a company', 92], ['triết gia', 'a philosopher', 98]] },
  { vi: ['Mới lạ', 'Quen thuộc'], en: ['Strange', 'Familiar'], clues: [['người ngoài hành tinh', 'an alien', 3], ['món ăn lạ', 'strange food', 16], ['thành phố mới', 'a new city', 34], ['bạn mới', 'a new friend', 50], ['quán quen', 'favourite café', 68], ['nhà mình', 'your own home', 82], ['mẹ', 'mum', 94], ['khuôn mặt mình', 'your own face', 99]] },
  { vi: ['Rộng rãi', 'Chật hẹp'], en: ['Spacious', 'Cramped'], clues: [['sân vận động', 'stadium', 3], ['cánh đồng', 'a field', 12], ['phòng khách', 'living room', 32], ['phòng ngủ', 'bedroom', 52], ['xe buýt giờ cao điểm', 'rush-hour bus', 72], ['tủ quần áo', 'a wardrobe', 86], ['hộp giày', 'a shoebox', 94], ['ống hút', 'a straw', 99]] },
  { vi: ['Mềm mại', 'Gai góc'], en: ['Smooth', 'Rough'], clues: [['lụa', 'silk', 3], ['da em bé', 'baby skin', 10], ['mặt nước yên', 'calm water', 26], ['gỗ đánh bóng', 'polished wood', 44], ['giấy nhám mịn', 'fine sandpaper', 62], ['vỏ cây', 'tree bark', 78], ['đá núi', 'mountain rock', 90], ['giấy nhám thô', 'coarse sandpaper', 97]] },
  { vi: ['Trong suốt', 'Đục'], en: ['Clear', 'Murky'], clues: [['kính', 'glass', 3], ['nước suối', 'spring water', 12], ['nước hồ', 'lake water', 34], ['nước sông', 'river water', 54], ['nước mưa đọng', 'puddle water', 70], ['nước ao', 'pond water', 84], ['bùn', 'mud', 94], ['sương mù dày', 'thick fog', 98]] },
  { vi: ['Dịu dàng', 'Thô bạo'], en: ['Tender', 'Brutal'], clues: [['ôm mẹ', 'hugging mum', 3], ['vuốt ve mèo', 'stroking a cat', 12], ['nắm tay', 'holding hands', 30], ['bắt tay', 'a handshake', 48], ['đấm bốc', 'boxing', 72], ['đấu vật', 'wrestling', 82], ['bão', 'a storm', 92], ['chiến tranh', 'war', 100]] },
  { vi: ['Ít', 'Nhiều'], en: ['Few', 'Many'], clues: [['một hạt cát', 'one grain of sand', 2], ['hai người', 'two people', 12], ['một lớp học', 'a classroom', 36], ['một đám đông', 'a crowd', 58], ['cả thành phố', 'a whole city', 78], ['sao trên trời', 'stars in the sky', 92], ['hạt cát trên bãi biển', 'sand on a beach', 97], ['vô số', 'infinity', 100]] },
  { vi: ['Ngắn', 'Dài'], en: ['Short', 'Long'], clues: [['một giây', 'one second', 2], ['một phút', 'one minute', 10], ['một bài hát', 'a song', 28], ['một bộ phim', 'a movie', 50], ['một chuyến bay dài', 'a long flight', 68], ['một năm', 'a year', 82], ['cả đời người', 'a lifetime', 94], ['vĩnh cửu', 'eternity', 100]] },
  { vi: ['Thẳng', 'Cong'], en: ['Straight', 'Curvy'], clues: [['thước kẻ', 'a ruler', 2], ['đường cao tốc', 'a highway', 14], ['cột điện', 'a power pole', 26], ['cành cây', 'a branch', 48], ['con sông', 'a river', 66], ['đường đèo', 'a mountain pass road', 82], ['móc câu', 'a fish hook', 93], ['vòng tròn', 'a circle', 99]] },
  { vi: ['Chậm chạp', 'Nhanh nhẹn'], en: ['Sluggish', 'Agile'], clues: [['ốc sên', 'snail', 3], ['rùa', 'turtle', 10], ['người mới ngủ dậy', 'someone just woken up', 30], ['người đi bộ', 'a walker', 50], ['vận động viên', 'an athlete', 70], ['mèo', 'a cat', 82], ['ninja', 'a ninja', 92], ['tia chớp', 'lightning', 99]] },
  { vi: ['Lạnh lùng', 'Ấm áp'], en: ['Cold-hearted', 'Warm'], clues: [['tảng băng', 'an iceberg', 3], ['người lạ', 'a stranger', 20], ['đồng nghiệp', 'a colleague', 42], ['bạn học', 'a classmate', 56], ['bạn thân', 'a close friend', 72], ['gia đình', 'family', 86], ['mẹ', 'mum', 95], ['mặt trời', 'the sun', 99]] },
  { vi: ['Vô dụng', 'Hữu ích'], en: ['Useless', 'Useful'], clues: [['ô giấy dưới mưa', 'paper umbrella in rain', 3], ['đèn pin hết pin', 'a dead flashlight', 12], ['cái muỗng', 'a spoon', 38], ['cái kéo', 'scissors', 56], ['điện thoại', 'a phone', 74], ['máy tính', 'a computer', 84], ['thuốc cứu người', 'life-saving medicine', 95], ['nước', 'water', 99]] },
  { vi: ['Dễ thương', 'Đáng sợ'], en: ['Cute', 'Scary'], clues: [['mèo con', 'a kitten', 3], ['gấu bông', 'a teddy bear', 10], ['em bé cười', 'a smiling baby', 22], ['chó con', 'a puppy', 34], ['nhện', 'a spider', 66], ['rắn', 'a snake', 78], ['ma', 'a ghost', 90], ['quái vật', 'a monster', 99]] },
  { vi: ['Bình yên', 'Hỗn loạn'], en: ['Peaceful', 'Chaotic'], clues: [['ngồi thiền', 'meditating', 3], ['hồ yên tĩnh', 'a calm lake', 12], ['buổi sáng chủ nhật', 'Sunday morning', 30], ['quán cà phê', 'a café', 50], ['chợ sáng', 'morning market', 68], ['giờ cao điểm', 'rush hour', 82], ['bão', 'a storm', 93], ['chiến tranh', 'war', 100]] },
  { vi: ['Khô khan', 'Lãng mạn'], en: ['Dry', 'Romantic'], clues: [['báo cáo tài chính', 'a financial report', 3], ['sách giáo khoa', 'a textbook', 14], ['tin nhắn công việc', 'a work message', 32], ['thư tay', 'a handwritten letter', 56], ['hoa hồng', 'roses', 72], ['bữa tối dưới nến', 'a candlelit dinner', 84], ['cầu hôn', 'a proposal', 94], ['đám cưới', 'a wedding', 98]] },
  { vi: ['Thực tế', 'Mơ mộng'], en: ['Practical', 'Dreamy'], clues: [['máy tính tiền', 'a calculator', 3], ['kế hoạch chi tiêu', 'a budget plan', 14], ['đi làm', 'going to work', 32], ['du lịch', 'travelling', 54], ['viết thơ', 'writing poetry', 70], ['ngắm sao', 'stargazing', 82], ['mơ làm phi hành gia', 'dreaming of being an astronaut', 92], ['giấc mơ', 'a dream', 99]] },
  { vi: ['Cổ điển', 'Hiện đại'], en: ['Classic', 'Modern'], clues: [['kim tự tháp', 'pyramid', 2], ['đền cổ', 'an ancient temple', 10], ['nhạc cổ điển', 'classical music', 24], ['sách cũ', 'an old book', 42], ['điện thoại', 'a phone', 68], ['xe điện', 'an electric car', 80], ['robot', 'a robot', 92], ['trí tuệ nhân tạo', 'AI', 98]] },
  { vi: ['Nhẹ nhàng', 'Nặng nề'], en: ['Gentle', 'Heavy'], clues: [['lời thì thầm', 'a whisper', 3], ['cơn gió nhẹ', 'a light breeze', 14], ['bài hát ru', 'a lullaby', 28], ['cuộc trò chuyện', 'a conversation', 50], ['tin buồn', 'bad news', 70], ['chia tay', 'a breakup', 82], ['đám tang', 'a funeral', 93], ['gánh nặng cả đời', 'a lifelong burden', 99]] },
  { vi: ['Trong trẻo', 'U ám'], en: ['Clear', 'Gloomy'], clues: [['bầu trời xanh', 'blue sky', 3], ['buổi sáng nắng', 'a sunny morning', 14], ['tiếng chim', 'birdsong', 28], ['trời nhiều mây', 'cloudy sky', 52], ['mưa phùn', 'drizzle', 68], ['đêm đông', 'a winter night', 82], ['nhà hoang', 'an abandoned house', 92], ['nghĩa địa đêm', 'a graveyard at night', 99]] },
  { vi: ['Ngọt', 'Đắng'], en: ['Sweet', 'Bitter'], clues: [['đường', 'sugar', 2], ['kẹo', 'candy', 8], ['bánh kem', 'cake', 20], ['trái cây chín', 'ripe fruit', 38], ['trà', 'tea', 58], ['cà phê đen', 'black coffee', 74], ['thuốc', 'medicine', 88], ['khổ qua', 'bitter melon', 96]] },
  { vi: ['Chua', 'Ngọt'], en: ['Sour', 'Sweet'], clues: [['chanh', 'lemon', 2], ['me', 'tamarind', 10], ['xoài xanh', 'green mango', 24], ['sữa chua', 'yoghurt', 44], ['cam', 'orange', 60], ['chuối chín', 'ripe banana', 76], ['mật ong', 'honey', 90], ['đường', 'sugar', 99]] },
  { vi: ['Cay', 'Nhạt'], en: ['Spicy', 'Bland'], clues: [['ớt hiểm', 'bird chili', 2], ['sa tế', 'chili oil', 12], ['kim chi', 'kimchi', 28], ['cà ri', 'curry', 44], ['cơm trắng', 'plain rice', 68], ['cháo trắng', 'plain porridge', 80], ['nước lọc', 'filtered water', 92], ['bánh mì không', 'plain bread', 97]] },
  { vi: ['Giòn', 'Dẻo'], en: ['Crispy', 'Chewy'], clues: [['bánh tráng nướng', 'grilled rice paper', 3], ['khoai tây chiên', 'fries', 14], ['bánh quy', 'biscuit', 28], ['bánh mì', 'bread', 48], ['mì', 'noodles', 62], ['bánh mochi', 'mochi', 80], ['kẹo dẻo', 'gummy candy', 90], ['cao su', 'rubber', 99]] },
  { vi: ['Tươi', 'Héo'], en: ['Fresh', 'Wilted'], clues: [['rau mới hái', 'freshly picked greens', 3], ['hoa mới nở', 'a fresh bloom', 12], ['trái cây tươi', 'fresh fruit', 24], ['rau để hai ngày', 'two-day-old greens', 50], ['hoa để một tuần', 'week-old flowers', 72], ['lá khô', 'dry leaves', 86], ['rau úa', 'yellowed greens', 94], ['hoa khô', 'dried flowers', 98]] },
  { vi: ['Ổn định', 'Bấp bênh'], en: ['Stable', 'Shaky'], clues: [['núi', 'a mountain', 2], ['nhà bê tông', 'a concrete house', 12], ['bàn gỗ chắc', 'a sturdy table', 28], ['ghế nhựa', 'a plastic chair', 52], ['thang tre', 'a bamboo ladder', 70], ['cầu treo cũ', 'an old suspension bridge', 84], ['tháp bài', 'a house of cards', 94], ['đi trên dây', 'tightrope walking', 99]] },
  { vi: ['Rõ ràng', 'Mơ hồ'], en: ['Clear', 'Vague'], clues: [['biển báo', 'a road sign', 3], ['hướng dẫn từng bước', 'step-by-step instructions', 14], ['tin nhắn ngắn', 'a short message', 34], ['lời hứa', 'a promise', 54], ['tin đồn', 'a rumour', 70], ['giấc mơ', 'a dream', 84], ['sương mù', 'fog', 93], ['bí ẩn', 'a mystery', 99]] },
  { vi: ['Chính xác', 'Ước lượng'], en: ['Precise', 'Rough'], clues: [['đồng hồ nguyên tử', 'an atomic clock', 2], ['thước đo laser', 'a laser measure', 10], ['cân điện tử', 'digital scales', 24], ['đếm bằng tay', 'counting by hand', 48], ['đoán chừng', 'a rough guess', 68], ['ước lượng bằng mắt', 'eyeballing it', 82], ['đoán mò', 'a wild guess', 93], ['tung đồng xu', 'flipping a coin', 99]] },
  { vi: ['Bí mật', 'Công khai'], en: ['Secret', 'Public'], clues: [['mật khẩu', 'a password', 2], ['nhật ký', 'a diary', 12], ['tin nhắn riêng', 'a private message', 30], ['chuyện gia đình', 'family matters', 50], ['tin tức', 'the news', 72], ['biển quảng cáo', 'a billboard', 86], ['phát sóng trực tiếp', 'a live broadcast', 94], ['mặt trời', 'the sun', 99]] },
  { vi: ['Hiếm', 'Phổ biến'], en: ['Rare', 'Common'], clues: [['kim cương', 'a diamond', 3], ['hoa anh đào', 'cherry blossom', 18], ['món đặc sản', 'a local specialty', 36], ['cà phê', 'coffee', 56], ['xe máy', 'a motorbike', 72], ['điện thoại', 'a phone', 84], ['cơm', 'rice', 93], ['không khí', 'air', 100]] },
  { vi: ['Độc đáo', 'Đại trà'], en: ['Unique', 'Mass-market'], clues: [['tranh gốc', 'an original painting', 3], ['đồ thủ công', 'handmade goods', 16], ['quán nhỏ', 'a small shop', 36], ['chuỗi cà phê', 'a coffee chain', 58], ['siêu thị', 'a supermarket', 74], ['đồ sản xuất hàng loạt', 'mass-produced goods', 86], ['nước đóng chai', 'bottled water', 93], ['không khí', 'air', 99]] },
  { vi: ['Bị đánh giá thấp', 'Bị thổi phồng'], en: ['Underrated', 'Overrated'], clues: [['quán ăn ngon ít người biết', 'a hidden-gem eatery', 4], ['phim hay ít khán giả', 'a great film few saw', 16], ['ca sĩ tài năng chưa nổi', 'a talented unknown singer', 32], ['sách bán chạy', 'a bestseller', 56], ['nhà hàng nổi tiếng', 'a famous restaurant', 68], ['điện thoại đắt nhất', 'the priciest phone', 80], ['quảng cáo rầm rộ', 'a hyped ad campaign', 90], ['trào lưu mạng', 'a viral trend', 97]] },
  { vi: ['Giả tưởng', 'Khoa học viễn tưởng'], en: ['Fantasy', 'Sci-Fi'], clues: [['rồng', 'a dragon', 3], ['phép thuật', 'magic', 10], ['hiệp sĩ', 'a knight', 22], ['lâu đài', 'a castle', 36], ['phi thuyền', 'a spaceship', 72], ['robot', 'a robot', 84], ['người ngoài hành tinh', 'an alien', 92], ['du hành thời gian', 'time travel', 98]] },
  { vi: ['Bài buồn', 'Bài vui'], en: ['Sad song', 'Happy song'], clues: [['bài hát chia tay', 'a breakup song', 4], ['nhạc đám tang', 'funeral music', 10], ['bài hát mưa', 'a rainy-day song', 26], ['nhạc nền quán cà phê', 'café background music', 50], ['bài hát sinh nhật', 'a birthday song', 74], ['nhạc đám cưới', 'wedding music', 86], ['bài hát lễ hội', 'a festival song', 94], ['nhạc cổ vũ', 'a cheering anthem', 98]] },
  { vi: ['Bừa bộn', 'Gọn gàng'], en: ['Messy', 'Neat'], clues: [['phòng sau tiệc', 'a room after a party', 3], ['bàn học đầy giấy', 'a desk full of papers', 16], ['tủ quần áo', 'a wardrobe', 36], ['phòng khách', 'a living room', 56], ['bàn làm việc', 'a work desk', 68], ['khách sạn', 'a hotel room', 82], ['phòng mổ', 'an operating room', 93], ['thư viện', 'a library', 97]] },
  { vi: ['Tạm thời', 'Vĩnh viễn'], en: ['Temporary', 'Permanent'], clues: [['một cái chớp mắt', 'a blink', 2], ['cơn mưa rào', 'a shower of rain', 12], ['kỳ nghỉ', 'a holiday', 32], ['hợp đồng một năm', 'a one-year contract', 52], ['ngôi nhà', 'a house', 70], ['hôn nhân', 'marriage', 82], ['núi', 'a mountain', 92], ['vĩnh cửu', 'eternity', 100]] },
  { vi: ['Trong nhà', 'Ngoài trời'], en: ['Indoor', 'Outdoor'], clues: [['phòng ngủ', 'a bedroom', 3], ['phòng khách', 'a living room', 12], ['quán cà phê', 'a café', 32], ['sân nhà', 'a yard', 54], ['công viên', 'a park', 70], ['bãi biển', 'a beach', 84], ['rừng', 'a forest', 93], ['đỉnh núi', 'a mountaintop', 98]] },
  { vi: ['Công việc', 'Chơi'], en: ['Work', 'Play'], clues: [['họp', 'a meeting', 3], ['báo cáo', 'a report', 12], ['làm bài tập', 'homework', 30], ['nấu ăn', 'cooking', 48], ['xem phim', 'watching a movie', 64], ['chơi game', 'playing games', 78], ['đi biển', 'going to the beach', 88], ['tiệc sinh nhật', 'a birthday party', 95]] },
  { vi: ['Mới tập', 'Chuyên gia'], en: ['Beginner', 'Expert'], clues: [['buổi học đầu tiên', 'the first lesson', 3], ['tập đi xe đạp', 'learning to ride a bike', 16], ['học sinh', 'a student', 34], ['nhân viên mới', 'a new employee', 50], ['người có kinh nghiệm', 'an experienced worker', 66], ['huấn luyện viên', 'a coach', 80], ['bậc thầy', 'a master', 92], ['huyền thoại', 'a legend', 98]] },
  { vi: ['Món sáng', 'Món tối'], en: ['Breakfast food', 'Dinner food'], clues: [['bánh mì trứng', 'egg sandwich', 4], ['cháo', 'porridge', 14], ['phở', 'pho', 30], ['cơm trưa', 'lunch rice', 50], ['mì xào', 'fried noodles', 64], ['lẩu', 'hotpot', 80], ['bít tết', 'steak', 90], ['tiệc tối', 'a dinner party', 97]] },
  { vi: ['Thành phố', 'Nông thôn'], en: ['City', 'Countryside'], clues: [['tòa nhà chọc trời', 'a skyscraper', 3], ['trung tâm thương mại', 'a shopping mall', 14], ['khu phố', 'a neighbourhood', 34], ['thị trấn', 'a small town', 54], ['làng', 'a village', 70], ['cánh đồng lúa', 'rice fields', 84], ['trang trại', 'a farm', 92], ['rừng sâu', 'deep forest', 98]] },
  { vi: ['Mùa hè', 'Mùa đông'], en: ['Summer', 'Winter'], clues: [['bãi biển', 'a beach', 3], ['kem', 'ice cream', 12], ['điều hòa', 'air conditioning', 26], ['mùa thu', 'autumn', 50], ['áo len', 'a sweater', 68], ['tuyết', 'snow', 86], ['lò sưởi', 'a fireplace', 93], ['bắc cực', 'the Arctic', 99]] },
  { vi: ['Một mình', 'Đám đông'], en: ['Alone', 'Crowd'], clues: [['ngồi thiền', 'meditating', 3], ['đọc sách một mình', 'reading alone', 12], ['đi dạo', 'a walk', 28], ['cà phê với bạn', 'coffee with a friend', 48], ['bữa tiệc nhỏ', 'a small party', 64], ['chợ', 'a market', 80], ['sân vận động', 'a stadium', 92], ['lễ hội', 'a festival', 98]] },
  { vi: ['Trẻ', 'Già'], en: ['Young', 'Old'], clues: [['em bé sơ sinh', 'a newborn', 2], ['trẻ mẫu giáo', 'a kindergartner', 10], ['học sinh', 'a student', 26], ['sinh viên', 'a university student', 42], ['người đi làm', 'a working adult', 58], ['người trung niên', 'a middle-aged person', 72], ['ông bà', 'grandparents', 88], ['cụ trăm tuổi', 'a centenarian', 98]] },
];

/** Points for a dial position against a target center (teams mode).
 *  On a zone edge the better wedge wins (rulebook), hence <=. */
export function pointsFor(dial: number, target: number): number {
  const d = Math.abs(dial - target);
  if (d <= ZONE_CENTER) return 4;
  if (d <= ZONE_INNER) return 3;
  if (d <= ZONE_OUTER) return 2;
  return 0;
}

/** Cooperative results chart (official rulebook), by total score. */
export const COOP_CHART: { min: number; vi: string; en: string }[] = [
  { min: 25, vi: 'Nổ não', en: 'Insane' },
  { min: 22, vi: 'Não thiên hà', en: 'Galaxy brain' },
  { min: 19, vi: 'Cùng một tần số…', en: "You're on the same… wavelength" },
  { min: 16, vi: 'Thắng rồi!', en: 'You won!' },
  { min: 13, vi: 'SUÝT NỮA', en: 'So close' },
  { min: 10, vi: 'Không tệ! Cũng không giỏi', en: 'Not bad! Not great, but not bad' },
  { min: 7, vi: 'Thổi vào đáy máy đi', en: 'Blow into the bottom of the device' },
  { min: 4, vi: 'Tắt đi bật lại thử xem', en: 'Try turning it off and back on again' },
  { min: 0, vi: 'Chắc cắm điện chưa?', en: "Are you sure it's plugged in?" },
];
export function coopResult(score: number): { vi: string; en: string } {
  const row = COOP_CHART.find(r => score >= r.min) ?? COOP_CHART[COOP_CHART.length - 1];
  return { vi: row.vi, en: row.en };
}

export interface Config { turnSeconds: 30 | 60 | 90 | 0; mode: Mode }
export const DEFAULT_CONFIG: Config = { turnSeconds: 60, mode: 'teams' };

export interface Player {
  id: string; name: string; avatar?: string; isHost: boolean; connected: boolean;
  /** 0 or 1 in teams mode; everyone is 0 in coop. */
  team: 0 | 1;
  isBot?: boolean;
}

export interface ChatMsg { fromId: string; fromName: string; text: string; ts: number }

export interface RoundRecord {
  spectrumIdx: number;
  psychicId: string;
  activeTeam: 0 | 1;
  clueText: string;
  clueBankIdx: number | null;
  target: number;
  dial: number;
  /** Points the active team scored (coop: center counts 3). */
  points: number;
  /** Left/right call by the other team (null in coop / no votes). */
  lrCall: Side | null;
  lrPoint: boolean;
  catchUp: boolean;
}

export type FeedKind = 'clue' | 'reveal' | 'win';
export interface FeedEntry {
  kind: FeedKind;
  by?: string; points?: number; lrPoint?: boolean; winner?: 0 | 1 | null;
}

export interface GameState {
  roomCode: string;
  phase: Phase;
  config: Config;
  players: Player[];
  /** Effective mode of the running game (coop forced under 4 players). */
  mode: Mode;
  stage: Stage | null;
  scores: [number, number];
  /** Team taking the current turn (always 0 in coop). */
  activeTeam: 0 | 1;
  psychicId: string | null;
  /** Next Psychic pointer per team (index into that team's seat order). */
  psychicPtr: [number, number];
  spectrumIdx: number;
  /** SECRET until reveal — never in publicState before then. */
  target: number;
  clueText: string;
  clueBankIdx: number | null;
  dial: number;
  /** Guessing-team members who pressed Ready (participation only). */
  readyIds: string[];
  /** Left/right votes by the opposing team (secret until reveal). */
  lrVotes: Record<string, Side>;
  deck: number[];
  /** Coop: cards left in the 7-card deck (bonus cards add to it). */
  cardsLeft: number;
  suddenDeath: boolean;
  /** Sudden death: points each team gained in the current pair of
   *  turns (wedge + left/right), and which teams have taken their
   *  turn in the pair. The pair completes before anyone wins. */
  sdGains: [number, number];
  sdTurns: [boolean, boolean];
  rounds: RoundRecord[];
  feed: FeedEntry[];
  winner: 0 | 1 | null;
  round: number;
  turnEndsAt: number | null;
  chat: ChatMsg[];
}

export function createGame(code: string): GameState {
  return {
    roomCode: code, phase: 'lobby', config: { ...DEFAULT_CONFIG },
    players: [], mode: 'teams', stage: null, scores: [0, 0],
    activeTeam: 0, psychicId: null, psychicPtr: [0, 0],
    spectrumIdx: 0, target: 50, clueText: '', clueBankIdx: null, dial: 50,
    readyIds: [], lrVotes: {}, deck: [], cardsLeft: 0,
    suddenDeath: false, sdGains: [0, 0], sdTurns: [false, false],
    rounds: [], feed: [], winner: null,
    round: 0, turnEndsAt: null, chat: [],
  };
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

const byId = (s: GameState, id?: string | null) => s.players.find(p => p.id === id);
const connectedPlayers = (s: GameState) => s.players.filter(p => p.connected);
const teamMembers = (s: GameState, team: 0 | 1) => s.players.filter(p => (s.mode === 'coop' ? true : p.team === team));
const clampDial = (v: number) => Math.max(0, Math.min(100, Math.round(v * 10) / 10));

function pushFeed(s: GameState, e: FeedEntry): void {
  s.feed = [e, ...s.feed].slice(0, 8);
}

function armClock(s: GameState, seconds?: number): void {
  const sec = seconds ?? s.config.turnSeconds;
  s.turnEndsAt = sec > 0 ? Date.now() + sec * 1000 : null;
}

/** Bot names (Vietnamese first names — the UI badges them BOT). */
export const BOT_NAMES = ['An', 'Bình', 'Chi', 'Dũng', 'Hà', 'Khánh', 'Linh', 'Minh', 'Ngọc', 'Phúc', 'Quân', 'Trang'];

let botSeq = 0;

export function addBot(s: GameState, rng: () => number = Math.random): Player | null {
  if (s.players.length >= MAX_PLAYERS) return null;
  const used = new Set(s.players.map(p => p.name));
  const name = BOT_NAMES.find(n => !used.has(`Bot ${n}`)) ?? `Bot ${s.players.length + 1}`;
  const bot: Player = {
    id: `bot-${(botSeq++).toString(36)}${Math.floor(rng() * 1e9).toString(36)}${Date.now().toString(36)}`,
    name: `Bot ${name}`, isHost: false, connected: true,
    team: smallerTeam(s), isBot: true,
  };
  s.players.push(bot);
  return bot;
}

export function removeBot(s: GameState, id: string): boolean {
  const p = s.players.find(x => x.id === id);
  if (!p || !p.isBot) return false;
  s.players = s.players.filter(x => x.id !== id);
  return true;
}

/** The team with fewer players (ties go to team 0). */
export function smallerTeam(s: GameState): 0 | 1 {
  const a = s.players.filter(p => p.team === 0).length;
  const b = s.players.filter(p => p.team === 1).length;
  return a <= b ? 0 : 1;
}

/** A player switches their own team in the lobby. */
export function switchTeam(s: GameState, player: Player): boolean {
  if (s.phase !== 'lobby') return false;
  player.team = player.team === 0 ? 1 : 0;
  return true;
}

/** Host shuffles everyone into two balanced teams. */
export function shuffleTeams(s: GameState, rng: () => number = Math.random): boolean {
  if (s.phase !== 'lobby') return false;
  const order = shuffle([...s.players], rng);
  order.forEach((p, i) => { p.team = (i % 2) as 0 | 1; });
  return true;
}

/** Can the game start? Teams mode needs 4+ players with 2+ per team;
 *  coop needs 2+. Returns an error key or null. */
export function startError(s: GameState): 'needPlayers' | 'needTeams' | null {
  const n = connectedPlayers(s).length;
  if (n < MIN_PLAYERS) return 'needPlayers';
  if (effectiveMode(s) === 'teams') {
    const a = s.players.filter(p => p.team === 0).length;
    const b = s.players.filter(p => p.team === 1).length;
    if (a < 2 || b < 2) return 'needTeams';
  }
  return null;
}

/** Coop is forced under 4 players (teams need 2 per side). */
export function effectiveMode(s: GameState): Mode {
  if (s.players.length < 4) return 'coop';
  return s.config.mode;
}

function drawSpectrum(s: GameState, rng: () => number): number {
  if (!s.deck.length) s.deck = shuffle(SPECTRA.map((_, i) => i), rng);
  return s.deck.pop() ?? 0;
}

/** Open a fresh round: new spectrum + hidden target, next Psychic of
 *  the active team, dial back to center. */
function openRound(s: GameState, rng: () => number): void {
  s.spectrumIdx = drawSpectrum(s, rng);
  s.target = Math.round((10 + rng() * 80) * 10) / 10;
  const members = teamMembers(s, s.activeTeam);
  const ptr = s.psychicPtr[s.activeTeam] % Math.max(1, members.length);
  s.psychicId = members[ptr]?.id ?? null;
  s.psychicPtr[s.activeTeam] = ptr + 1;
  s.clueText = '';
  s.clueBankIdx = null;
  s.dial = 50;
  s.readyIds = [];
  s.lrVotes = {};
  s.stage = 'clue';
  armClock(s);
}

export function startGame(s: GameState, rng: () => number = Math.random): void {
  s.mode = effectiveMode(s);
  s.rounds = [];
  s.feed = [];
  s.winner = null;
  s.suddenDeath = false;
  s.sdGains = [0, 0];
  s.sdTurns = [false, false];
  s.round += 1;
  s.phase = 'playing';
  s.deck = shuffle(SPECTRA.map((_, i) => i), rng);
  s.psychicPtr = [0, 0];
  if (s.mode === 'coop') {
    s.scores = [0, 0];
    s.activeTeam = 0;
    s.cardsLeft = COOP_START_CARDS;
  } else {
    // Team 0 goes first and starts at 0; team 1 starts at 1 (rulebook).
    s.scores = [0, 1];
    s.activeTeam = 0;
    s.cardsLeft = 0;
  }
  openRound(s, rng);
}

function endGame(s: GameState, winner: 0 | 1 | null): void {
  s.winner = winner;
  s.phase = 'results';
  s.stage = null;
  s.turnEndsAt = null;
  pushFeed(s, { kind: 'win', winner });
}

/** Clue legality the engine can check: non-empty, ≤60 chars, no
 *  digits, and neither spectrum pole word (VI or EN) inside it.
 *  Synonyms/rhymes/intensifiers stay a table judgement, as on paper. */
export function clueError(s: GameState, text: string): 'empty' | 'digit' | 'pole' | null {
  const t = text.trim();
  if (!t) return 'empty';
  if (/\d/.test(t)) return 'digit';
  const spec = SPECTRA[s.spectrumIdx];
  const low = t.toLowerCase();
  const poles = [...spec.vi, ...spec.en].map(p => p.toLowerCase());
  if (poles.some(p => p && low.includes(p))) return 'pole';
  return null;
}

/** The Psychic gives the clue (typed text or a bank quick-pick). */
export function giveClue(s: GameState, player: Player, text: string, bankIdx: number | null = null): boolean {
  if (s.phase !== 'playing' || s.stage !== 'clue') return false;
  if (s.psychicId !== player.id) return false;
  const spec = SPECTRA[s.spectrumIdx];
  let clue = text.trim().slice(0, 60);
  if (bankIdx !== null) {
    const bank = spec.clues[bankIdx];
    if (!bank) return false;
    clue = bank[0];
  } else if (clueError(s, clue)) return false;
  s.clueText = clue;
  s.clueBankIdx = bankIdx;
  s.stage = 'guess';
  armClock(s);
  pushFeed(s, { kind: 'clue', by: player.id });
  return true;
}

/** Bank clue nearest the hidden target — the Psychic-timeout default
 *  and the bot Psychic's pick. */
export function nearestBankClue(s: GameState): number {
  const spec = SPECTRA[s.spectrumIdx];
  let best = 0; let bestDist = Infinity;
  spec.clues.forEach((c, i) => {
    const d = Math.abs(c[2] - s.target);
    if (d < bestDist) { bestDist = d; best = i; }
  });
  return best;
}

/** Guessing-team members (never the Psychic, never the other team). */
function guessers(s: GameState): Player[] {
  return teamMembers(s, s.activeTeam).filter(p => p.id !== s.psychicId);
}

/** Move the dial. Any guessing-team member may turn it; the last
 *  position stands. The Psychic's hands are off the dial. */
export function setDial(s: GameState, player: Player, pos: number): boolean {
  if (s.phase !== 'playing' || s.stage !== 'guess') return false;
  if (!guessers(s).some(p => p.id === player.id)) return false;
  if (!Number.isFinite(pos)) return false;
  s.dial = clampDial(pos);
  return true;
}

/** A guesser is happy with the dial. When every connected guesser is
 *  ready the dial locks and the other team calls left/right (coop
 *  skips straight to the reveal). */
export function readyDial(s: GameState, player: Player, rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.stage !== 'guess') return false;
  if (!guessers(s).some(p => p.id === player.id)) return false;
  if (!s.readyIds.includes(player.id)) s.readyIds.push(player.id);
  const pending = guessers(s).filter(p => p.connected && !s.readyIds.includes(p.id));
  if (pending.length) return true;
  lockDial(s, rng);
  return true;
}

function lockDial(s: GameState, rng: () => number): void {
  if (s.mode === 'coop') { resolveRound(s, rng); return; }
  s.stage = 'leftright';
  s.lrVotes = {};
  armClock(s);
}

/** Opposing team members who may vote left/right. */
function lrVoters(s: GameState): Player[] {
  return teamMembers(s, (1 - s.activeTeam) as 0 | 1);
}

export function voteSide(s: GameState, player: Player, side: Side, rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.stage !== 'leftright') return false;
  if (!lrVoters(s).some(p => p.id === player.id)) return false;
  if (side !== 'left' && side !== 'right') return false;
  s.lrVotes[player.id] = side;
  const pending = lrVoters(s).filter(p => p.connected && !s.lrVotes[p.id]);
  if (pending.length) return true;
  resolveRound(s, rng);
  return true;
}

/** Majority left/right call; a tie goes to the earliest-seated voter.
 *  No votes at all = no call (no bonus). */
function lrCallOf(s: GameState): Side | null {
  const votes = lrVoters(s).filter(p => s.lrVotes[p.id]);
  if (!votes.length) return null;
  const left = votes.filter(p => s.lrVotes[p.id] === 'left').length;
  const right = votes.length - left;
  if (left === right) return s.lrVotes[votes[0].id];
  return left > right ? 'left' : 'right';
}

/** Reveal: score the dial, award the left/right point (blocked by a
 *  bullseye), record the round, and open the reveal stage. */
function resolveRound(s: GameState, rng: () => number): void {
  const raw = pointsFor(s.dial, s.target);
  const bullseye = raw === 4;
  const points = s.mode === 'coop' && bullseye ? 3 : raw;
  const call = s.mode === 'coop' ? null : lrCallOf(s);
  const trueSide: Side = s.target < s.dial ? 'left' : 'right';
  const lrPoint = !bullseye && call !== null && call === trueSide;
  s.scores[s.activeTeam] += points;
  if (lrPoint) s.scores[(1 - s.activeTeam) as 0 | 1] += 1;
  if (s.mode === 'coop') {
    s.cardsLeft -= 1;
    if (bullseye) s.cardsLeft += 1;
  }
  const other = (1 - s.activeTeam) as 0 | 1;
  const catchUp = s.mode === 'teams' && bullseye && s.scores[s.activeTeam] < s.scores[other];
  s.rounds.push({
    spectrumIdx: s.spectrumIdx, psychicId: s.psychicId ?? '',
    activeTeam: s.activeTeam, clueText: s.clueText, clueBankIdx: s.clueBankIdx,
    target: s.target, dial: s.dial, points, lrCall: call, lrPoint, catchUp,
  });
  pushFeed(s, { kind: 'reveal', by: s.psychicId ?? undefined, points, lrPoint });
  s.stage = 'reveal';
  armClock(s, REVEAL_SECONDS);
}

/** After the reveal: end the game or open the next round. */
export function nextRound(s: GameState, rng: () => number = Math.random): void {
  if (s.phase !== 'playing' || s.stage !== 'reveal') return;
  const last = s.rounds[s.rounds.length - 1];
  if (s.mode === 'coop') {
    if (s.cardsLeft <= 0) { endGame(s, null); return; }
    openRound(s, rng);
    return;
  }
  const [a, b] = s.scores;
  const other = (1 - s.activeTeam) as 0 | 1;
  if (s.suddenDeath) {
    // Rulebook sudden death is PAIRED: each team takes one turn, then
    // the points gained across the pair (wedge + left/right) decide.
    // Completing only one turn never ends the game.
    s.sdGains[s.activeTeam] += last?.points ?? 0;
    s.sdGains[other] += last?.lrPoint ? 1 : 0;
    s.sdTurns[s.activeTeam] = true;
    if (s.sdTurns[0] && s.sdTurns[1]) {
      if (s.sdGains[0] !== s.sdGains[1]) {
        endGame(s, s.sdGains[0] > s.sdGains[1] ? 0 : 1);
        return;
      }
      s.sdGains = [0, 0];
      s.sdTurns = [false, false];
    }
    s.activeTeam = other;
    openRound(s, rng);
    return;
  }
  if (a >= WIN_SCORE || b >= WIN_SCORE) {
    if (a === b) {
      s.suddenDeath = true;
      s.sdGains = [0, 0];
      s.sdTurns = [false, false];
      s.activeTeam = other;
      openRound(s, rng);
      return;
    }
    endGame(s, a > b ? 0 : 1);
    return;
  }
  if (!last?.catchUp) s.activeTeam = (1 - s.activeTeam) as 0 | 1;
  openRound(s, rng);
}

/** The Psychic (or host) skips the rest of the reveal. */
export function skipReveal(s: GameState, player: Player, rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.stage !== 'reveal') return false;
  if (player.id !== s.psychicId && !player.isHost) return false;
  nextRound(s, rng);
  return true;
}

/** Mark a disconnected guesser ready / voter abstained so the table
 *  never waits on a ghost. */
export function markReady(s: GameState, playerId: string, rng: () => number = Math.random): void {
  const p = byId(s, playerId);
  if (!p) return;
  if (s.stage === 'guess') readyDial(s, p, rng);
  else if (s.stage === 'leftright') {
    const pending = lrVoters(s).filter(x => x.connected && !s.lrVotes[x.id]);
    if (!pending.length) resolveRound(s, rng);
  }
}

/** Timer defaults for forgotten actions (never a silent skip). */
export function autoStep(s: GameState, rng: () => number = Math.random): void {
  if (s.phase !== 'playing' || !s.stage) return;
  switch (s.stage) {
    case 'clue': {
      const psychic = byId(s, s.psychicId);
      if (psychic) giveClue(s, psychic, '', nearestBankClue(s));
      return;
    }
    case 'guess':
      lockDial(s, rng);
      return;
    case 'leftright':
      resolveRound(s, rng);
      return;
    case 'reveal':
      nextRound(s, rng);
      return;
  }
}

/* ---------- state views ---------- */

/** Public state: NEVER carries the hidden target before the reveal
 *  stage, and never the individual left/right votes before it. */
export function publicState(s: GameState) {
  const revealed = s.stage === 'reveal' || s.phase === 'results';
  const last = s.rounds[s.rounds.length - 1];
  return {
    roomCode: s.roomCode, phase: s.phase, config: s.config, mode: s.mode,
    stage: s.stage, scores: s.scores, activeTeam: s.activeTeam,
    psychicId: s.psychicId, spectrumIdx: s.spectrumIdx,
    clueText: s.clueText, clueBankIdx: s.clueBankIdx, dial: s.dial,
    readyIds: s.readyIds,
    lrVotedIds: Object.keys(s.lrVotes),
    cardsLeft: s.cardsLeft, suddenDeath: s.suddenDeath,
    sdGains: s.sdGains, sdTurns: s.sdTurns,
    /** The just-revealed round (target included) during reveal/results. */
    reveal: revealed && last ? last : null,
    rounds: s.rounds,
    feed: s.feed, winner: s.winner, round: s.round,
    turnEndsAt: s.turnEndsAt, chat: s.chat,
    players: s.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar ?? null, isHost: p.isHost,
      connected: p.connected, team: p.team, isBot: !!p.isBot,
    })),
  };
}

/** Rulebook silence: from seeing the target until the reveal, the
 *  Psychic may not communicate at all — no chat, no reactions, no
 *  voice. The host engine drops their chat; the client mutes voice. */
export function psychicSilenced(s: GameState, playerId: string): boolean {
  return s.phase === 'playing' && s.stage !== null && s.stage !== 'reveal' && s.psychicId === playerId;
}

export function privateState(s: GameState, me: Player) {
  return {
    /** Only the Psychic ever receives the target, and only while the
     *  round is live (the reveal makes it public for everyone). */
    target: s.phase === 'playing' && s.psychicId === me.id && s.stage !== 'reveal' ? s.target : null,
    myTeam: me.team,
  };
}
