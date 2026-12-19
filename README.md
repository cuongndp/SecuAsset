# SecuAM

**Hệ thống quản lý tài sản và thiết bị an ninh** (Đề tài G1.10 – HKDN UTH – Gtel OTS)

## 1. Giới thiệu
SecuAM là phần mềm web quản lý vòng đời camera, cảm biến, báo cháy, báo động, thiết bị mạng, lưu trữ và các thiết bị chuyên dụng trong hệ thống an ninh — từ tiếp nhận, cấp phát, điều chuyển, thu hồi, bảo trì/sửa chữa đến kiểm kê và thống kê báo cáo.

## 2. Chức năng chính theo vai trò

### Quản trị viên (`ADMIN`)
- **Tổng quan quản trị:** theo dõi tình trạng người dùng, phân bố thiết bị và hoạt động hệ thống.
- **Quản lý người dùng:** tạo/sửa/xóa tài khoản, gán vai trò & phòng ban, khóa/mở khóa tài khoản.
- **Quản lý tổ chức & danh mục nền tảng:** Phòng ban, Danh mục thiết bị, Vị trí lưu trữ/lắp đặt.
- **Nhật ký hệ thống (`Audit Logs`):** truy vết toàn bộ thao tác thay đổi dữ liệu và lịch sử truy cập.
- **Cấu hình hệ thống (`Settings`):** thiết lập chính sách hệ thống và tùy chỉnh giao diện.

### Quản lý tài sản (`MANAGER`)
- **Quản lý tài sản & mã QR:** tiếp nhận/thêm/sửa/xóa tài sản, tải ảnh thiết bị, tra cứu và in mã QR định danh.
- **Cấp phát & Bàn giao:** xuất thiết bị từ kho cho nhân viên/phòng ban kèm phiếu bàn giao.
- **Điều chuyển & Thu hồi:** luân chuyển vị trí/phòng ban hoặc thu hồi thiết bị về kho theo trạng thái thực tế.
- **Bảo trì & Yêu cầu sửa chữa:** lập lịch bảo trì định kỳ và tiếp nhận/xử lý phiếu báo hỏng từ nhân viên.
- **Kiểm kê & Báo cáo:** tạo đợt kiểm kê đối chiếu thực tế, chốt kết quả và xem báo cáo tổng hợp/khấu hao.

### Nhân viên (`EMPLOYEE`)
- **Tài sản được giao:** xem danh sách, chi tiết và thông số thiết bị đang quản lý; xác nhận bàn giao hoặc gửi đề nghị trả thiết bị.
- **Báo hỏng & Yêu cầu bảo trì:** gửi phiếu báo sự cố kèm ảnh đính kèm và theo dõi tiến độ xử lý.
- **Thông báo & Hồ sơ cá nhân:** nhận thông báo nghiệp vụ qua chuông thông báo trên thanh tiêu đề, cập nhật thông tin và đổi mật khẩu.

### Bảo mật & Xác thực
- Đăng nhập JWT Access Token kết hợp Refresh Token (có cơ chế xoay vòng token).
- Cache session và ma trận phân quyền RBAC (`View / Create / Update / Delete`) trên **Redis** (`SessionCheckMiddleware`, `[CheckTokenAuthorize]`), thu hồi phiên ngay khi đăng xuất hoặc khóa tài khoản.
- Tự động khóa tài khoản khi đăng nhập sai quá **5 lần**; hỗ trợ khôi phục mật khẩu và mở khóa qua **OTP gửi Email SMTP**.

## 3. Công nghệ sử dụng
| Thành phần | Công nghệ |
|---|---|
| Front-end | React 19, Vite 8, Tailwind CSS 4, React Router 7, Recharts, Lucide React, `qrcode`, Nginx |
| Back-end | ASP.NET Core Web API (.NET 8), Entity Framework Core 8, BCrypt.Net, Swashbuckle (Swagger) |
| Cơ sở dữ liệu | SQL Server 2022 |
| Cache & Phiên | Redis 7 (`StackExchange.Redis`) |
| Email OTP (Dev / Prod) | Mailpit (Dev) / SMTP (Gmail SMTP hoặc máy chủ nội bộ) |
| Triển khai | Docker, Docker Compose |
| Quản lý công việc & Mã nguồn | Jira (SCRUM), Git, GitHub |

