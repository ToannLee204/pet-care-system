# Pet Care System

Hệ thống quản lý và đặt lịch dịch vụ chăm sóc thú cưng được xây dựng nhằm hỗ trợ các cơ sở chăm sóc thú cưng quản lý hoạt động kinh doanh, tối ưu quy trình đặt lịch và nâng cao trải nghiệm khách hàng.

Dự án được phát triển trong khuôn khổ đồ án tốt nghiệp.

## 1. Giới thiệu

Pet Care System là ứng dụng web hỗ trợ quản lý các dịch vụ chăm sóc chó và mèo tại một cơ sở chăm sóc thú cưng.

Hệ thống cho phép khách hàng tìm hiểu dịch vụ, quản lý hồ sơ thú cưng, đặt lịch trực tuyến, theo dõi quá trình chăm sóc, thanh toán và đánh giá chất lượng dịch vụ.

Đồng thời, hệ thống hỗ trợ cơ sở quản lý khách hàng, nhân viên, lịch làm việc, dịch vụ, lịch hẹn, hóa đơn và hoạt động chăm sóc thú cưng.

## 2. Chức năng chính

### 2.1. Khách vãng lai (Guest)

- Xem danh mục dịch vụ.
- Xem thông tin dịch vụ đơn và combo.
- Tra cứu bảng giá và thời lượng dịch vụ.
- Xem đánh giá công khai.
- Đăng ký và đăng nhập tài khoản.

### 2.2. Khách hàng (Customer)

- Quản lý thông tin cá nhân.
- Quản lý hồ sơ thú cưng.
- Đặt lịch chăm sóc trực tuyến.
- Tra cứu khung giờ còn trống.
- Lựa chọn nhân viên chăm sóc.
- Thay đổi và hủy lịch hẹn theo quy định.
- Theo dõi trạng thái lịch hẹn.
- Xem lịch sử chăm sóc và hình ảnh thú cưng.
- Tra cứu hóa đơn và lịch sử thanh toán.
- Thanh toán trực tuyến qua VNPay Sandbox.
- Đánh giá chất lượng dịch vụ.

### 2.3. Nhân viên (Staff)

- Quản lý thông tin cá nhân.
- Xem lịch làm việc được phân công.
- Tra cứu khách hàng và thú cưng.
- Hỗ trợ đặt lịch tại cửa hàng.
- Tiếp nhận thú cưng.
- Thực hiện quy trình chăm sóc.
- Ghi nhận nhật ký và hình ảnh chăm sóc.
- Xác nhận thanh toán tiền mặt theo quyền được cấp.
- Bàn giao thú cưng cho khách hàng.

### 2.4. Quản trị viên (Admin)

- Quản lý tài khoản và phân quyền truy cập.
- Quản lý khách hàng.
- Quản lý nhân viên.
- Quản lý loại và giống thú cưng.
- Quản lý hồ sơ thú cưng.
- Quản lý danh mục dịch vụ.
- Quản lý dịch vụ đơn và combo.
- Quản lý bảng giá và thời lượng dịch vụ.
- Quản lý ca làm việc và phân công nhân viên.
- Quản lý và điều phối lịch hẹn.
- Theo dõi quá trình chăm sóc.
- Quản lý hóa đơn và thanh toán.
- Quản lý và phản hồi đánh giá của khách hàng.

## 3. Công nghệ sử dụng

### Frontend (dự kiến)

| Công nghệ | Mục đích |
|---|---|
| ReactJS | Xây dựng giao diện người dùng |
| JavaScript | Ngôn ngữ lập trình |
| HTML5 | Cấu trúc giao diện |
| CSS3 | Thiết kế giao diện |

### Backend

| Công nghệ | Mục đích |
|---|---|
| Node.js | Môi trường thực thi JavaScript |
| Express.js | Xây dựng RESTful API |
| Sequelize | ORM và truy vấn cơ sở dữ liệu |
| MySQL2 | Kết nối cơ sở dữ liệu |
| JWT | Xác thực người dùng |
| Scrypt | Băm mật khẩu |
| Zod | Kiểm tra dữ liệu đầu vào |
| Multer | Xử lý tải tệp |
| VNPay Sandbox | Tích hợp thanh toán trực tuyến |

### Database

| Công nghệ | Mục đích |
|---|---|
| MariaDB | Hệ quản trị cơ sở dữ liệu |
| Sequelize Migration | Quản lý phiên bản cấu trúc cơ sở dữ liệu |
| InnoDB | Hỗ trợ transaction và khóa bản ghi |

### Công cụ phát triển

- Visual Studio Code
- Git và GitHub
- Postman
- XAMPP
- phpMyAdmin

## 4. Kiến trúc hệ thống

Dự án được xây dựng theo mô hình Client–Server, sử dụng RESTful API để trao đổi dữ liệu giữa Frontend và Backend.

Backend được tổ chức theo từng module nghiệp vụ.

| Thành phần | Trách nhiệm |
|---|---|
| Route | Khai báo đường dẫn API |
| Middleware | Xác thực, phân quyền và xử lý yêu cầu |
| Validation | Kiểm tra và chuẩn hóa dữ liệu đầu vào |
| Controller | Tiếp nhận yêu cầu và trả phản hồi |
| Service | Xử lý nghiệp vụ và transaction |
| Repository | Truy vấn và thao tác cơ sở dữ liệu |
| Model | Định nghĩa dữ liệu và quan hệ |

## 5. Cấu trúc dự án

