# Làng Y-âng – game 2D pixel multiplayer về giao thoa ánh sáng

Node.js + Express + Socket.io (server) · HTML5 Canvas thuần (client). Đồ họa pixel và âm thanh đều tạo bằng code, không cần file ảnh/mp3.

## Chạy

```bash
npm install     # chỉ cần lần đầu
npm start       # mở http://localhost:3000
```

**Nâng cấp từ bản cũ:** giải nén `files.zip` đè lên thư mục cũ (6 file: `server.js`, `shared/world.js`, `public/index.html`,
`public/style.css`, `public/game.js`, `public/sprites.js`). Không cần `npm install` lại. Tắt server cũ (Ctrl+C), chạy `npm start`,
rồi bấm **Ctrl+F5** trên trình duyệt. Kiểm tra server sống: mở `http://localhost:3000/health`.

## Phím tắt

| Phím | Chức năng |
|---|---|
| WASD / mũi tên | Di chuyển (lội suối chậm hơn một chút) |
| E | Nói chuyện NPC / mở bàn thí nghiệm |
| 1 2 3 4 | Emote: vẫy tay, thả tim, dấu hỏi, ý tưởng (hoặc bấm nút ở góc phải dưới) |
| M | Phóng to / thu nhỏ bản đồ (hiện tên NPC, bạn bè, mục tiêu) |
| N | Bật/tắt âm thanh (hoặc nút ♪ góc phải dưới) |
| C | Tủ đồ (đổi trang phục) · Enter: chat · Esc: đóng cửa sổ |

## Nội dung game

1. **5 nhiệm vụ cơ bản:** gặp NPC nhận việc → chỉnh đúng λ, a, D ở bàn thí nghiệm → quay lại NPC trả lời câu hỏi.
2. **Thử thách nâng cao** (mở sau khi xong cơ bản, gặp Thầy Young): 
   - Cấp 2 – sắc màu: chọn ánh sáng đỏ / lục / lam để khoảng vân đạt đúng giá trị (a, D bị khóa).
   - Cấp 3 – chỉnh a và D (hoặc cả λ) để đạt đúng i, kèm ràng buộc như "D không quá 2,0 m". Danh sách điều kiện ✔/✗ cập nhật trực tiếp khi kéo thanh trượt.
3. **Đấu trí Giao thoa:** nói chuyện với bất kỳ NPC, chọn "Đấu trí (tính giờ)": 5 câu ngẫu nhiên, mỗi câu 15 giây, đúng càng nhanh càng nhiều điểm (10–20/câu). Nghỉ 20 giây giữa hai ván.
4. **8 huy hiệu:** Thực tập sinh, Người làng thông thái, Bậc thầy sắc màu, Bậc thầy khoảng vân, Đấu sĩ, Tia chớp (5/5), Phản xạ nhanh, Cựu chiến binh. Rê chuột lên ô ★ ở góc trái để xem điều kiện.
5. **Bàn thí nghiệm dùng chung:** ai chỉnh thông số, tia sáng, vân trên màn và nhãn "Thí nghiệm của <tên>" hiện ngay cho mọi người đứng quanh bàn. Mở khung thí nghiệm sẽ thấy danh sách người cùng quan sát và nút "Dùng thông số này".
6. **Bảng xếp hạng** top 10 ở góc phải (tính cả người đã thoát, chấm xanh là đang online) + hạng của bạn.
7. **Khung thí nghiệm:** thanh trượt λ có dải màu quang phổ, kéo mượt (λ bước 1 nm, a và D bước 0,05); màn quan sát bên cạnh đồ thị cường độ I(x) cùng tỉ lệ, rê chuột để đo I tại từng vị trí.

## Mở online cho nhiều người

1. **Cùng Wi-Fi/LAN:** máy chủ chạy `npm start`, máy khác mở `http://<IP máy chủ>:3000` (Windows: `ipconfig` → IPv4).
2. **Qua Internet, thử nhanh:** `npx localtunnel --port 3000` hoặc `ngrok http 3000`, gửi link cho bạn bè.
3. **Chạy lâu dài:** đưa lên Render / Railway / Fly.io (Build `npm install`, Start `npm start`; server tự đọc biến `PORT`).
   Điểm và huy hiệu nằm trong RAM nên mất khi server khởi động lại; gói miễn phí có thể "ngủ" khi vắng người.

