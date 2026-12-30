# SDD: Cờ Tướng Chiến Binh và Cờ Vây Chiến Binh

Tài liệu thiết kế phần mềm cho hai game mới, xây từ nền của Cờ Vua Chiến Binh. Trạng thái: bản 1.0, 29/12/2026.

> **Cập nhật 30/12/2026.** Quyết định Q1 đã đổi: ba trò cờ, cùng trường Rubik, nay nằm trong **một ứng dụng** (cờ vua mở
> đầu tiên, các trò kia ở hàng "Khám phá thêm"). Lý do bộ cài nặng không còn: nhạc và mô hình giọng dùng chung chỉ đóng gói
> một lần. Mỗi trò vẫn giữ địa chỉ, thành tích, dịch vụ mDNS và cổng riêng như mô tả bên dưới. Cách gộp: `desktop/README.md`,
> mục "Several games in one shell". Phần còn lại của tài liệu này vẫn đúng với mã của hai trò.

## 1. Mục tiêu và phạm vi

1. Hai ứng dụng desktop riêng: **Cờ Tướng Chiến Binh** và **Cờ Vây Chiến Binh**, có bộ tính năng tương đương bản cờ vua (bảng ở mục 3).
2. Mỗi game có bộ cài cho **macOS** (DMG universal: Apple Silicon và Intel) và **Windows 10/11 64-bit** (NSIS `.exe`).
3. Chơi được không cần mạng. Chơi hai máy qua LAN, kể cả một máy Mac với một máy Windows.
4. Ứng dụng cờ vua giữ nguyên tính năng, và bộ test cờ vua phải vẫn xanh. Sáu thay đổi có chủ ý ở phần dùng chung: nhận ra máy Windows không có card đồ hoạ để vẽ nhẹ; địa chỉ phòng LAN không còn ưu tiên card mạng ảo của Windows; khi card đồ hoạ khởi động lại thì hình 3D tự trở lại và thông báo tự mất (trước đây phải tải lại, mất ván); sửa lỗi ván LAN không bao giờ bắt đầu (lỗi có sẵn từ trước), nhãn phòng dời xuống dưới đồng hồ, thông báo người chơi vào/ra phòng theo ngôn ngữ đang chọn.

Ngoài phạm vi: chơi qua Internet, bản điện thoại, chữ ký số của Apple hay Microsoft (cần chứng chỉ trả phí của chủ dự án), cập nhật tự động.

## 2. Các quyết định chính

| # | Quyết định | Vì sao | Đã loại |
| --- | --- | --- | --- |
| Q1 | Hai ứng dụng riêng, chung một bộ khung mã (`web/src/kit`) | Người dùng yêu cầu "2 game nữa"; mỗi game có tên, biểu tượng, thành tích riêng | Một ứng dụng gộp ba game: bộ cài nặng 500 MB và phải sửa bản cờ vua |
| Q2 | Giao diện dùng chung với cờ vua; bộ điều khiển ván và sân khấu 3D viết mới | Giao diện chỉ cần một ảnh chụp trạng thái nên cắm game nào cũng được, và ba game luôn giống tính năng nhau. `GameController`/`SceneEngine` thì gắn chặt với `chess.js`, SAN và 6 loại quân | Chép giao diện thành bản thứ hai: hai bản sẽ lệch nhau. Tổng quát hoá cả sân khấu cờ vua: rủi ro cao cho bản đang chạy tốt |
| Q3 | Luật chơi viết bằng JavaScript thuần trong `server/rules/`, giao diện và máy chủ LAN dùng **cùng một file** | Relay chạy Node ESM, không đọc được `.ts`; một nguồn luật thì hai bên không thể lệch nhau | Viết luật hai lần |
| Q4 | Cờ tướng: máy cấp cao dùng Fairy-Stockfish (WASM, GPL-3, file riêng) | Tương đương vai trò Stockfish bên cờ vua; đã chạy thử, perft(3) = 79 666 | Chỉ dùng máy tự viết |
| Q5 | Cờ vây: máy dùng mạng KataGo nhỏ `g170-b6c96` (3,8 MB) với tìm kiếm cây tự viết | Đã đổi sang ONNX và chạy thử: bàn 9x9 trống chọn thiên nguyên, 19x19 chọn sao/tiểu mục, tỉ lệ thắng 50/50 | GNU Go WASM (yếu hơn, không có gói sẵn), MCTS thuần (rất yếu trên 19x19) |
| Q6 | Cảnh giao đấu dùng chiến binh dựng bằng mã, không kèm mô hình GLB | Bộ cài nhỏ hơn hẳn (cờ vua 507 MB, trong đó mô hình 212 MB); đúng phong cách "Binh chủng" đã được chọn | Kèm 4 bộ mô hình theo thời đại |
| Q7 | Giao thức LAN giữ nguyên khung, nước đi là một chuỗi *hành động* | Cờ vây cần "bỏ lượt", "đánh dấu quân chết", "đồng ý kết quả" | Giao thức mới |

