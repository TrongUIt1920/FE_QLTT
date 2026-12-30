# Triển khai FE IE103 với API thật

Hãy thực hiện tích hợp trong phiên này, gồm sửa code, viết test và kiểm tra kết quả. Chỉ làm FRONTEND tại `/Users/macc/Documents/uit/qltt/FE_QLTT`. Đọc AGENTS.md, kiểm tra Git, commit hiện tại, package.json và các test liên quan. Áp dụng ponytail và verification-before-completion. Giữ mọi thay đổi của người dùng. Không truy cập repo BE, không thay đổi DB trực tiếp, không commit, push, deploy hay thêm dependency.

## Nguồn hợp đồng

Đọc các tài liệu trong `docs/ie103/` gồm [FE_HANDOFF.md](FE_HANDOFF.md), [API_INTEGRATION.md](API_INTEGRATION.md), [BUSINESS_RULES.md](BUSINESS_RULES.md), [TEST_REPORT.md](TEST_REPORT.md) và [openapi.json](openapi.json). Được phép gọi API local để tích hợp. FE dùng http://localhost:3000. Kiểm tra http://localhost:3001/health/ready và đối chiếu OpenAPI tại http://localhost:3001/documentation/json. Base URL nghiệp vụ là http://localhost:3001/api/v1. Không tự đặt endpoint, trường dữ liệu, quyền hay quy tắc mới. Nếu hợp đồng mâu thuẫn, dừng phần bị ảnh hưởng, ghi rõ yêu cầu cho BE trong repo FE và tiếp tục phần độc lập.

## Cách làm

1. Đọc `features/library/`, `services/api/`, `app/page.tsx`, `proxy.ts` và cấu hình môi trường. Giữ giao diện, điều hướng, design tokens, MUI, Tailwind, DataTable v9, React Hook Form và Zod hiện có. Tận dụng Axios, TanStack Query và mutation theo quy tắc repo. Đặt HTTP ở service, query key chứa tham số lọc và phân trang. Không gọi HTTP trong component.
2. Thay luồng chạy thật của `features/library/services/library.ts`. Loại `fixtures`, `applyCommand`, mật khẩu mẫu, nút điền tài khoản mẫu và tính báo cáo cục bộ khỏi luồng ứng dụng. Giữ dữ liệu phục vụ test riêng nếu cần. Không quay lại mock khi API lỗi. Giữ nguyên auth mẫu độc lập của boilerplate nếu không liên quan.
3. Nối Guest và đăng nhập trước. Dùng client riêng cho library, JWT trong bộ nhớ, không refresh tự động. Xử lý 204 không đọc JSON. Chuẩn hóa Problem Details gồm `detail`, `errors`, `code`, `requestId`. Phân biệt 401 khi đăng nhập sai với phiên hết hạn và 403 thiếu quyền. Hủy request nội bộ đang chạy và xóa cache riêng tư khi đổi tài khoản, logout hoặc phiên mất hiệu lực.
4. Hoàn thành từng mục SCR01–SCR08 trong FE_HANDOFF.md. Có thể dùng `GET /desk` cho quầy quy mô nhỏ sau đăng nhập. Thao tác ghi dùng endpoint riêng. Đặc biệt chú ý NXB, role STAFF, hẹn trả cùng ngày, trả một phần, lọc quá hạn, 5 báo cáo, xuất CSV, in, nhập CSV và backup/restore. Đọc `data.id` sau lập phiếu. Khi nhận 409, giữ form, báo nguyên nhân và tải lại dữ liệu có thể đã đổi. Sau mutation, cập nhật các query bị ảnh hưởng.
5. Kiểm thử theo từng nhóm. Dùng API thật cho tra cứu và các ca được phép. DB Docker có volume lưu lâu dài. Không tự ý ghi, xóa, import, đổi tài khoản, tạo backup hay restore trên DB này để test khi chưa được cho phép. Không đọc .env của BE. Nếu cần xác thực, để chủ dự án đăng nhập trực tiếp, không yêu cầu gửi mật khẩu trong chat. Không đưa bí mật vào code, log, ảnh hay báo cáo.
6. Cập nhật test cũ phụ thuộc demo để kiểm tra hành vi mới, giữ các kiểm tra còn phù hợp. Kiểm tra loading, lỗi, rỗng, quyền, cache, bộ lọc, mobile/desktop, sáng/tối, bàn phím và console. Chạy `corepack pnpm test`, `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm format:check`, `corepack pnpm build` và các ca Playwright phù hợp sau khi kiểm tra cấu hình môi trường test. Không tắt validation hoặc bỏ qua test để làm xanh kết quả.

## Bàn giao

Báo cáo theo SCR01–SCR08, nêu file thay đổi, API đã thực sự gọi, test đã chạy và kết quả. Phân biệt phần đã kiểm chứng trên API thật, phần chỉ có test tự động cô lập và phần còn chờ quyền hoặc BE. Ghi lại các bước kiểm tra thủ công còn lại. Không sửa repo khác.