Client tự nối lại khi rớt mạng và giữ nguyên tiến độ (theo tên nhân vật).

## Cấu trúc

```
server.js          server chung: đồng bộ, nhiệm vụ, thử thách, Đấu trí (chấm giờ ở server), huy hiệu, bench, chat, emote
shared/world.js    bản đồ 64x48, va chạm, NPC, nhiệm vụ, thử thách + hàm chấm checkPuzzle (dùng chung server & client)
public/sprites.js  nhân vật pixel tuỳ biến, tile, cây
public/game.js    camera, điều khiển, mạng, âm thanh Web Audio, khung thí nghiệm, Đấu trí, hiệu ứng ánh sáng
public/index.html, style.css   giao diện
```

## Tuỳ biến

- Câu hỏi cơ bản: `QUESTIONS`; ngân hàng Đấu trí: `DUEL_BANK` (cả hai trong `server.js`).
- Thử thách nâng cao, huy hiệu, NPC, lời thoại: `PUZZLES`, `BADGES`, `NPCS`, `STAGES` trong `shared/world.js`.
- Điểm: nhiệm vụ cơ bản 100 (trừ 25/lần sai, tối thiểu 25), cấp 2 = 120, cấp 3 = 180, Đấu trí tối đa 100/ván.

## Bản V4 – điểm mới

- **Ao Làng thu nhỏ** và lội qua được (đi chậm lại nhẹ, có sóng quanh chân như ở suối); lá sen, vịt trắng/vàng bơi và "quạc", thỏ, gà con mổ thóc, ếch quanh suối và lá sen.
- **Nhân vật:** chớp mắt tự nhiên; phím 1 giơ tay vẫy thật sự.
- **Giữa người chơi:** bấm chuột vào bạn để mở menu, hoặc đứng gần rồi bấm **F** (dắt tay, người bị dắt bấm **X** hoặc nút "Buông tay" để thoát; tự kết thúc sau 12 giây), **H** (ôm/hôn, người kia phải đồng ý; hai người quay mặt vào nhau, nghiêng đầu, pháo tim). **E** để ngồi ghế băng ven ao. Toạ độ do server chốt và phát cho mọi người.
- **Chat:** luôn giữ ~6 dòng gần nhất trên nền mờ; bấm Enter thì sáng rõ và cuộn xem lại được.
- **Ngày – chiều tà – đêm** theo đồng hồ chung của server (12 phút thật = 1 ngày, đổi bằng biến `DAY_MINUTES`); ban đêm đèn lồng, cửa sổ, lò rèn sáng ấm, đom đóm sáng rực. Thêm `?hour=22` vào địa chỉ để xem thử một giờ.
- **Lưu thành tích:** điểm, huy hiệu, tiến độ, trang phục được lưu trong localStorage của trình duyệt; server cấp "token" có chữ ký nên không sửa điểm bằng tay được, và vẫn khôi phục sau khi server khởi động lại. Khoá ký nằm trong file `.save-secret` (tự tạo). Nếu host của bạn xoá đĩa mỗi lần triển khai, hãy đặt biến môi trường `SAVE_SECRET` (một chuỗi bí mật cố định) để thành tích không mất.
- **Playlist nhạc của chủ game:** xem mục dưới.

## Playlist nhạc nền độc quyền

1. Chép file `.mp3` / `.ogg` / `.wav` vào `public/music/` (không cần khởi động lại server).
2. `GET /api/playlist` trả về danh sách `{file, title, url}`; thư mục trống thì trả danh sách rỗng và game dùng nhạc Web Audio mặc định.
3. Góc dưới màn hình có trình phát mini: tên bài (chữ chạy nhẹ nếu dài), nút phát/tạm dừng, nút bài kế tiếp, thanh âm lượng (nhớ lựa chọn). Phím **N** hoặc nút ♪ bật/tắt toàn bộ âm thanh.
4. Nhạc tự phát sau cú bấm chuột hoặc phím đầu tiên của người chơi. File hỏng sẽ tự bỏ qua; hỏng hết thì dùng nhạc mặc định.