## 3. Ma trận tính năng so với cờ vua

"Như cũ" = cùng cách hoạt động. "Điều chỉnh" = cùng mục đích, đổi cho hợp luật.

| Tính năng cờ vua | Cờ tướng | Cờ vây |
| --- | --- | --- |
| Đấu với máy, 5 cấp | Như cũ: 3 cấp máy tự viết, 2 cấp Fairy-Stockfish | Như cũ: 2 cấp máy tự viết (chơi thử ngẫu nhiên), 3 cấp trên mạng KataGo |
| Hai người một máy, xoay camera theo lượt | Như cũ | Như cũ (mặc định không xoay: bàn cờ vây nhìn phía nào cũng như nhau) |
| Chơi LAN, tự tìm phòng, gõ IP, nối lại khi rớt mạng | Như cũ | Như cũ, thêm chọn cỡ bàn khi tạo phòng |
| Trình diễn (máy đấu máy), tạm dừng, tốc độ, ẩn giao diện | Như cũ | Như cũ |
| Đồng hồ không/5/10/15 phút | Như cũ | Như cũ, dừng khi đang tính điểm |
| Đi lại | Như cũ | Như cũ |
| Chọn bên | Đỏ (đi trước) / Đen | Đen (đi trước) / Trắng |
| Chọn cỡ bàn | Không áp dụng | 9x9, 13x13, 19x19 |
| Phong cấp, nhập thành | Không áp dụng: luật không có | Không áp dụng |
| Hoạt cảnh giao đấu khi ăn quân | 7 loại quân, 7 chiến binh khác nhau | Quân vừa đặt hoá chiến binh, hạ đám quân bị bắt; đám càng lớn chiến binh càng mạnh |
| 4 thời đại, 2 phong cách chiến đấu | Điều chỉnh: một phong cách kim loại (Q6) | Điều chỉnh: như cờ tướng |
| 4 chiến trường, 4 mức đồ hoạ, tự hạ khi chậm | Như cũ | Như cũ |
| Huy hiệu trên đầu quân | Điều chỉnh thành **mặt quân**: chữ Hán, chữ Việt hoặc hình vẽ | Điều chỉnh thành **đánh số nước đi** và toạ độ |
| Bản đồ 2D, xoay 180°, các góc camera | Như cũ | Như cũ |
| Biên bản, chép ra bộ nhớ tạm | Ký hiệu Việt (P2-5) và Anh (C2=5); chép ký hiệu và FEN | Toạ độ (D4); chép SGF |
| Trường cờ có giọng cô giáo, gọi tên, 3 sao | 39 bài, 10 chương, 3 cấp | 36 bài, 9 chương, 3 cấp |
| Thành tích: 10 danh hiệu, huy hiệu, 8 người chơi | Như cũ, huy hiệu riêng của cờ tướng | Như cũ, huy hiệu riêng của cờ vây |
| Thi đấu 6 giải hệ Thuỵ Sĩ, hoãn ván, lịch sử, cúp | Như cũ | Như cũ; cỡ bàn tăng theo giải 9 → 13 → 19 |
| Chạm quân phải đi, phạt nước sai luật | Như cũ | Chạm quân không áp dụng (quân đặt là xong); phạt nước sai luật như cũ |
| Phân tích từng nước sau ván giải | Fairy-Stockfish | Mạng KataGo |
| Tiếng Việt / English, nhạc, âm lượng | Như cũ | Như cũ |

## 4. Kiến trúc

