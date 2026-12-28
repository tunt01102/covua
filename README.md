# Cờ Vua Chiến Binh

Cờ vua 3D cho macOS. Trên bàn là bộ quân cờ cổ điển; khi một quân ăn quân khác, camera áp sát,
hai quân hoá thành chiến binh và giao đấu, quân bị ăn là quân thua. Chơi với máy (5 cấp độ),
hai người một máy, hoặc hai máy cùng Wi-Fi.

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
| Trình diễn | Hai máy tự đấu với nhau. |

### Học cờ

Nút **Học cờ** trên menu mở Trường cờ: 16 bài tự học cho người chưa biết gì, chia 5 chương (làm quen quân cờ, nước đi
đặc biệt, chiếu và chiếu hết, đòn chiến thuật, mở đầu ván cờ). Mỗi bài đặt một thế cờ lên bàn 3D và yêu cầu một nước đi;
đi sai thì xếp lại và thử tiếp, có nút Gợi ý làm sáng ô cần đi. Không sai và không dùng gợi ý được 3 sao.

### Thành tích và xếp hạng

Mọi ván **đấu với máy** đều được tính điểm cho người chơi đang chọn. Điểm quyết định danh hiệu, từ Tân binh tới Vua cờ
(10 bậc). Thắng cấp càng cao càng nhiều điểm (10, 20, 40, 70, 120); hoà được 30%; thua vẫn được 2 điểm; thắng mà có đi lại
thì được một nửa. Có 38 huy hiệu theo số trận thắng, đối thủ đã hạ, tốc độ (tính bằng số nước đi và thời gian nghĩ của người
chơi, không tính hoạt cảnh), cách thắng (chiếu hết bằng quân nào, phong cấp, nhập thành, giữ được Hậu...), chuỗi thắng,
tinh thần kiên trì và việc học ở Trường cờ. Nút **Thành tích** hiện danh hiệu, thống kê và toàn bộ huy hiệu, và cho thêm
tới 8 người chơi, mỗi người một bảng thành tích riêng. Ván hai người, LAN và trình diễn không tính điểm.

Trong Cài đặt: đổi ngôn ngữ (Tiếng Việt / English), chọn thời đại của chiến binh (Trung cổ, La Mã, Nhật Bản, Ai Cập),
chiến trường, mức đồ hoạ, âm lượng nhạc nền, bật/tắt hoạt cảnh giao đấu.

## Giao đấu

Kịch bản mỗi trận nằm ở `web/src/core/duel.ts`:

- **Mỗi loại quân một lối đánh.** Tốt đâm nhanh và luôn áp sát; Mã nhảy chém và vòng sang sườn; Tịnh bắn một tia phép từ xa;
  Xe đứng trụ, nện búa xuống nền; Hậu lơ lửng, bắn loạt phép; Vua đứng thẳng, giáng một đòn phán quyết.
- **Hai phe hai trường phái.** Trắng giữ thế, để đối phương ra đòn trước, đỡ rồi phản đòn một nhát. Đen hô xung trận,
  ra đòn trước, đánh đòn kép và né thay vì đỡ.
- **Cờ quyết định thắng thua.** Quân đi ăn luôn tung đòn kết liễu, quân bị ăn luôn gục. Quân càng lớn thì trận càng dài.

## Phát triển

Cần Node 20+, npm và [bun](https://bun.sh).

```sh
cd web && bun install && bun run dev      # chạy game trong trình duyệt
cd web && bunx vitest run                 # test
cd desktop && npm install && npm run dist # build web rồi đóng gói .dmg universal
cd desktop && npm run test:app            # kiểm tra ứng dụng đã đóng gói (LAN, mDNS, hiển thị)
cd desktop && node test/duel-in-app.mjs   # kiểm tra hoạt cảnh giao đấu và Stockfish trong ứng dụng
cd web && node tools/flow-school-ranked.mjs --electron "../desktop/dist/mac-universal/Co Vua Chien Binh.app/Contents/MacOS/Co Vua Chien Binh"
                                          # bài học, thưởng khi thắng máy, lưu thành tích qua lần mở lại
```

Cấu trúc: `web/` là game (React, three.js), `server/` là relay WebSocket dùng cho LAN, `desktop/` là vỏ Electron
và bộ đóng gói. Chi tiết phần desktop: `desktop/README.md`.
