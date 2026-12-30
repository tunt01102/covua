# Cờ Vua Chiến Binh

Cờ vua 3D cho macOS và Windows. Trên bàn là bộ quân cờ cổ điển; khi một quân ăn quân khác, camera áp sát,
hai quân hoá thành chiến binh và giao đấu, quân bị ăn là quân thua. Chơi với máy (5 cấp độ),
hai người một máy, hoặc hai máy cùng Wi-Fi.

Cùng một ứng dụng còn có ba trò nữa để bé tự khám phá khi muốn: **[Cờ Tướng và Cờ Vây](#cờ-tướng-và-cờ-vây)**, dùng chung
giao diện và tính năng với cờ vua, và **[Trường Rubik](#trường-rubik)** dạy xoay khối từ 2x2 tới 7x7, Megaminx, Square-1 và khối Gương. Cờ vua là trò chính:
ứng dụng luôn mở vào cờ vua, ba trò kia nằm ở hàng **Khám phá thêm** dưới menu.

**Hướng dẫn sử dụng:** [Tiếng Việt](docs/HUONG-DAN-SU-DUNG.md) · [English](docs/USER-GUIDE.md)

![Từ menu cờ vua sang Cờ Tướng, Cờ Vây, Rubik rồi quay về](docs/media/switch-games.gif)

*Một ứng dụng, bốn trò: từ menu cờ vua bấm sang từng trò rồi quay về ([phim rõ nét hơn](docs/media/switch-games.mp4)).*

| Cờ vua: ăn quân là một trận giao đấu | Trường Rubik: làm theo lượt xoay đang sáng |
| --- | --- |
| ![Hậu trắng giao đấu với Tốt đen](docs/media/chess-duel.gif) | ![Bài học Bộ tứ thần kỳ](docs/media/cube-lesson.gif) |
| [Phim](docs/media/chess-duel.mp4) | [Phim](docs/media/cube-lesson.mp4) · [Giải khối 2x2 theo gợi ý](docs/media/cube-practice.mp4) |

| | | |
| --- | --- | --- |
| ![Menu cờ vua](docs/media/chess-menu.jpg) Menu cờ vua, hàng **Khám phá thêm** ở dưới | ![Cờ tướng](docs/media/xiangqi-game.jpg) Cờ Tướng | ![Cờ vây](docs/media/go-game.jpg) Cờ Vây |
| ![Sảnh Trường Rubik](docs/media/cube-home.jpg) Sảnh Trường Rubik | ![Luyện tập 4x4](docs/media/cube-practice.jpg) Phòng luyện tập, khối 4x4 | ![Chứng chỉ](docs/media/cube-certificate.jpg) Thi đỗ và nhận chứng chỉ |

Ảnh và phim được chụp từ chính ứng dụng đã cài, bằng `node docs/media/make.mjs --app <đường dẫn ứng dụng>` (chạy các bộ kiểm trước).

Dựng trên [King's Gambit](https://github.com/ade5791/rork-medieval-3d-chess) (MIT). Nguồn và giấy phép: xem `CREDITS.md`.

## Cài đặt

| Máy | Bản cài (trong `desktop/dist/`) |
| --- | --- |
| macOS 12 trở lên, Apple Silicon và Intel | `Co Vua Chien Binh-1.0.0-universal.dmg` |
| Windows 10/11 64-bit | `Co Vua Chien Binh-1.0.0-win-x64.exe` |

**macOS**

1. Mở file `.dmg`, kéo **Co Vua Chien Binh** vào thư mục Applications.
2. Lần đầu mở trên một máy khác máy đã build: bấm chuột phải vào ứng dụng, chọn **Open**. Ứng dụng không có chữ ký
   Apple Developer nên Gatekeeper sẽ chặn nếu mở bằng cách bấm đúp. Cách khác:
   `xattr -dr com.apple.quarantine "/Applications/Co Vua Chien Binh.app"`.
3. Khi macOS hỏi quyền **Mạng nội bộ (Local Network)**, chọn Cho phép. Thiếu quyền này thì không chơi qua Wi-Fi được.
   Mỗi lần cài bản build mới macOS có thể hỏi lại.

**Windows**

1. Chạy file `.exe`. Bộ cài không có chữ ký số nên SmartScreen sẽ hỏi: chọn **More info**, rồi **Run anyway**.
2. Khi tạo phòng LAN lần đầu, tường lửa hỏi quyền: chọn **Private networks**.

Nên có card đồ hoạ (kể cả loại tích hợp): không có thì ứng dụng vẫn chạy nhưng rất chậm.

Bản mới dùng lại tên và mã định danh của ứng dụng cờ vua cũ, nên cài đè lên vẫn giữ thành tích cờ vua.

## Một ứng dụng, bốn trò

| Trò | Mở bằng | Thành tích |
| --- | --- | --- |
| Cờ Vua | Mở sẵn khi khởi động | Riêng |
| Cờ Tướng, Cờ Vây, Rubik | Hàng **Khám phá thêm** dưới menu cờ vua; ở mỗi trò có hàng **Trò khác** để quay về | Mỗi trò một bảng riêng |

Trò mới mở ngay trong cùng cửa sổ. Tên người chơi đi theo sang trò mới ở lần đầu ghé thăm; điểm, danh hiệu và huy hiệu
thì không cộng chung. Mỗi trò chạy trên một địa chỉ riêng trong ứng dụng (`app://covua`, `app://cotuong`, `app://covay`,
`app://cube`) và có dịch vụ LAN riêng, nên phòng của trò này không hiện trong danh sách của trò kia.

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

Hai trò nằm ngay trong ứng dụng, mỗi trò có thành tích và cài đặt của mình. Bản thiết kế: [`docs/SDD-CO-TUONG-CO-VAY.md`](docs/SDD-CO-TUONG-CO-VAY.md).

Máy Mac và máy Windows dùng chung một giao thức LAN; chưa thử trực tiếp hai máy với nhau.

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
cd desktop && node test/packaged-games.mjs --game xiangqi   # chơi thử trò đó trong ứng dụng đã đóng gói (hoặc --game go)
cd web && bun --tsconfig-override tsconfig.go.json tools/voice/dump-lines.ts && node tools/voice/record.mjs --game go --lang vi   # thu lại giọng
```

Vẫn đóng gói được mỗi trò thành một ứng dụng riêng (`cd desktop && npm run dist:xiangqi`, `dist:go`), nhưng bản phát hành
chỉ còn một ứng dụng gộp.

## Trường Rubik

Trong ứng dụng tên là **Khối Vuông Chiến Binh**. Mã nằm ở `web/src/cube/`; đây không phải trò đối kháng nên có giao diện riêng,
chỉ dùng chung phần người chơi, danh hiệu, giọng cô giáo và hàng đổi trò.

| Phòng | Nội dung |
| --- | --- |
| **Học** | 72 bài, tám phần: Làm quen (6), Khối 2x2 (6), Khối 3x3 (12), Khối 4x4 (8), Nâng cao (8), Khối 5x5 (8), Megaminx (6), Chuyên gia (18: khối 6x6, 7x7, Square-1, khối Gương). Giọng cô giáo Việt và Anh, mỗi bài tối đa 3 sao. |
| **Luyện tập** | Xáo trộn khối 2x2 tới 7x7, Megaminx, Square-1 hoặc khối Gương, giải có tính giờ. Nút Gợi ý chỉ vài lượt tiếp theo theo đúng cách giải đã học. Ghi số lần giải, lần nhanh nhất, trung bình 5 lần. |
| **Thi lấy chứng chỉ** | Tám kỳ thi: Tập sự, 2x2, 3x3, 4x4, Cao thủ, 5x5, Megaminx, Chuyên gia (6x6). Vài bài nhỏ rồi một lần giải tính giờ, không gợi ý. Hạng Đồng, Bạc, Vàng theo thời gian; chứng chỉ lưu được thành ảnh. |
| **Thành tích** | Danh hiệu, điểm, kỷ lục từng khối, chứng chỉ, 41 huy hiệu, tới 8 người chơi. |

Xoay khối bằng ba cách: kéo ngay trên khối, bấm nút, hoặc gõ chữ cái của mặt (giữ Shift để xoay ngược). Megaminx và Square-1 chỉ xoay bằng nút.

Cách giải được dạy:

- **2x2 và 3x3:** giải theo tầng cho người mới, chỉ bảy công thức ngắn (bộ tứ `R U R' U'`, hai công thức tầng giữa,
  chữ thập vàng, khớp cạnh, đặt góc, xoay góc).
- **4x4:** ghép tâm, ghép cạnh đôi, giải như 3x3, cộng hai công thức cho lỗi lật cạnh và lỗi đổi chỗ hai cạnh.
- **Nâng cao:** ghép cặp cho hai tầng đầu (F2L cơ bản), mặt vàng trong hai lần nhìn (10 công thức), đổi chỗ tầng cuối
  trong hai lần nhìn (6 công thức).
- **5x5, 6x6, 7x7:** rút gọn về 3x3 như khối 4x4. Khối lẻ (5x5, 7x7) chỉ có lỗi parity ở cạnh cuối cùng khi ghép cạnh,
  mỗi đôi mảnh cánh một lỗi; khối chẵn (6x6) có thêm hai lỗi của khối 4x4, viết lại cho hai lớp trong (`2-3R`).
- **Megaminx** (`exotic/minx.ts`): chữ cái của mười hai mặt, rồi bốn công thức cho mặt cuối. Phần dưới giải như hai tầng
  đầu của khối 3x3 và không có bài riêng.
- **Square-1** (`exotic/sq1.ts`): nhát lật và khi nào bị chặn, đưa khối về hình lập phương, đổi chỗ cạnh và góc, lỗi parity.
- **Khối Gương:** chính là khối 3x3 vẽ một màu, mỗi mảnh một độ dày (`view3d.ts`, `skin: "mirror"`); mọi công thức 3x3 dùng được.

Không công thức nào được tin theo trí nhớ. Khối được mô phỏng bằng hình học (`model.ts`), và test kiểm:

- mỗi bước của mỗi bài: thế ban đầu chưa đạt yêu cầu, và các lượt cô làm mẫu đạt được yêu cầu (`lessons.test.ts`);
- mỗi công thức làm đúng điều bài học nói, không phá phần đã xong;
- "huấn luyện viên" (`coach.ts`) giải 300 khối 2x2, 150 khối 3x3 và 60 khối 4x4 đã ghép tâm, cạnh (có cả hai lỗi riêng)
  chỉ bằng các công thức trong bài (`coach.test.ts`), và các khối 5x5, 6x6, 7x7 đã ghép tâm, cạnh (`big.test.ts`).
  Chính nó cho gợi ý trong phòng luyện tập;
- mọi lượt xoay mà bài học hay bài thi yêu cầu đều có nút bấm (`big.test.ts`);
- các công thức của Megaminx và Square-1 được đo trên mô hình: di chuyển đúng những mảnh nào, lặp mấy lần thì về cũ
  (`minx.test.ts`, `sq1.test.ts`). Mô hình Square-1 chưa được đối chiếu với một khối thật.

Giới hạn: với khối 4x4 trở lên chưa ghép xong tâm và cạnh, huấn luyện viên chỉ nói đang ở chặng nào chứ không chỉ từng lượt. Megaminx và Square-1 không có huấn luyện viên. Bài Megaminx không dạy phần dưới từng bước. "Khối biến thể hình học" hiện chỉ có khối Gương.

"Rubik" là cách gọi quen thuộc của khối lập phương xoay; tên ứng dụng và mã nguồn dùng tên riêng (Khối Vuông Chiến Binh, `cube`).

```sh
cd web && bun run dev:cube                               # chạy trường Rubik trong trình duyệt
cd web && bun run test:cube                              # mô hình khối, huấn luyện viên, bài học, bài thi, phần thưởng, giọng nói
cd desktop && node test/cube.mjs                         # dùng thử trường Rubik trong ứng dụng đã đóng gói, như một em bé
cd web && bun --tsconfig-override tsconfig.cube.json tools/voice/dump-lines.ts && node tools/voice/record.mjs --game cube --lang vi   # thu lại giọng
```

## Đã kiểm và chưa kiểm

Mỗi bộ kiểm dưới đây điều khiển **ứng dụng đã đóng gói**, không phải chỉ mã nguồn.

| Bộ kiểm | Kiểm gì |
| --- | --- |
| `desktop/test/suite.mjs` | Mở vào cờ vua; cờ vua đi được và máy đáp; bấm sang từng trò rồi quay về trong cùng cửa sổ; tên người chơi đi theo; nhạc và giọng dùng chung tới được từng trò; mỗi trò có LAN riêng |
| `desktop/test/packaged-app.mjs`, `duel-in-app.mjs` | Cờ vua: hiển thị, mô hình, âm thanh, Stockfish, hoạt cảnh giao đấu, tạo phòng, tìm phòng qua mDNS, vào phòng bằng địa chỉ (chỉ chạy trên macOS) |
| `desktop/test/packaged-games.mjs` | Cờ tướng, cờ vây: máy mạnh nhất, hết ván, một bài học, một vòng giải và phân tích, giọng nói, ván LAN giữa hai bản ứng dụng |
| `desktop/test/cube.mjs` | Trường Rubik: học bằng phím, nút và kéo khối; xoay sai bị trả lại; gợi ý; giải 2x2 có và không có gợi ý; thi đỗ và bỏ thi; chứng chỉ lưu được; **học hết cả 72 bài chỉ bằng nút bấm**; đặt từng khối mới (7x7, Megaminx, Square-1, khối Gương) lên bàn, xoay và xáo; giọng hai ngôn ngữ; còn nguyên sau khi mở lại |

Chưa kiểm: máy Windows có card đồ hoạ (máy kiểm trên GitHub vẽ bằng bộ xử lý, 1–2 hình mỗi giây); một máy Mac chơi LAN với
một máy Windows; tự tìm phòng LAN qua mDNS ở cờ tướng và cờ vây; Mac chip Intel. Giọng tiếng Việt của bài học Rubik mới được máy
nghe lại và đối chiếu chữ (345/359 câu khớp, 14 câu lệch do cách đọc chữ cái R, w và vài từ), chưa có người nghe duyệt. Giọng của 156 câu thêm sau đó (khối 5x5 tới 7x7, Megaminx, Square-1, khối Gương) chưa được đối chiếu lại như vậy.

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
cd desktop && npm install && npm run dist # build cả bốn phần web rồi đóng gói .dmg universal và .exe Windows (cần máy Mac)
cd desktop && npm run dist:win            # chỉ bộ cài Windows; build được trên Mac hoặc Windows
cd desktop && node test/suite.mjs         # ứng dụng đã đóng gói: mở cờ vua, sang từng trò rồi quay về, LAN riêng từng trò
cd desktop && npm run test:app            # kiểm tra phần cờ vua của ứng dụng đã đóng gói (LAN, mDNS, hiển thị; chỉ macOS)
cd desktop && node test/duel-in-app.mjs   # kiểm tra hoạt cảnh giao đấu và Stockfish trong ứng dụng
cd web && node tools/flow-tournament.mjs   # luồng thi đấu giải trên trình duyệt thật (thêm --electron <exe> để chạy trong ứng dụng)
cd web && node tools/flow-school-ranked.mjs --electron "../desktop/dist/mac-universal/Co Vua Chien Binh.app/Contents/MacOS/Co Vua Chien Binh"
                                          # bài học, thưởng khi thắng máy, lưu thành tích qua lần mở lại
```

Cấu trúc: `web/` là bốn trò (React, three.js; mỗi trò build ra một thư mục `dist*` riêng), `server/` là relay WebSocket dùng
cho LAN (và luật cờ tướng, cờ vây trong `server/rules/`), `desktop/` là vỏ Electron chứa cả bốn và bộ đóng gói. Chi tiết
phần desktop: `desktop/README.md`.

`.github/workflows/desktop.yml` build bộ cài trên Windows và macOS thật, cài như người dùng, rồi chạy bốn bộ kiểm
(đổi trò, cờ tướng, cờ vây, trường Rubik) trên ứng dụng đã cài.