```
server/rules/xiangqi.js, go.js   luật chơi (JS thuần, có .d.ts)
server/boardRoom.js              phòng LAN cho game mới, kế thừa Room
        │ dùng chung
web/src/kit/                     bộ khung: ván đấu, thành tích, giải, LAN, giao diện, sân khấu 3D
web/src/xiangqi/  web/src/go/    phần riêng mỗi game: máy đánh, bàn và quân 3D, bài học, chữ
web/src/{core,scene,audio,net,ui}  mô-đun cờ vua trung tính, được import lại
web/games/<game>/index.html      điểm vào của mỗi game; vite.games.config.ts build ra dist-<game>
desktop/                         một vỏ Electron, đọc cấu hình game trong package.json đã đóng gói
```

### 4.0 Cách một game cắm vào giao diện chung

Mã dùng chung import từ `@game/…`. Đây là bí danh lúc build, trỏ tới thư mục của game đang build, nên gói của game này không chứa mã của game kia.

| Tệp trong `web/src/{chess,xiangqi,go}/` | Nội dung |
| --- | --- |
| `messages.ts` | Tên game, tên bên, tên quân, lời giao diện riêng, tiền tố lưu trữ |
| `badges.ts` | Huy hiệu theo ván, huy hiệu trường cờ, danh hiệu cao nhất, cách tóm tắt một ván |
| `grades.ts` | Sức máy của 7 hạng đối thủ trong giải |
| `lessons.ts` | Bài học và bộ chấm bài |
| `definition.tsx` | Tạo ván, tạo sân khấu 3D, bàn cờ nhỏ, thể lệ, tuỳ chọn riêng, phần HUD riêng |

Kiểu chung của các tệp này nằm ở `web/src/kit/contract.ts`. Với cờ vua, các tệp chỉ xuất lại mã đang có.

Sân khấu tự dời bàn cờ sang phải khi bảng bài học mở (`keepClear`), để bảng không che góc bàn.

| Phần của khung (`web/src/kit/`) | Vai trò | Thay cho (cờ vua) |
| --- | --- | --- |
| `core/controller.ts` | Ván đấu theo *hành động*, cùng phương thức công khai với `GameController` | `core/gameController.ts` |
| `core/analyst.ts` | Phân tích từng nước | `ai/analyst.ts` |
| `scene/stage.ts` | Máy quay, ánh sáng, chiến trường, chất lượng, bản đồ 2D, mở màn | phần tương ứng của `scene/sceneEngine.ts` |

Dùng lại nguyên: `ui/*`, `net/*`, `audio/*`, `core/{progress,profileStore,tournament,tournamentStore,analysis,fairPlay,narration}`, `scene/{battlefield,jungle,environment,postfx,quality,arena,effects,strikes,spells,textures,detail,tween}`.

### 4.1 Hợp đồng luật chơi (`BoardGame`)

Mỗi game là một lớp có cùng giao diện; phần khung chỉ biết giao diện này.

| Thành viên | Ý nghĩa |
| --- | --- |
| `play(action, side?)` | Thực hiện một hành động. Trả về bản ghi nước đi, hoặc `null` nếu sai luật. Không bao giờ ném lỗi với dữ liệu lạ. |
| `undo()` | Lùi một nước |
| `turn()`, `phase()` | Bên đi; `play` hoặc `scoring` (chỉ cờ vây) |
| `outcome()` | `null` hoặc `{ winner, reason, score? }` |
| `fen()`, `load(code)` | Toàn bộ thế cờ thành chuỗi và ngược lại |
| `moves` | Danh sách nước đã đi: hành động, quân, ô, quân bị ăn, chiếu |

Phía được mã hoá `w`/`b` để dùng lại thành tích, giải đấu và giao thức. Cờ tướng: `w` = Đỏ. Cờ vây: `b` = Đen, đi trước.

### 4.2 Luật cờ tướng được cài

- Đủ cách đi 7 loại quân, cản chân Mã, chặn mắt Tượng, Tượng không qua sông, Tướng và Sĩ trong cung, Pháo cần ngòi, Tốt qua sông được đi ngang.
- Hai Tướng không được đối mặt. Không được để Tướng mình bị chiếu.
- Hết nước đi là **thua** (kể cả khi không bị chiếu), khác cờ vua.
- Lặp thế: một thế xuất hiện lần thứ ba thì xử. Nếu trong chu kỳ lặp chỉ một bên chiếu liên tục, bên đó **thua** (trường chiếu); còn lại **hoà**. Luật "đuổi quân mãi" (trường tróc) của liên đoàn châu Á rất phức tạp nên không cài; các thế đó xử hoà. Người chơi được báo rõ trong Thể lệ.
- Hoà khi 60 nước mỗi bên không ăn quân, hoặc cả hai bên không còn quân qua sông được (Xe, Mã, Pháo, Tốt).
- Toạ độ nội bộ: cột a–i, hàng 1–10 từ phía Đỏ, cùng quy ước với Fairy-Stockfish.