## 4. Cấu trúc thư mục
```text
SecuAsset/
├── backend/                     # ASP.NET Core 8 Web API
│   ├── Authorization/           # RBAC theo quyền (Perms, CheckTokenAuthorize, PermissionCacheService)
│   ├── Controllers/             # 20 API controllers (Auth, Assets, Assignments, Maintenance, ...)
│   ├── Data/                    # AppDbContext & DbInitializer (seed roles, permissions, admin)
│   ├── Dtos/                    # Request/Response DTOs
│   ├── Middleware/              # SessionCheckMiddleware (kiểm tra session Redis/DB)
│   ├── Migrations/              # EF Core Migrations
│   ├── Models/                  # Thực thể CSDL
│   ├── Services/                # Nghiệp vụ theo từng module (Assets, Email, Token, ...)
│   ├── Dockerfile
│   └── Program.cs
├── frontend/                    # React + Vite + Tailwind CSS
│   ├── src/
│   │   ├── components/          # Layout, DataTable, Modal, SearchableSelect, AssetFormModal, ...
│   │   ├── contexts/            # AuthContext, DataContext, ThemeContext, ToastContext
│   │   ├── pages/               # Giao diện theo vai trò (auth, admin, manager, employee)
│   │   ├── services/            # Gọi REST API từ backend
│   │   └── utils/
│   ├── nginx.conf               # Reverse proxy /api & /uploads sang api:8080
│   └── Dockerfile
├── docs/                        # Tài liệu dự án
├── docker-compose.yml           # Triển khai đồng bộ 5 container: db, redis, mailpit, api, web
├── SecuAsset.sln
└── README.md
```

## 5. Kiến trúc tổng quan
```text
Frontend (React + Nginx :8080)
   ├── /api/* , /uploads/* ──▶ ASP.NET Core Web API (:5080 / :8080 nội bộ)
                                   ├── Middleware: SessionCheckMiddleware + [CheckTokenAuthorize]
                                   ├── Services ──▶ EF Core 8 ──▶ SQL Server 2022 (:14330)
                                   ├── Cache ──────▶ Redis 7 (:6379)
                                   └── Mail ───────▶ SMTP / Mailpit (:1025 / UI :8025)
```

## 6. Thành viên nhóm
| STT | Họ tên | Vai trò |
|---|---|---|
| 1 | Nguyễn Đăng Phúc Cường | Leader |
| 2 | Nguyễn Quốc Thắng | Thành viên |
| 3 | Lê Hải Bằng | Thành viên |
| 4 | Nguyễn Đức Chung | Thành viên |
| 5 | Phan Khánh Huy | Thành viên |

## 7. Yêu cầu môi trường
- **Chạy nhanh toàn bộ hệ thống:** Docker Desktop (Docker Engine + Docker Compose)
- **Phát triển trực tiếp (tuỳ chọn):** .NET 8 SDK, Node.js 22+, SQL Server, Redis, Visual Studio 2022 / VS Code, Git

## 8. Hướng dẫn chạy hệ thống

### Cách 1: Chạy bằng Docker Compose (Khuyến nghị)
1. Tạo tệp `.env` ở thư mục gốc với các biến môi trường cần thiết:
   ```env
   MSSQL_SA_PASSWORD=<Mật_khẩu_SA_SQL_Server>
   JWT_KEY=<Chuỗi_bí_mật_JWT_tối_thiểu_32_ký_tự>

   # Tuỳ chọn SMTP thật (nếu bỏ trống sẽ dùng Mailpit nội bộ ở cổng 8025)
   SMTP_HOST=mailpit
   SMTP_PORT=1025
   SMTP_USER=
   SMTP_PASS=
   SMTP_FROM=noreply@secuam.local
   SMTP_FROM_NAME=SecuAM Security
   SMTP_SSL=false
   ```
2. Khởi chạy các container:
   ```bash
   docker compose up -d --build
   ```
3. Truy cập các dịch vụ:
   - **Giao diện Web:** `http://localhost:8080`
   - **Backend API / Swagger:** `http://localhost:5080/swagger`
   - **Mailpit Web UI (xem email OTP khi dev):** `http://localhost:8025`
   - **SQL Server:** `localhost,14330` (dữ liệu và ảnh upload được lưu bền vững trong Docker volumes `sqlserver_data`, `redis_data`, `uploads_data`)

4. **Tài khoản Admin khởi tạo mặc định** (khi DB trống, do `DbInitializer` tạo tự động):
   - Tài khoản: `admin`
   - Mật khẩu: `SecuAM@2026` *(nên đổi ngay sau khi đăng nhập lần đầu)*

### Cách 2: Chạy Frontend / Backend riêng để phát triển
- **Backend:**
  ```bash
  cd backend
  dotnet restore
  dotnet run
  ```
- **Frontend:**
  ```bash
  cd frontend
  npm install
  npm run dev
  ```

## 9. Quy tắc làm việc với Git
- Nhánh chính: `main` (không đẩy trực tiếp).
- Mỗi chức năng một nhánh: `feature/<tên-chức-năng>`, ví dụ `feature/qr-code`.
- Làm xong tạo Pull Request, có ít nhất 1 thành viên xem lại trước khi merge.
- Commit message rõ ràng, ví dụ: `feat: thêm API danh sách tài sản`.

## 10. Tiến độ
Theo dõi trên Jira (dự án SCRUM).
