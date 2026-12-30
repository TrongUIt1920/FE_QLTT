# Kết quả kiểm thử BE IE103

| Kiểm tra                   | Kết quả                                                                                             |
| -------------------------- | --------------------------------------------------------------------------------------------------- |
| `npm run check`            | Đạt format, lint, typecheck, 64 unit test, 2 contract test và build                                 |
| `npm run db:validate`      | Prisma schema hợp lệ                                                                                |
| `npm run openapi:check`    | Đối chiếu hợp đồng với route đăng ký                                                                |
| `npm run test:integration` | 15/15 trên hai container SQL Server 2022 tạm                                                        |
| `npm run test:smoke`       | Đạt build image, migration, health, catalog, chặn truy cập thiếu phiên và chờ request trước khi tắt |

Bộ unit và contract gồm cả kiểm thử bộ khung cũ. Bộ integration gồm 13 ca thư viện và 2 ca kiểm tra DB. Đã kiểm tra 10 bảng ứng dụng, 5 SP, 5 trigger, 3 function, nạp mẫu hai lần, tra cứu công khai, phân quyền, thu hồi token, NXB, mượn đồng thời, trả từng phần, hẹn trả cùng ngày, trả cuốn hư, bộ lọc, CSV và báo cáo. Hai cursor nằm trong batch RP01 và RP03.

Đã tạo backup có checksum, kiểm tra danh sách, từ chối tên file không hợp lệ và thiếu xác nhận, restore vào DB mới đuôi `_test` và đối chiếu số dòng của cả 10 bảng trong container. Tài nguyên kiểm thử tạm được dọn sau khi chạy.

Chưa kiểm tra nâng cấp trên dữ liệu hiện hữu, tài khoản SQL hạn chế của môi trường đích, tải lớn hoặc tích hợp trình duyệt FE. Không chạy migration trên DB hiện tại.
