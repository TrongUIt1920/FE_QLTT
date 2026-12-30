# Hợp đồng tích hợp IE103

Đọc [OpenAPI](openapi.json) để lấy đủ schema, status, tham số và `x-roles` cho từng thao tác. Dùng base path `/api/v1` cho mọi đường dẫn bên dưới. Dùng http://localhost:3001/api/v1 trong môi trường Docker local. Các ví dụ dùng mã của bộ dữ liệu kiểm thử, không phải yêu cầu chạy trên DB thật.

## Quy ước

- Body JSON, không gửi thuộc tính thừa. PATCH chỉ gửi trường thay đổi, bỏ `id` trong body. Ngày nghiệp vụ dạng `YYYY-MM-DD`, giờ hết hạn phiên ISO UTC.
- Mã sách, thể loại, tác giả, cuốn, nhân viên gồm 4 chữ in hoa hoặc số. Mã độc giả và phiếu gồm 5 ký tự. NXB dùng mã từ API. Số điện thoại là chuỗi 10 chữ số bắt đầu bằng 0.
- Đọc một bản ghi nhận `{data}`. Danh sách phân trang nhận `{data,meta}`. `meta` gồm `page`, `pageSize`, `total`, `totalPages`. Trang từ 1, mặc định 25 dòng, tối đa 200. Tìm kiếm `q` tối đa 100 ký tự. Tạo mới thường trả 201, xóa và logout trả 204 không có body. Import trả 200 kèm kết quả kiểm tra.
- Lỗi `application/problem+json` dùng `detail` cho thông báo, `code` cho xử lý, `requestId` để tra cứu, `errors[]` nếu có gồm `field` và `code`. Không hiển thị dữ liệu nhạy cảm hoặc ghi token vào log.

| HTTP     | Cách xử lý                                                                                 |
| -------- | ------------------------------------------------------------------------------------------ |
| 400      | Đọc lỗi trường và quy tắc nghiệp vụ                                                        |
| 401      | Sai thông tin đăng nhập hoặc phiên hết hiệu lực. Xóa dữ liệu nội bộ khi phiên mất hiệu lực |
| 403      | Thiếu quyền, không tự thử lại                                                              |
| 404      | Dữ liệu không còn tồn tại, tải lại danh sách                                               |
| 409      | Trùng, đang tham chiếu, tranh chấp mượn hoặc đã trả. Giữ form và tải lại dữ liệu liên quan |
| 413, 415 | Kiểm tra dung lượng và Content-Type                                                        |
| 429      | Tạm dừng theo Retry-After nếu có                                                           |
| 500, 503 | Lưu requestId để đối chiếu. Kiểm tra trạng thái trước khi lặp lại thao tác ghi             |

## SCR01 và SCR02

Guest dùng `GET /catalog` và `GET /catalog/{id}` không cần token. Ví dụ `GET /catalog?q=mat%20biec&genreId=TL01&page=1&pageSize=25`. Các bộ lọc khác gồm `authorId`, `publisherId`, `available`. Trả `data.books`, `data.genres`, `data.publishers` và `meta`. Dùng `available` trên từng đầu sách để hiển thị số cuốn mượn được.

`POST /auth/login` nhận `username`, `password` từ form. Trả `data.accessToken`, `data.expiresAt`, `data.staff`. Gửi `Authorization: Bearer <accessToken>` cho API nội bộ. `GET /auth/me` trả nhân viên hiện tại. `POST /auth/logout` thu hồi JWT đang dùng. Không có refresh endpoint. Token tối đa 8 giờ, giữ trong bộ nhớ. Khi mất token cần đăng nhập lại.

STAFF và ADMIN dùng được quầy. `GET /desk` trả `books`, `genres`, `authors`, `publishers`, `copies`, `readers`, `loans`, `staff`, `issuers` trong `data`. STAFF nhận `staff: []` và `issuers` chỉ có `id`, `name`. Dùng cho tập dữ liệu nhỏ. Không tải trước khi đăng nhập.

## SCR03 và SCR04

Các tài nguyên `/books`, `/copies`, `/genres`, `/authors`, `/publishers` đều hỗ trợ GET danh sách, POST tạo, GET/PATCH/DELETE theo `/{id}`. Xóa thành công trả 204.

| Nhóm              | Thuộc tính tạo mới                                    |
| ----------------- | ----------------------------------------------------- |
| Đầu sách          | id, title, authorId, publisher, genreIds, year, price |
| Cuốn              | id, bookId, condition thuộc Tốt, Hư, Mất              |
| Thể loại, tác giả | id, name                                              |
| NXB               | name, server cấp mã                                   |
| Độc giả           | id, name, gender, birth, address, phone, registered   |

Khi lưu sách, `publisher` là **tên** NXB, BE có thể tạo NXB theo tên mới. Khi lọc, `publisherId` là **mã**. Khi sửa `genreIds` phải gửi trọn danh sách mới. Cuốn đã có lịch sử không đổi đầu sách. Tra cứu cuốn hỗ trợ `bookId`, `condition`, `available`.

