# Nguồn và giấy phép / Credits and licences

Cờ Vua Chiến Binh được ghép và phát triển từ các dự án mã nguồn mở sau.

| Thành phần | Nguồn | Giấy phép | Dùng cho |
| --- | --- | --- | --- |
| Game nền (bàn cờ 3D, chiến binh có xương, hiệu ứng, âm thanh, relay nhiều người chơi) | [ade5791/rork-medieval-3d-chess](https://github.com/ade5791/rork-medieval-3d-chess) @ `4a2187c` ("King's Gambit") | MIT, xem `LICENSE` | Toàn bộ `web/` và `server/` ban đầu |
| Luật cờ | [jhlywa/chess.js](https://github.com/jhlywa/chess.js) | BSD-2-Clause | Sinh nước đi, chiếu, chiếu hết, hoà |
| Đồ hoạ 3D | [mrdoob/three.js](https://github.com/mrdoob/three.js) | MIT | Dựng hình |
| Máy cờ cấp Khó và Chuyên gia | [nmrugg/stockfish.js](https://github.com/nmrugg/stockfish.js) 19 (lite, single-thread), bản WASM của [Stockfish](https://github.com/official-stockfish/Stockfish) | **GPL-3.0**, xem `web/public/engine/COPYING.txt` | Chạy như một tiến trình worker riêng, giao tiếp qua giao thức UCI |
| Phông chữ | [Cormorant SC](https://github.com/CatharsisFonts/Cormorant), [Crimson Pro](https://github.com/Fonthausen/CrimsonPro), [Cinzel](https://github.com/NDISCOVER/Cinzel), đóng gói qua [Fontsource](https://github.com/fontsource/fontsource) | SIL Open Font License 1.1 | Chữ giao diện, có đủ dấu tiếng Việt |
| Biểu tượng | [lucide](https://github.com/lucide-icons/lucide) | ISC | Biểu tượng giao diện và huy hiệu |
| WebSocket | [websockets/ws](https://github.com/websockets/ws) | MIT | Máy chủ chơi qua LAN |

## Lưu ý

- **Stockfish là GPL-3.0.** Engine được đóng gói nguyên bản (không sửa) trong `web/public/engine/` và chỉ được gọi qua UCI.
  Nếu phân phối bản cài cho người khác, phải kèm thông báo giấy phép này và chỉ tới mã nguồn Stockfish ở liên kết trên.
- **Mô hình 3D nhân vật và âm thanh** (`web/public/models`, `web/public/audio`) đi kèm repo nền. README của repo nền ghi
  chúng "were generated for it and may be reused under the same terms" (MIT). Chúng được tạo bằng công cụ sinh mô hình; nguồn gốc
  chi tiết hơn thế chưa được kiểm chứng độc lập.
- Các repo "battle chess" khác trên GitHub được tham khảo ý tưởng nhưng **không** sao chép mã hay tài nguyên, vì không có giấy phép.

## Phần viết mới trong dự án này

Bộ quân cờ cổ điển 3D dựng bằng mã (`web/src/scene/classicPieces.ts`), kịch bản giao đấu theo từng loại quân và từng phe
(`web/src/core/duel.ts`), hoạt cảnh giao đấu và biến hình (`web/src/scene/sceneEngine.ts`), năm cấp độ máy (`web/src/ai/`),
giao diện Việt/Anh, ứng dụng macOS và chơi qua LAN (`desktop/`).