### 4.3 Luật cờ vây được cài

- Luật Trung Quốc: tính đất cộng quân sống, komi 7,5. Bàn 9, 13, 19.
- Cấm tự sát. Cấm lặp lại toàn bàn (positional superko), bao gồm luật ko thường.
- Hai lần bỏ lượt liên tiếp thì vào **pha tính điểm**. Máy đề xuất quân chết:
  - Đấu với máy và giải đấu: đề xuất là quyết định; người chơi chọn "Đồng ý" hoặc "Đấu tiếp". Người chơi không tự đánh dấu, vì ván này có tính điểm thành tích.
  - Hai người một máy: bấm vào đám quân để đổi sống/chết rồi đồng ý.
  - LAN: như trên, cả hai phải đồng ý; ai đổi dấu thì hai bên phải đồng ý lại.
- Đấu tiếp: bên đối phương của người yêu cầu đi trước.

### 4.4 Máy đánh

Chạy trong Web Worker để giao diện không đứng.

**Cờ tướng.** Ba cấp dưới dùng máy tự viết (alpha-beta, xếp nước, tìm tĩnh, bảng vị trí). Hai cấp trên dùng Fairy-Stockfish biến thể `xiangqi`. Bản WASM này chạy đa luồng nên trang phải có hai header `COOP: same-origin` và `COEP: require-corp`; giao thức `app://` thêm hai header này. Nếu không khởi động được thì lùi về máy tự viết ở độ sâu lớn nhất.

**Cờ vây.** `tools/go-net/convert.mjs` đổi mạng KataGo sang ONNX. Trình duyệt chạy bằng onnxruntime-web (WASM). Đầu vào 22 mặt phẳng và 19 giá trị theo đúng `fillRowV7` của KataGo, gồm cả dò thang (ladder). Tìm kiếm PUCT, ba cấp trên khác nhau ở số lượt tìm (1, 24, 400) và mức ngẫu nhiên có chủ đích. Hai cấp dưới chỉ chơi thử ngẫu nhiên và đôi lúc cố ý đi nước yếu. Nếu mạng không tải được thì lùi về MCTS thuần, và giao diện báo điều đó.

### 4.5 Giao thức LAN

Dùng lại relay, mã phòng, nối lại, đồng hồ. Thay đổi:

- `startRelay({ rules })`: mặc định là cờ vua. Game mới truyền vào hàm tạo phòng và hàm kiểm hình thức nước đi.
- Tin `create` có thêm `setup` tuỳ chọn (cỡ bàn).
- Trong tin `move`, trường `from` mang cả hành động (`h3e3`, `D4`, `pass`, `mark D4 …`, `accept`, `resume`).
- Mỗi game có loại dịch vụ mDNS và cổng riêng, nên các game không thấy phòng của nhau: cờ vua `covua-chess`/8787, cờ tướng `cotuong-lan`/8788, cờ vây `covay-lan`/8789.

Máy chủ phòng luôn là bên quyết định; máy khách chỉ gửi yêu cầu. Chỗ ngồi được xác nhận trước khi bàn cờ mở ra, nên `OnlineBridge` bắt đầu ván từ trạng thái mà `OnlineClient` đang giữ, không chờ tin `seated` lần nữa.

### 4.6 Lưu trữ

`localStorage` theo từng ứng dụng (thư mục dữ liệu Electron riêng cho mỗi game), nên thành tích ba game độc lập.

## 5. Đóng gói

| | macOS | Windows |
| --- | --- | --- |
| Dạng | DMG, universal | NSIS `.exe`, x64, có chọn thư mục cài, tạo lối tắt, gỡ cài đặt |
| Chữ ký | ad-hoc; lần đầu phải bấm chuột phải rồi Open | không ký; SmartScreen hỏi, chọn "More info" rồi "Run anyway" |
| Mạng LAN | macOS hỏi quyền Mạng nội bộ | Tường lửa Windows hỏi khi tạo phòng lần đầu, chọn Private networks |
| Lệnh (trong `desktop/`) | `npm run dist:xiangqi:mac`, `dist:go:mac` | `npm run dist:xiangqi:win`, `dist:go:win` |