`GET /readers?q=...` tìm theo mã, tên hoặc điện thoại. `POST /readers`, `GET /readers/{id}`, `PATCH /readers/{id}` quản lý hồ sơ. Dùng `GET /readers/{id}/loans` cho lịch sử và `GET /readers/{id}/current` cho từng cuốn đang giữ. Không có DELETE độc giả.

## SCR05

`GET /loans` nhận `q`, `readerId`, `staffId`, `current`, `status` và phân trang. `GET /loans/{id}` xem chi tiết. `POST /loans` lấy nhân viên từ phiên và tự cấp mã phiếu. Ví dụ body được kiểm thử trên dữ liệu mẫu:

```json
{ "readerId": "DG001", "copyIds": ["C003", "C006"], "borrowed": "2026-12-29", "due": "2027-01-12" }
```

Đọc `data.id` từ phiếu được tạo. `copyIds` có 1–100 mã khác nhau. Với `POST /loans/{id}/returns` chọn một trong hai body:

```json
{ "copyIds": ["C003"] }
```

```json
{ "all": true }
```

Có thể thêm `returned` cho cả hai dạng, mặc định là ngày Việt Nam hiện tại. Đọc `items[].returned`, `items[].lateDays` và `status`. Trạng thái gốc gồm `open`, `partial`, `closed`. Ưu tiên hiển thị Quá hạn khi `overdue=true`. Bộ lọc `status=overdue` lấy cả phiếu đang mượn lẫn trả một phần có cuốn trễ hạn.

## SCR06

`GET /reports/{key}` trả `data`, `meta`, `summary`. Tổng hợp sau lọc, trước phân trang. `meta.total` là số dòng kết quả. ADMIN tải `GET /reports/{key}/export` với cùng bộ lọc, bỏ `page` và `pageSize`. CSV UTF-8 BOM gồm tiêu đề và các dòng dữ liệu. Dùng `summary` để in dòng tổng.

| Mã   | key         | Bộ lọc ngoài q                  | Chỉ số                                                                |
| ---- | ----------- | ------------------------------- | --------------------------------------------------------------------- |
| RP01 | inventory   | genreId, publisherId, condition | total, borrowed, damaged, lost, available. Số đầu sách lấy meta.total |
| RP02 | circulation | from, to                        | day, loans, borrowed, returned, holding                               |
| RP03 | readers     | from, to, readerId              | loans, borrowed, returned, holding, overdue                           |
| RP04 | late        | readerId, minLateDays           | borrowed là ngày mượn, due, lateDays. Số cuốn lấy meta.total          |
| RP05 | popular     | from, to, genreId, top          | id, title, borrowed là lượt mượn                                      |

Ví dụ `GET /reports/circulation?from=2026-09-05&to=2026-09-05`. Xem [quy tắc tính](BUSINESS_RULES.md). Không có API in riêng. FE chỉ hiển thị chức năng in cho ADMIN.

## SCR07 và SCR08, chỉ ADMIN

- `GET /staff` hỗ trợ `q` và `role`. `GET /staff/{id}` xem chi tiết. `POST /staff` nhận `id, name, gender, phone, started, username, role` và `password` tùy chọn. `hasAccount` cho biết đã cấp mật khẩu. `PATCH /staff/{id}` dùng cho cả đặt lại mật khẩu và đổi quyền. Bỏ `password` nếu không đổi. Mật khẩu 8–128 ký tự. Không tự đổi quyền. Đổi tên đăng nhập, mật khẩu hoặc quyền thu hồi các phiên của người đó.
- `POST /readers/import` nhận JSON `{csv,dryRun}`. `csv` là nội dung UTF-8 tối đa 2.000.000 byte, tiêu đề đúng thứ tự `MADG,HOTEN,GIOITINH,NGSINH,DCHI,SODT,NGDK`. Kiểm tra bằng `dryRun:true`, nhập bằng `false`. Đọc `data.valid`, `data.rows`, `data.imported`, `data.errors`. Lỗi từng dòng gồm `line,field,message`. HTTP 200 với `valid:false` nghĩa là chưa nhập dòng nào. `GET /readers/export` nhận `q` tùy chọn.
- `POST /backups` không gửi body, trả 201 với `data.name, createdAt, bytes`. `GET /backups` trả danh sách không phân trang. Thời gian tạo theo máy chủ SQL. Dùng nguyên tên từ danh sách, không gửi đường dẫn.
- `POST /backups/restore` nhận `name` và `confirm:true` sau khi người dùng xác nhận. Kết quả `data.database` là tên DB thử nghiệm mới, `data.counts[]` gồm `tableName,current,restored`. Không tự chuyển kết nối sang DB đó. Không tự retry nếu yêu cầu mất kết nối.
