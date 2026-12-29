# Cờ Vua Chiến Binh

Cờ vua 3D cho macOS. Trên bàn là bộ quân cờ cổ điển; khi một quân ăn quân khác, camera áp sát,
hai quân hoá thành chiến binh và giao đấu, quân bị ăn là quân thua. Chơi với máy (5 cấp độ),
hai người một máy, hoặc hai máy cùng Wi-Fi.

Cùng kho mã này còn có hai game anh em, dùng chung giao diện và tính năng: **[Cờ Tướng Chiến Binh và Cờ Vây Chiến Binh](#cờ-tướng-và-cờ-vây)**,
cài được trên cả macOS và Windows.

Dựng trên [King's Gambit](https://github.com/ade5791/rork-medieval-3d-chess) (MIT). Nguồn và giấy phép: xem `CREDITS.md`.

## Cài đặt

Bản cài: `desktop/dist/Co Vua Chien Binh-1.0.0-universal.dmg` (chạy trên cả Mac Apple Silicon và Intel).

1. Mở file `.dmg`, kéo **Co Vua Chien Binh** vào thư mục Applications.
2. Lần đầu mở trên một máy khác máy đã build: bấm chuột phải vào ứng dụng, chọn **Open**. Ứng dụng không có chữ ký
   Apple Developer nên Gatekeeper sẽ chặn nếu mở bằng cách bấm đúp. Cách khác:
   `xattr -dr com.apple.quarantine "/Applications/Co Vua Chien Binh.app"`.
3. Khi macOS hỏi quyền **Mạng nội bộ (Local Network)**, chọn Cho phép. Thiếu quyền này thì không chơi qua Wi-Fi được.
   Mỗi lần cài bản build mới macOS có thể hỏi lại.

## Chế độ chơi

| Chế độ | Mô tả |
| --- | --- |
| Đấu với máy | Mới bắt đầu, Dễ, Trung bình, Khó, Chuyên gia. Hai cấp cao nhất dùng Stockfish. |
| Hai người | Hai người chơi trên cùng một máy, camera xoay theo lượt. |
| Chơi qua mạng LAN | Một máy **Tạo phòng**, máy kia **Vào phòng**. Phòng tự hiện trong danh sách; nếu không thấy, gõ địa chỉ IP hiện trên màn hình chủ phòng. |
| Trình diễn | Hai máy tự đấu với nhau. Nút **X đỏ** ở góc trên bên phải thoát về menu (vẫn hiện khi ẩn giao diện để quay phim). |

### Học cờ

Nút **Học cờ** trên menu mở Trường cờ: 60 bài tự học, đi từ người chưa biết gì tới nâng cao, chia ba cấp độ và 13 chương:

- **Cơ bản** (21 bài): làm quen quân cờ, nước đi đặc biệt, chiếu và chiếu hết (hết nước đi là hoà, chiếu hết bằng hai Xe,
  chiếu hết hàng cuối), đòn chiến thuật (giá trị quân cờ, đòn đánh đôi), mở đầu ván cờ.
- **Trung cấp** (28 bài): các thế khai cuộc (Ý, Tây Ban Nha, Scotland, Gambit Hậu, London, cách gặp Phòng thủ Sicilia,
  Pháp và Ấn Độ cổ), bẫy khai cuộc (chiếu hết kẻ khờ, chiếu hết học trò và cách chống, bẫy Légal, đòn Gan Rán), chiến
  thuật trung cuộc (tấn công mở, chiếu đôi, loại bỏ quân bảo vệ, đánh lạc hướng, dụ quân, tấn công quân bị ghim), các thế
  phòng thủ (cứu quân, mở lối thoát cho Vua, hơn quân thì đổi quân, chiếu mãi để hoà, thí quân để hoà), tàn cuộc cơ bản
  (chiếu hết bằng Hậu, bằng Xe, quy tắc hình vuông, thế đối Vua).
- **Nâng cao** (11 bài): các thế tấn công (Hậu–Tịnh nhắm h7, bốn thế chiếu hết mẫu, chiếu hết ngạt, hai Xe trên hàng bảy,
  món quà Hy Lạp), chiến lược trung cuộc (cột mở, hàng bảy, tiền đồn), tàn cuộc nâng cao (phá vỡ hàng Tốt, thế Lucena,
  thế Philidor).

Người học luôn cầm quân Trắng, nên các phòng thủ của Đen (Sicilia, Pháp, Ấn Độ cổ) được dạy từ phía Trắng: cách đối phó
với chúng. Mọi thế cờ và mọi đáp án được kiểm bằng luật cờ trong `lessons.test.ts`; `node tools/lesson-check.mjs` hỏi thêm
Stockfish về từng bước. Mỗi bài đặt một thế cờ lên bàn 3D và yêu cầu một nước đi;
đi sai thì xếp lại và thử tiếp, có nút Gợi ý làm sáng ô cần đi. Không sai và không dùng gợi ý được 3 sao.

**Cô giáo giảng bằng giọng nói.** Mỗi bài mở đầu bằng lời chào và lời giới thiệu, rồi đọc từng yêu cầu; đi đúng thì khen,
đi sai thì động viên, hết bài thì chúc mừng và hẹn bài sau. Tiếng Việt dùng giọng "Nữ · Bắc · Tin tức", tiếng Anh dùng
giọng nữ nhẹ nhàng Kokoro "Heart". Cả trường chỉ dùng đúng một giọng đó cho mỗi ngôn ngữ, không bao giờ dùng giọng của máy. Nhạc nền tự nhỏ hẳn lại khi cô đang nói. Nút loa trên bảng bài học bật/tắt giọng, nút
loa cạnh câu hỏi cho nghe lại.

**Gọi tên người học.** Trường cờ hỏi tên người chơi (hoặc đặt ở mục Thành tích). Có tên rồi thì cô luôn gọi tên:
"Chào Po!", "Giỏi lắm, Po!", "Làm rất tốt, Po!", "Tạm biệt, hẹn gặp Po ở bài tập tiếp theo!". Lời giảng cố định là
clip thu sẵn trong `web/public/voice/`; câu có tên thì không thu sẵn được nên được đọc lúc chạy và lưu lại cho lần sau:

| Ngôn ngữ | Câu có tên được đọc bằng | Khi không có |
| --- | --- | --- |
| Tiếng Anh | Chính giọng Kokoro "Heart", chạy ngay trong ứng dụng, không cần mạng (cần `web/public/voice-model/`, xem Phát triển) | Câu thu sẵn không có tên, cùng giọng |
| Tiếng Việt | Chính giọng "Nữ · Bắc · Tin tức", nếu máy có dịch vụ MediaForge đang chạy (`COVUA_VOICE_URL`, mặc định `http://127.0.0.1:8765`) | Câu thu sẵn không có tên, cùng giọng |

Lần đầu gặp một cái tên, câu có tên được chuẩn bị ở nền (tiếng Anh vài giây một câu, tiếng Việt lâu hơn); trong lúc
chờ, và trên máy không tạo được câu có tên, cô nói câu thu sẵn không có tên ("Chào bạn!", "Giỏi lắm!"). Lời khen vì thế
luôn cùng một giọng với phần còn lại của bài học.

### Thành tích và xếp hạng

Mọi ván **đấu với máy** đều được tính điểm cho người chơi đang chọn. Điểm quyết định danh hiệu, từ Tân binh tới Vua cờ
(10 bậc). Thắng cấp càng cao càng nhiều điểm (10, 20, 40, 70, 120); hoà được 30%; thua vẫn được 2 điểm; thắng mà có đi lại
thì được một nửa. Có 38 huy hiệu (chưa kể 16 huy hiệu thi đấu giải) theo số trận thắng, đối thủ đã hạ, tốc độ (tính bằng số nước đi và thời gian nghĩ của người
chơi, không tính hoạt cảnh), cách thắng (chiếu hết bằng quân nào, phong cấp, nhập thành, giữ được Hậu...), chuỗi thắng,
tinh thần kiên trì và việc học ở Trường cờ. Nút **Thành tích** hiện danh hiệu, thống kê và toàn bộ huy hiệu, và cho thêm
tới 8 người chơi, mỗi người một bảng thành tích riêng. Ván hai người, LAN và trình diễn không tính điểm.

### Thi đấu giải

Nút **Thi đấu giải** ở menu mở sáu giải, từ thấp lên cao. Muốn vào giải trên phải từng vô địch giải ngay dưới.

| Giải | Đối thủ máy | Trình độ | Số vòng | Đồng hồ |
| --- | --- | --- | --- | --- |
| Lớp | 11 | 2 Mới bắt đầu, 7 Dễ, 2 Trung bình | 5 | 15 phút + 10 giây |
| Trường | 13 | 3 Dễ, 7 Trung bình, 3 Khó | 5 | 15 phút + 10 giây |
| Thành phố | 17 | 4 Trung bình, 9 Khó, 4 Rất khó | 6 | 25 phút + 10 giây |
| Quốc gia | 21 | 5 Khó, 11 Rất khó, 5 Chuyên gia | 7 | 25 phút + 10 giây |
| Châu Á | 25 | 4 Rất khó, 19 Chuyên gia, 2 Siêu đại kiện tướng | 8 | 45 phút + 15 giây |
| Thế giới | 29 | toàn Siêu đại kiện tướng (Stockfish dốc toàn lực, nghĩ 3 giây mỗi nước) | 9 | 45 phút + 15 giây |

- **Thể thức:** hệ Thuỵ Sĩ. Mỗi vòng gặp một đối thủ cùng điểm chưa từng gặp, màu quân được chia cân bằng. Thắng 1, hoà ½,
  thua 0; bằng điểm thì xét Buchholz, rồi Sonneborn-Berger, rồi số ván thắng. Ván của người chơi là ván thật; ván giữa
  hai máy được định đoạt theo trình độ và lưu lại. Đây là bản rút gọn của hệ Thuỵ Sĩ, không phải thuật toán bốc thăm
  "Dutch" đầy đủ của FIDE.
- **Luật trong ván giải:** có đồng hồ cộng giây, hết giờ là thua (hoà nếu đối thủ không còn đủ quân chiếu hết); luật chạm quân
  phải đi là một công tắc, mặc định tắt (bật trong Cài đặt hoặc trong Thể lệ thi đấu; khi tắt thì được đặt quân xuống
  và chọn quân khác); đi nước sai luật lần đầu bị cảnh cáo và đối thủ được cộng 2 phút, lần thứ hai bị xử thua; không đi lại. Mọi
  lỗi được ghi vào biên bản ván đấu. Lặp thế ba lần và luật 50 nước được xử hoà tự động (luật FIDE yêu cầu kỳ thủ tự đòi).
- **Lưu và tiếp tục:** ván đang đấu được lưu sau mỗi nước, kể cả đồng hồ và số lỗi; có thể hoãn ván rồi đấu tiếp lần
  sau. Rút khỏi giải, hoặc tham gia giải mới khi giải cũ chưa xong, thì các trận chưa đấu bị xử thua bỏ cuộc và giải cũ
  vẫn nằm trong lịch sử (giữ 12 giải gần nhất cho mỗi người chơi).
- **Phân tích:** sau mỗi ván, Stockfish chấm từng nước: Thiên tài, Tốt nhất, Tốt, Chưa chính xác, Sai lầm, Sai lầm
  nghiêm trọng, kèm nước nên đi và độ chính xác của hai bên. "Thiên tài" là nước tốt nhất có thí quân khi ván cờ chưa
  thắng rõ. Mỗi nước chỉ được nghĩ rất ngắn nên kết quả để tham khảo.
- **Phần thưởng:** mỗi giải có cúp cho nhà vô địch và huy chương cho ba hạng đầu, giải càng cao cúp càng lộng lẫy; thêm
  bốn huy hiệu (đấu hết một giải, fair-play, vô địch bất bại, toàn thắng). Vô địch được danh hiệu của giải (Vô địch lớp
  ... Vô địch thế giới) hiện ở menu, và 60 đến 1200 điểm xếp hạng. Mỗi ván giải cũng tính điểm như một ván đấu với máy.

Trong Cài đặt: đổi ngôn ngữ (Tiếng Việt / English), chọn thời đại của chiến binh (Trung cổ, La Mã, Nhật Bản, Ai Cập),
chiến trường, mức đồ hoạ, âm lượng nhạc nền, bật/tắt hoạt cảnh giao đấu.

## Giao đấu

Kịch bản mỗi trận nằm ở `web/src/core/duel.ts`:

- **Mỗi loại quân một lối đánh.** Tốt đâm nhanh và luôn áp sát; Mã nhảy chém và vòng sang sườn; Tịnh bắn một tia phép từ xa;
  Xe đứng trụ, nện búa xuống nền; Hậu lơ lửng, bắn loạt phép; Vua đứng thẳng, giáng một đòn phán quyết.
- **Hai phe hai trường phái.** Trắng giữ thế, để đối phương ra đòn trước, đỡ rồi phản đòn một nhát. Đen hô xung trận,
  ra đòn trước, đánh đòn kép và né thay vì đỡ.
- **Cờ quyết định thắng thua.** Quân đi ăn luôn tung đòn kết liễu, quân bị ăn luôn gục. Quân càng lớn thì trận càng dài.

### Phong cách chiến đấu

Trong Cài đặt có mục **Phong cách chiến đấu** (mã: `web/src/core/fightStyle.ts`):

| Phong cách | Khi giao đấu |
| --- | --- |
| Chiến binh (mặc định) | Như trên: mỗi quân là một chiến binh của đạo quân mình. |
| Binh chủng | Quân cờ sống bằng kim loại, mỗi quân một dũng sĩ. **Tốt** là lính giáp trơn đánh tay không. **Mã** đội mũ đầu ngựa, chân móng sắt, cầm thương dài xung phong. **Tịnh** đội mũ nhọn của quân Tịnh, hai cẳng tay là hai lưỡi đao, sau đầu có vầng hào quang thép. **Xe** là một toà tháp biết đi: tường gạch, lỗ châu mai, hai tấm khiên lớn và họng pháo giữa ngực. **Hậu** là phù thuỷ đội vương miện nhọn, áo choàng dài, tung cả loạt phép nhiều màu. **Vua** cao lớn nhất, đội vương miện có thánh giá, khoác áo choàng, cầm đại kiếm. |

Cả sáu thân hình được dựng bằng mã (`web/src/scene/beasts.ts`): giáp tiện tròn, tấm cắt vát cạnh, có khớp hông, gối, vai,
khuỷu, cổ và eo để bước đi, lấy đà và ra đòn. Không dùng mô hình tải về hay mô hình do AI sinh. Ý tưởng "quân cờ hoá thành
dũng sĩ kim loại" lấy cảm hứng từ truyện phiêu lưu; hình dáng từng quân là thiết kế riêng của game, dựa trên chính quân cờ
cổ điển mà nó đại diện. Xem cả sáu thân hình cạnh nhau: `bun run dev` rồi mở `/tools/beast-gallery.html`.
Phong cách chỉ đổi hình và hiệu ứng: ai đánh lúc nào, ai thắng vẫn do `duel.ts` quyết định, nên hai máy chơi LAN có thể
chọn hai phong cách khác nhau mà vẫn thấy cùng một trận.

## Cờ Tướng và Cờ Vây

Hai ứng dụng riêng, mỗi ứng dụng có thành tích và cài đặt của mình. Bản thiết kế: [`docs/SDD-CO-TUONG-CO-VAY.md`](docs/SDD-CO-TUONG-CO-VAY.md).

| | macOS 12 trở lên (Apple Silicon và Intel) | Windows 10/11 64-bit |
| --- | --- | --- |
| Cờ Tướng | `desktop/dist-xiangqi/Co Tuong Chien Binh-1.0.0-universal.dmg` | `desktop/dist-xiangqi/Co Tuong Chien Binh-1.0.0-win-x64.exe` |
| Cờ Vây | `desktop/dist-go/Co Vay Chien Binh-1.0.0-universal.dmg` | `desktop/dist-go/Co Vay Chien Binh-1.0.0-win-x64.exe` |

- **macOS:** kéo ứng dụng vào Applications, lần đầu bấm chuột phải rồi chọn **Open** (giống bản cờ vua ở trên).
- **Windows:** chạy file `.exe`. Bộ cài không có chữ ký số nên SmartScreen sẽ hỏi: chọn **More info**, rồi **Run anyway**.
  Khi tạo phòng LAN lần đầu, tường lửa hỏi quyền: chọn **Private networks**.
- Máy Mac và máy Windows dùng chung một giao thức LAN; chưa thử trực tiếp hai máy với nhau.
- Nên có card đồ hoạ (kể cả loại tích hợp): không có thì game vẫn chạy nhưng rất chậm.

| | Cờ Tướng | Cờ Vây |
| --- | --- | --- |
| Đấu với máy, 5 cấp | Ba cấp đầu là máy tự viết, hai cấp cao dùng Fairy-Stockfish | Hai cấp đầu là máy tự viết, ba cấp trên dùng mạng KataGo nhỏ với tìm kiếm cây tự viết |
| Bàn cờ | 9x10 | 9x9, 13x13, 19x19 |
| Ăn quân | Bảy loại quân hoá bảy chiến binh | Quân vừa đặt hoá chiến binh, hạ cả đám quân bị bắt |
| Mặt quân | Chữ Hán, chữ cái, hình vẽ | Đánh dấu nước cuối, đánh số nước, không đánh dấu |
| Trường cờ có giọng giảng Việt và Anh | 39 bài | 36 bài |
| Luật cần biết | Hết nước đi là thua; chiếu mãi là thua; "đuổi quân mãi" xử hoà | Luật Trung Quốc, komi 7,5; hai lần bỏ lượt thì tính điểm |

Hai người một máy, chơi LAN, trình diễn, đồng hồ, đi lại, thành tích, sáu giải đấu và phân tích ván đều có như bản cờ vua.
Khác với cờ vua: chỉ có một phong cách chiến binh (kim loại, dựng bằng mã), không có bốn thời đại.

```sh
cd web && bun install && bun run dev:xiangqi            # hoặc dev:go: chạy trong trình duyệt
cd web && bun run test:xiangqi && bun run test:go       # luật, máy, bài học, giọng nói
cd desktop && npm install && npm run dist:xiangqi       # hoặc dist:go: build web, ra cả .dmg và .exe (cần máy Mac)
cd desktop && npm run dist:xiangqi:win                  # chỉ bộ cài Windows, build được trên Mac hoặc Windows
cd desktop && node test/packaged-games.mjs --game xiangqi   # chơi thử ứng dụng đã đóng gói
cd web && bun --tsconfig-override tsconfig.go.json tools/voice/dump-lines.ts && node tools/voice/record.mjs --game go --lang vi   # thu lại giọng
```

## Phát triển

Cần Node 20+, npm và [bun](https://bun.sh).

```sh
cd web && bun install && bun run dev      # chạy game trong trình duyệt
cd web && bunx vitest run                 # test
cd web && node tools/fight-style-check.mjs  # phong cách Binh chủng trên bàn cờ thật, ảnh chụp ra web/reports/fight
cd web && node tools/pick-check.mjs         # bấm chọn ô ở góc nhìn mặc định: ô đích sau lưng quân đứng trước vẫn bấm trúng
cd web && node tools/voice/fetch-model.mjs # đưa mô hình giọng Anh (~115 MB, không nằm trong git) vào public/voice-model
cd web && bun tools/voice/dump-lines.ts && node tools/voice/record.mjs --lang vi   # thu lại clip khi sửa lời giảng
cd web && node tools/voice/record.mjs --lang en                                    # (tiếng Việt cần MediaForge, tiếng Anh thì không)
cd web && node tools/voice/probe-english-name.mjs  # kiểm tra giọng Anh đọc được câu có tên trong trình duyệt, không gọi mạng
cd desktop && npm install && npm run dist # build web rồi đóng gói .dmg universal
cd desktop && npm run test:app            # kiểm tra ứng dụng đã đóng gói (LAN, mDNS, hiển thị)
cd desktop && node test/duel-in-app.mjs   # kiểm tra hoạt cảnh giao đấu và Stockfish trong ứng dụng
cd web && node tools/flow-tournament.mjs   # luồng thi đấu giải trên trình duyệt thật (thêm --electron <exe> để chạy trong ứng dụng)
cd web && node tools/flow-school-ranked.mjs --electron "../desktop/dist/mac-universal/Co Vua Chien Binh.app/Contents/MacOS/Co Vua Chien Binh"
                                          # bài học, thưởng khi thắng máy, lưu thành tích qua lần mở lại
```

Cấu trúc: `web/` là game (React, three.js), `server/` là relay WebSocket dùng cho LAN (và luật cờ tướng, cờ vây trong
`server/rules/`), `desktop/` là vỏ Electron và bộ đóng gói. Chi tiết phần desktop: `desktop/README.md`.
