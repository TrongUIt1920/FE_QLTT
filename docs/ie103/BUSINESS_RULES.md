# Quy tắc nghiệp vụ IE103

- BR01–04. Độc giả đã đăng ký. Phiếu có từ một cuốn, mã không trùng, tình trạng Tốt và không có lượt mượn chồng lấn. Nếu một cuốn không hợp lệ, hủy cả lượt lập phiếu.
- BR05–08. Ngày hẹn và ngày trả thực tế có thể bằng ngày mượn. Ngày mượn không trước ngày đăng ký hoặc ngày vào làm của người lập. Ngày mượn và ngày trả thực tế không ở tương lai. Dùng ngày Việt Nam.
- BR09. Trả từng cuốn hoặc toàn bộ số còn lại. Không ghi đè ngày trả cũ. Cho phép trả cuốn đã chuyển sang Hư. Phiếu còn cuốn chưa trả chỉ quá hạn khi đã qua ngày hẹn.
- BR10–11. Chặn xóa dữ liệu còn tham chiếu nghiệp vụ. Khi xóa đầu sách chưa có cuốn, các liên kết thể loại của sách được gỡ. Lưu đầu sách và danh sách thể loại trong cùng transaction.
- Khả năng mượn là tình trạng Tốt và không có chi tiết chưa trả. Trên RP01, cuốn bị hư trong lúc đang mượn có thể đồng thời nằm trong hai chỉ số. Dùng tổng cuốn do API trả.
- RP02, RP03 và RP05 lọc theo ngày mượn, bao gồm hai ngày biên. Tính đã trả và đang giữ tại lúc xem. RP02 nhóm theo ngày có lượt mượn. RP03 vẫn gồm độc giả không phát sinh lượt trong kỳ. RP04 chỉ lấy cuốn quá hạn chưa trả. RP05 tính mỗi cuốn trong từng lượt, sắp giảm dần theo số lượt rồi tăng dần theo mã sách.
- Giới hạn hiện có của mã phiếu là PM001–PM999. Khi hết mã, API trả 409. Mở rộng cần quyết định riêng.
