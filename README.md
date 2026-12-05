# Phòng thí nghiệm Y-âng – Game 2D pixel multiplayer về giao thoa ánh sáng

Node.js + Express + Socket.io (server) · HTML5 Canvas thuần (client, không cần build) · đồ họa pixel vẽ bằng code, không cần file ảnh.

## Cài đặt & chạy

```bash
cd light-interference-game
npm install
npm start            # mở http://localhost:3000
```

Yêu cầu Node.js >= 18. Mở nhiều tab/trình duyệt để thử multiplayer.

Chơi qua mạng LAN (lớp học): chạy server trên 1 máy, các máy khác mở `http://<IP-máy-chủ>:3000`.
Đổi cổng: `PORT=8080 npm start`. Triển khai online: bất kỳ host Node nào có WebSocket (Render, Railway, Fly.io...).

## Cấu trúc

```
light-interference-game/
├─ package.json
├─ server.js          # server chung: kết nối, đồng bộ vị trí, nhiệm vụ, câu hỏi, bảng xếp hạng
├─ shared/world.js    # bản đồ + va chạm + dữ liệu chặng (dùng chung server & client)
└─ public/
   ├─ index.html      # giao diện (HUD, hội thoại, bảng thí nghiệm, câu hỏi)
   ├─ style.css
   └─ game.js         # render pixel, camera, điều khiển, mạng, quest
```

## Cách chơi

- **WASD / phím mũi tên**: di chuyển · **E**: tương tác · **Esc**: đóng cửa sổ.
- Mỗi chặng có 3 bước:
  1. Gặp **GS. Young** (phòng thí nghiệm, nhấn E) để nhận nhiệm vụ. Sang **Trạm khe Y-âng**, nhấn E, chỉnh λ, a, D đúng yêu cầu và bấm **Ghi nhận kết quả**. Bảng hiển thị `i = λD/a`, vị trí vân sáng `x = k·i`, vân tối `x = (k+½)·i`; tick "ánh sáng trắng" để xem quang phổ. Màn trong phòng cũng hiện vân theo thông số bạn chỉnh.
  2. Đi theo **mũi tên vàng** tới địa điểm được đánh dấu (vòng nét đứt + cột sáng).
  3. Nhấn E tại đích, trả lời câu hỏi. Đúng ngay lần đầu +100 điểm (mỗi lần sai trừ 25, tối thiểu 25), mở khóa chặng tiếp theo. Có 5 chặng.

## Đồng bộ multiplayer

| Sự kiện | Hướng | Nội dung |
|---|---|---|
| `join` / `joined` | C→S / S→C | Tên nhân vật; trạng thái ban đầu |
| `move` | C→S | `{x, y, dir, moving}` (~20 lần/s) |
| `state` | S→C | Snapshot `[id,x,y,dir,moving]` ~15 lần/s; client nội suy cho mượt |
| `roster` | S→C | Danh sách người chơi, số người online, bảng xếp hạng top 10 |
| `quest:*` | hai chiều | start / observe / arrive / question / answer / result |

Server kiểm tra: tốc độ di chuyển, va chạm tường (trả `snap` nếu bất hợp lệ), khoảng cách tới NPC/trạm/đích,
thứ tự bước nhiệm vụ. **Đáp án chỉ nằm ở server**. Tiến độ được nhớ theo tên khi F5/vào lại (mất khi tắt server).

## Tùy biến

- Thêm/sửa câu hỏi: mảng `QUESTIONS` trong `server.js` (phần tử thứ n ứng với chặng n).
- Thêm chặng: thêm phần tử vào `STAGES` trong `shared/world.js` (`target` = λ, a, D cần đặt; `dest` = ô đích) và một câu hỏi tương ứng.
- Sửa bản đồ: các lệnh `rect`/`room`/`set` trong `shared/world.js`. Ký tự ô: g cỏ, p đường, f sàn lab, y sàn phòng tối, w tường, W nước, t cây, b bàn, d cửa.