```text
pet-care-system/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── constants/
│   │   ├── errors/
│   │   ├── middlewares/
│   │   ├── models/
│   │   ├── modules/
│   │   ├── routes/
│   │   ├── utils/
│   │   ├── validations/
│   │   ├── app.js
│   │   └── server.js
│   ├── scripts/
│   ├── package.json
│   └── .env.example
├── frontend/
└── README.md
```

## 6. Quy trình nghiệp vụ chính

```mermaid
flowchart TD
    A[Đặt lịch dịch vụ] --> B[Xác nhận lịch hẹn]
    B --> C[Tiếp nhận thú cưng]
    C --> D[Thực hiện chăm sóc]
    D --> E[Hoàn thành dịch vụ]
    E --> F[Lập hóa đơn]
    F --> G{Thanh toán}
    G --> H[Tiền mặt]
    G --> I[VNPay]
    H --> J[Xác nhận thanh toán]
    I --> J
    J --> K[Bàn giao thú cưng]
    K --> L[Hoàn thành lịch hẹn]
    L --> M[Đánh giá dịch vụ]
```

## 7. Hướng dẫn cài đặt Backend

### 7.1. Yêu cầu môi trường

- Node.js 22.x
- npm
- MariaDB 10.4 hoặc môi trường tương thích
- Git

### 7.2. Sao chép dự án

```bash
git clone https://github.com/ToannLee204/pet-care-system.git
cd pet-care-system
```

### 7.3. Cài đặt thư viện

```bash
cd backend
npm install
```

### 7.4. Cấu hình biến môi trường

Tạo file `.env` trong thư mục `backend` dựa trên file `.env.example`.

Ví dụ cấu hình cơ bản:

```env
NODE_ENV=development
PORT=5000

CLIENT_URL=http://localhost:5173

DB_HOST=localhost
DB_PORT=3306
DB_NAME=pet_care_system
DB_USER=root
DB_PASSWORD=
```

Bổ sung cấu hình JWT, thanh toán và các biến môi trường khác theo yêu cầu của dự án.

Không đưa mật khẩu, khóa bí mật hoặc thông tin xác thực thực tế lên GitHub.

### 7.5. Khởi tạo cơ sở dữ liệu

Tạo database trong MariaDB.

```sql
CREATE DATABASE pet_care_system
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;
```

Chạy migration:

```bash
npm run db:migrate
```

### 7.6. Khởi tạo tài khoản quản trị viên

```bash
npm run create:admin
```

### 7.7. Khởi động Backend

```bash
npm run dev
```

Backend mặc định hoạt động tại:

```text
http://localhost:5000
```

Kiểm tra kết nối API:

```http
GET http://localhost:5000/api/v1/health
```

## 8. Một số cơ chế xử lý nghiệp vụ

- Xác thực và phân quyền truy cập theo vai trò.
- Kiểm tra quyền sở hữu dữ liệu khách hàng.
- Tính giá dịch vụ theo đặc điểm thú cưng.
- Tính toán thời lượng thực hiện dịch vụ.
- Kiểm tra khung giờ và lịch làm việc của nhân viên.
- Ngăn chặn đặt lịch trùng.
- Tự động phân bổ nhân viên phù hợp.
- Quản lý trạng thái lịch hẹn theo quy trình nghiệp vụ.
- Lưu giữ thông tin giá dịch vụ tại thời điểm đặt lịch.
- Sử dụng transaction và khóa bản ghi để xử lý đồng thời.
- Ngăn chặn ghi nhận thanh toán trùng lặp.
- Kiểm tra tính hợp lệ của thông báo thanh toán VNPay.
- Ngăn chặn đánh giá trùng lặp.
- Bảo toàn lịch sử dữ liệu bằng cơ chế xóa mềm.

## 9. Trạng thái phát triển

Dự án đang trong quá trình phát triển.

| Phân hệ | Trạng thái |
|---|---|
| Thiết kế cơ sở dữ liệu | Hoàn thành |
| Xác thực và phân quyền | Hoàn thành |
| Quản lý tài khoản | Hoàn thành |
| Quản lý khách hàng | Hoàn thành |
| Quản lý nhân viên | Hoàn thành |
| Quản lý thú cưng | Hoàn thành |
| Quản lý dịch vụ và combo | Hoàn thành |
| Quản lý bảng giá | Hoàn thành |
| Quản lý ca làm việc | Hoàn thành |
| Quản lý lịch hẹn | Hoàn thành |
| Tiếp nhận và chăm sóc | Hoàn thành |
| Hóa đơn và thanh toán | Hoàn thành nghiệp vụ nội bộ |
| Đánh giá và phản hồi | Hoàn thành |
| Thông báo và nhắc lịch | Chưa triển khai |
| Báo cáo và thống kê | Chưa triển khai |
| Giao diện người dùng | Chưa hoàn thành |

### Thông tin Backend hiện tại

| Thành phần | Số lượng |
|---|---:|
| Database Migration | 25 |
| Bảng nghiệp vụ | 22 |
| Sequelize Model | 22 |
| Association | 72 |
| API nghiệp vụ | 127 |

Thanh toán VNPay đang được tích hợp trong môi trường Sandbox.
Việc xác minh IPN thực tế từ nhà cung cấp vẫn đang được tiếp tục.

## 10. Phạm vi dự án

Phiên bản hiện tại tập trung vào hoạt động quản lý dịch vụ chăm sóc thú cưng tại một cơ sở.

Các chức năng khám chữa bệnh thú y, quản lý kho hàng, bán sản phẩm, tính lương và quản lý nhiều chi nhánh nằm ngoài phạm vi phiên bản hiện tại.

