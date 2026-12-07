THƯ MỤC NHẠC CỦA CHỦ GAME
=========================
Chép các file nhạc (.mp3, .ogg, .wav) vào thư mục này. Server tự quét danh sách mỗi lần client hỏi
(GET /api/playlist) và client quét lại mỗi 5 phút, nên thêm/xoá bài KHÔNG cần khởi động lại server.

- Mọi người chơi nghe chung danh sách này (người chơi không thể tải nhạc lên).
- Tên bài hiển thị = tên file bỏ đuôi (ví dụ "Hoang hon lang.mp3" -> "Hoang hon lang").
- Các bài phát lần lượt theo thứ tự tên file (số trong tên được sắp xếp tự nhiên: 2 trước 10).
- Thư mục trống hoặc file lỗi -> game tự dùng nhạc nền Web Audio mặc định, không báo lỗi.
- Nhạc tự phát sau cú bấm chuột / phím đầu tiên của người chơi (quy định của trình duyệt).
- Lưu ý bản quyền: chỉ dùng nhạc bạn có quyền sử dụng.
