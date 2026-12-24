# Xuân Thắng Hub (`https://xuanthang.io.vn`)

Website tổng giới thiệu giải pháp website và công cụ số cho cá nhân, hộ kinh doanh. Triển khai trực tiếp trên **Cloudflare Pages + Functions + D1** (và hỗ trợ chạy preview cục bộ bằng Node.js Express).

## Cấu trúc thư mục

- `public/` — Giao diện người dùng & quản trị (HTML/CSS/ES Modules, không cần build framework)
  - `index.html`, `admin.html`, `style.css`
  - `data/projects.config.json` — Nguồn dữ liệu gốc cho dự án, gói dịch vụ, bài viết, pháp lý và cài đặt
  - `js/shared.js` — Escape HTML, kiểm tra URL an toàn, validation dùng chung
  - `js/app.js` — Trang chủ, lọc/tìm kiếm, chi tiết dự án, gói dịch vụ, hướng dẫn, form tư vấn, pháp lý
  - `js/admin.js` — Đăng nhập / thiết lập lần đầu, tổng quan, CRM leads, CRUD đầy đủ, xuất CSV
  - `assets/` — Ảnh minh họa cho 4 dự án mẫu (có thể thay bằng URL ảnh `https://` thật trong Admin)
  - `_headers`, `_redirects`, `robots.txt`, `sitemap.xml`
- `functions/` — Cloudflare Pages Functions API
  - `api/[[path]].ts` — Toàn bộ endpoint `/api/*`
  - `_lib/crypto.ts` — PBKDF2-SHA256, HMAC-SHA256, so sánh thời gian hằng (constant-time)
  - `_lib/validation.ts` — Kiểm tra dữ liệu đầu vào, schema nội dung, chặn SSRF webhook
- `migrations/0001_init.sql` & `schema.sql` — Schema Cloudflare D1 (`leads`, `content`, `hits`)
- `server.js` — Server Express chạy thử cục bộ / preview (mô phỏng D1 bằng bộ nhớ RAM)
- `hash.mjs` — Script tạo `ADMIN_SALT`, `ADMIN_HASH`, `SESSION_SECRET`

## Chạy thử cục bộ (Node.js)

```bash
npm install
npm run lint
npm run typecheck
npm run build
npm run dev
```

Mở `http://localhost:3000` (trang chủ) và `http://localhost:3000/admin` (quản trị).

## Checklist triển khai Cloudflare (`xuanthang.io.vn`)

1. **Tạo D1 database**:
   ```bash
   npx wrangler d1 create xuanthang
   ```
   Dán `database_id` vào `wrangler.toml`.
2. **Chạy migration/schema D1**:
   ```bash
   npx wrangler d1 execute xuanthang --remote --file=migrations/0001_init.sql
   ```
3. **Tạo Pages project**:
   ```bash
   npx wrangler pages project create xuanthang-hub
   ```
4. **Cấu hình Secrets** (khuyến nghị đặt trước khi mở công khai `/admin`):
   ```bash
   node hash.mjs 'mat-khau-dai-it-nhat-10-ky-tu'
   npx wrangler pages secret put ADMIN_SALT --project-name xuanthang-hub
   npx wrangler pages secret put ADMIN_HASH --project-name xuanthang-hub
   npx wrangler pages secret put SESSION_SECRET --project-name xuanthang-hub
   # Tùy chọn (phải dùng https://):
   npx wrangler pages secret put WEBHOOK_URL --project-name xuanthang-hub
   ```
5. **Gắn D1 binding trong Dashboard** (nếu triển khai qua Git integration):
   - Project → **Settings** → **Bindings** → Add **D1 database** với tên biến `DB`, chọn database `xuanthang`.
6. **Deploy & Custom domain**:
   ```bash
   npx wrangler pages deploy public --project-name xuanthang-hub
   ```
   Sau đó vào **Custom domains** gắn `xuanthang.io.vn` (bật HTTPS/TLS 1.2+).
7. **Bảo vệ thêm `/admin` (tùy chọn nâng cao)**:
   - Bật **Cloudflare Zero Trust Access** bảo vệ đường dẫn `xuanthang.io.vn/admin*` và `xuanthang.io.vn/api/admin/*` bằng email OTP của bạn.
