# THACO AUTO — Web App Phân Tích Đăng Ký & Sang Tên Xe Du Lịch

Ứng dụng web chạy **100% nội bộ & offline** trên Windows (không cần cài Node.js hay Python).

## Cách mở ứng dụng
- Nhấp đúp vào file **`Mo_WebApp.bat`**
- Trình duyệt sẽ tự mở địa chỉ `http://localhost:8765`
- Toàn bộ dữ liệu các tháng đã tải lên và quy tắc tự học được lưu trực tiếp trong IndexedDB của trình duyệt.

## Chức năng chính
1. **Nhập & Xử lý dữ liệu thô hàng tháng (`.xlsx`)**:
   - Xử lý nhanh file >100.000 dòng bằng Web Worker (không treo giao diện).
   - Tự động thêm 2 cột **`TỈNH THÀNH MỚI`** (34 tỉnh/thành sau sáp nhập theo NQ 202/2025/QH15) và **`TỈNH THÀNH CŨ`** (63 tỉnh/thành) dựa vào Địa chỉ, Điểm đăng ký, từ điển 3.321 Phường/Xã/Đặc khu và đầu Biển số.
   - Tự động điền các ô trống **`Loại xe`** và **`Nhãn hiệu`** bằng cơ chế 4 tầng (Quy tắc tự học → Tự học từ chính file → Bộ mã WMI/VIN & từ khóa dòng xe → Gắn cờ Rà soát).
   - Chuẩn hóa lỗi chính tả nhãn hiệu thường gặp (`VINFSAT`, `MERCEDES`, `MITUBISCHI`, `VOLKWAGEN`, `PORCHE`, `SABARU`...).
2. **Rà soát & Tự học**:
   - Sửa nhanh các dòng chưa chắc chắn, áp dụng hàng loạt cho các dòng cùng `Số loại` và lưu quy tắc cho các tháng sau.
3. **3 Bảng Báo cáo chuẩn THACO AUTO** + Bộ lọc **Màu biển** trực tiếp (*Tất cả / Biển trắng (Không KD) / Biển vàng (Kinh doanh) / Biển xanh*):
   - **Bảng 1**: Đăng ký mới & sang tên theo thương hiệu (tách `MAZDA PREMIUM`: CX-60, CX-90, MX-5; xe Trung Quốc khác đưa vào dòng `Xe khác` dưới SUBARU; `THACO AUTO` gồm KIA, Mazda, Mazda Premium, Peugeot, BMW, MINI, Jeep & RAM; tỷ trọng hiển thị `-` khi ĐK Mới = 0).
   - **Bảng 2**: Đăng ký sang tên theo dòng xe THACO AUTO (`JEEP & RAM` cộng dồn vào `PG (KHÁC)`; `MINI` cộng dồn vào `BMW (KHÁC)`).
   - **Bảng 3**: Đăng ký sang tên theo 63 Tỉnh/Thành cũ, 21 Công ty Tỉnh thành chia 2 miền Bắc / Nam (`PEUGEOT` gồm JEEP & RAM).
4. **Xuất file Excel phong cách THACO AUTO**:
   - **Báo cáo 3 bảng** (`BaoCao_SangTen_THACO_{năm}_{màu_biển}.xlsx`) với đầy đủ **công thức động Excel** (`SUM`, `IF`), merge ô, định dạng màu sắc, freeze pane, khổ in A4 ngang — gồm sheet tổng hợp `BaoCao_TongHop` và 3 sheet riêng biệt.
   - **Dữ liệu thô đã làm sạch** (`DuLieu_DaXuLy_T{m}.{yy}.xlsx`).
5. **Tổng quan (Dashboard)** với 5 KPI và 5 biểu đồ tương tác + **Sao lưu/Khôi phục JSON**.
