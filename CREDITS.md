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
| Giọng giảng tiếng Anh | [hexgrad/Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), bản ONNX [onnx-community/Kokoro-82M-v1.0-ONNX](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX), giọng `af_heart`, chạy bằng [kokoro-js](https://www.npmjs.com/package/kokoro-js) | Apache-2.0 | Clip tiếng Anh trong `web/public/voice/en` và câu có tên người học đọc lúc chạy |
| Chạy mô hình giọng nói | [@huggingface/transformers](https://github.com/huggingface/transformers.js) (Apache-2.0), [onnxruntime-web](https://github.com/microsoft/onnxruntime) (MIT), [phonemizer](https://www.npmjs.com/package/phonemizer) (Apache-2.0, kèm [espeak-ng](https://github.com/espeak-ng/espeak-ng) **GPL-3.0**) | xem từng mục | Worker `web/src/audio/kokoro.worker.ts` |
| Giọng giảng tiếng Việt | Giọng mẫu "Nữ · Bắc · Tin tức" của MediaForge (engine [VieNeu-TTS](https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo)) | **chưa kiểm chứng** | Clip tiếng Việt trong `web/public/voice/vi` |

## Riêng cho Cờ Tướng và Cờ Vây

| Thành phần | Nguồn | Giấy phép | Dùng cho |
| --- | --- | --- | --- |
| Máy cờ tướng hai cấp cao và phần phân tích | [Fairy-Stockfish](https://github.com/fairy-stockfish/Fairy-Stockfish), bản WASM [fairy-stockfish-nnue.wasm](https://github.com/fairy-stockfish/fairy-stockfish.wasm) 1.1.12 | **GPL-3.0**, xem `web/games/xiangqi/public/engine/COPYING.txt` | Chạy như một worker riêng, giao tiếp qua UCI, không sửa |
| Mạng đánh cờ vây | [KataGo](https://github.com/lightvector/KataGo) g170-b6c96-s175395328-d26788732, đổi sang ONNX bằng `web/tools/go-net/convert.mjs` | CC0 1.0, xem `web/games/go/public/engine/NETWORK.txt` | Ba cấp trên và phần phân tích |
| Chạy mạng cờ vây | [onnxruntime-web](https://github.com/microsoft/onnxruntime) | MIT | Worker cờ vây |
| Chữ Hán trên quân và bàn cờ tướng | [LXGW WenKai TC](https://github.com/lxgw/LxgwWenkaiTC), đã cắt còn các chữ cần dùng | SIL OFL 1.1, xem `web/src/xiangqi/scene/hanzi-OFL.txt` | Mặt quân cờ, biểu tượng ứng dụng |

Luật chơi, máy tự viết, tìm kiếm cây cho cờ vây, bàn cờ và quân cờ 3D, bảy chiến binh cờ tướng, các bài học và hai biểu tượng
(`web/tools/icons/draw.py`) được viết mới trong dự án này. Giọng giảng dùng cùng hai giọng như bản cờ vua, nên các lưu ý về giọng ở dưới
áp dụng cho cả hai game.

## Trường Rubik (Khối Vuông Chiến Binh)

Mô hình khối (kể cả Megaminx và Square-1), huấn luyện viên, khối 3D, 72 bài học, tám kỳ thi, huy hiệu và biểu tượng được viết mới trong dự án này
(`web/src/cube/`), không dùng thư viện hay tài nguyên nào ngoài những thứ đã ghi ở trên (three.js, hai giọng giảng).
Cách giải theo tầng, cách ghép tâm và cạnh của khối 4x4 và các công thức hai lần nhìn là kiến thức chung của cộng đồng
người chơi; từng công thức được kiểm lại trên mô hình (`web/src/test/games/cube/`), không chép từ một nguồn riêng nào.
"Rubik's Cube" là nhãn hiệu của chủ sở hữu tương ứng. Dự án này không liên quan tới họ; chữ "Rubik" trong lời giảng chỉ
là cách gọi quen thuộc của khối lập phương xoay, còn tên ứng dụng và mã nguồn dùng tên riêng.

## Lưu ý

- **Stockfish và Fairy-Stockfish là GPL-3.0.** Engine được đóng gói nguyên bản (không sửa) trong `web/public/engine/` và `web/games/xiangqi/public/engine/`, và chỉ được gọi qua UCI.
  Nếu phân phối bản cài cho người khác, phải kèm thông báo giấy phép này và chỉ tới mã nguồn Stockfish và Fairy-Stockfish ở các liên kết trên.
- **Mô hình 3D nhân vật và âm thanh** (`web/public/models`, `web/public/audio`) đi kèm repo nền. README của repo nền ghi
  chúng "were generated for it and may be reused under the same terms" (MIT). Chúng được tạo bằng công cụ sinh mô hình; nguồn gốc
  chi tiết hơn thế chưa được kiểm chứng độc lập.
- **espeak-ng là GPL-3.0.** Nó nằm trong gói `phonemizer` (đổi chữ tiếng Anh thành âm vị cho Kokoro) và chỉ chạy trong worker
  giọng nói riêng. Điều kiện phân phối giống Stockfish ở trên.
- **Giọng tiếng Việt chưa rõ giấy phép.** Clip trong `web/public/voice/vi` được tạo trên máy tác giả bằng giọng mẫu của MediaForge
  (VieNeu-TTS). Giấy phép của mô hình và của giọng mẫu chưa được đối chiếu; cần kiểm tra trước khi phân phối bản cài ra ngoài.
- Các repo "battle chess" khác trên GitHub được tham khảo ý tưởng nhưng **không** sao chép mã hay tài nguyên, vì không có giấy phép.

## Phần viết mới trong dự án này

Bộ quân cờ cổ điển 3D dựng bằng mã (`web/src/scene/classicPieces.ts`), sáu dũng sĩ kim loại của phong cách Binh chủng dựng bằng mã
(`web/src/scene/beasts.ts`, không dùng mô hình hay hình ảnh của bên thứ ba), kịch bản giao đấu theo từng loại quân và từng phe
(`web/src/core/duel.ts`), hoạt cảnh giao đấu và biến hình (`web/src/scene/sceneEngine.ts`), năm cấp độ máy (`web/src/ai/`),
giao diện Việt/Anh, ứng dụng macOS và Windows chứa cả bốn trò, và chơi qua LAN (`desktop/`).
