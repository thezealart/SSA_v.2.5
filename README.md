# SSA – Smart Schedule Assistant

Công cụ chọn nhóm lớp theo thời khóa biểu của Trường Đại học Văn Lang: nhập mã lớp, SSA
tự xếp lịch không trùng tiết, không trùng tuần, kèm hai lịch dự phòng, quy tắc cặp môn,
ngày nghỉ lễ, xuất Excel và PDF.

## Cấu trúc

| File | Vai trò |
|---|---|
| `index.html` | Giao diện trang chính |
| `styles.css` | Giao diện |
| `app.js` | Logic xếp lịch, xuất Excel, in PDF |
| `data.js` | Dữ liệu mở lớp K31 và K32 |
| `ux.js`, `grid.js`, `hero.js` | Hiệu ứng và trải nghiệm |
| `xlsx.full.min.js` | Thư viện SheetJS đọc và ghi Excel |

## Chạy trên máy

Đặt tất cả file vào một thư mục rồi mở `index.html` bằng trình duyệt.

## Quyền riêng tư

Trang không thu thập dữ liệu. Mọi xử lý diễn ra trong trình duyệt của người dùng.

## Bản quyền

Xem file `LICENSE`. Bảo lưu mọi quyền; dữ liệu mở lớp có nguồn từ Trường Đại học Văn Lang.