Cả hai build được từ máy Mac: electron-builder 26 sửa tài nguyên `.exe` bằng thư viện JavaScript nên không cần Wine (đã thử). Vỏ Electron đọc trường `boardGame` trong `package.json` của gói để biết tên hiển thị, thư mục web, luật, dịch vụ mDNS và cổng. Không có trường này thì là cờ vua, như trước.

## 6. Kiểm thử

| Đối tượng | Cách kiểm |
| --- | --- |
| Luật cờ tướng | So danh sách nước hợp lệ với Fairy-Stockfish trên các thế ngẫu nhiên và perft; các ca riêng cho đối mặt Tướng, trường chiếu, hết nước |
| Luật cờ vây | Ca riêng cho bắt quân, tự sát, ko, superko, tính điểm; đối chiếu bằng một bản cài khác viết ngây thơ trên ván ngẫu nhiên |
| Máy đánh | Luôn trả nước hợp lệ; cấp trên thắng cấp dưới khi đấu thử |
| Bài học | Mọi thế hợp lệ, mọi đáp án được luật chấp nhận, gợi ý trùng đáp án, chuỗi bước nối được với nhau |
| Giọng nói | Mỗi câu có clip khớp mã băm, cả hai ngôn ngữ |
| LAN | Hai máy khách thật nối vào relay, chơi đến hết ván; thử nước sai luật, sai lượt. `lanBoard.test.ts`: hai bàn cờ thật trên một relay |
| Ứng dụng đã đóng gói | `desktop/test/packaged-games.mjs` chơi app thật: máy mạnh nhất trả lời, kết thúc ván, học một bài, một vòng giải và phân tích, đủ clip giọng nói, đi lại, chép biên bản, mất rồi có lại hình 3D, trình diễn, hai bản app chơi LAN với nhau tới hết ván (cờ vây: đánh dấu quân chết và cùng đồng ý) |
| Bộ cài Windows | `.github/workflows/games-desktop.yml` cài im lặng trên Windows thật, chạy cùng bộ kiểm trên, rồi gỡ cài đặt |
| Cờ vua | Toàn bộ test cũ vẫn xanh |

Test mới phải từng đỏ khi bỏ phần mã nó bảo vệ.

Đã kiểm trên Windows thật (30/12/2026, GitHub Actions `windows-latest`, lượt 52581591475): cả hai bộ cài `.exe` cài được, có trong Start Menu, qua đủ 26/26 mục của bộ kiểm và gỡ được. Máy đó không có card đồ hoạ, nên ván LAN ở đó là app thật đấu với một người chơi chạy bằng lệnh, ở cả vai chủ phòng lẫn vai khách, thay vì hai cửa sổ app.

Chưa kiểm (30/12/2026): Windows trên máy có card đồ hoạ; hai cửa sổ app đấu LAN với nhau trên Windows; một máy Mac chơi với một máy Windows; tự tìm phòng LAN qua mDNS ở hai game mới (macOS chặn quyền Mạng nội bộ, chỉ kiểm được cách gõ địa chỉ); Mac chip Intel.

Máy không có card đồ hoạ chơi được nhưng rất chậm: đo được 1–2 hình mỗi giây trên máy 4 nhân, dù game đã tự chọn mức hình thấp nhất.

## 7. Rủi ro

| Rủi ro | Xử lý |
| --- | --- |
| Không có máy Windows để chạy thử tại chỗ | Workflow GitHub Actions chạy trên Windows thật; cần chủ dự án cho phép đẩy mã lên GitHub |
| Fairy-Stockfish GPL-3 | Giữ là file riêng, nói chuyện qua UCI, kèm giấy phép, như Stockfish ở bản cờ vua |
| Máy yếu chạy mạng nơ-ron chậm | Giới hạn cả số lượt tìm và thời gian; hết giờ thì lấy nước tốt nhất đang có |
| Phông chữ Hán không có trên Windows tiếng Việt | Nhúng phông LXGW WenKai TC (OFL) đã cắt chỉ còn các chữ cần dùng |
