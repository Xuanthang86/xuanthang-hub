# Xuân Thắng Hub (`https://xuanthang.io.vn`)

Website tổng giới thiệu năng lực, sản phẩm đã triển khai (`T Flora`, `DAD Explore`, `Autopost`, `Wanderer’s Journeys`), giải pháp, dịch vụ, bảng giá, kiến thức và hệ thống Admin CMS/CRM/RBAC cho cá nhân và hộ kinh doanh.

Kiến trúc chính: **Cloudflare Pages + Pages Functions + D1** (kèm `server.js` chạy Express preview cục bộ — dùng bộ nhớ RAM chỉ để thử nghiệm, **không** dùng RAM cho Production).

## Cấu trúc thư mục

- `public/` — Frontend tĩnh (HTML/CSS/ES Modules, không cần build framework)
  - `index.html`, `admin.html`, `style.css`
  - `data/projects.config.json` — Nguồn dữ liệu gốc duy nhất cho `settings`, `home`, `capabilities`, `projects`, `solutions`, `services`, `plans`, `process`, `posts`, `pages`
  - `js/shared.js` — RBAC permissions, validation dùng chung, escape HTML, render Markdown an toàn, URL/webhook guard
  - `js/app.js` — Giao diện Public (Trang chủ, Sản phẩm & chi tiết, Giải pháp & chi tiết, Dịch vụ, Bảng giá, Kiến thức & chi tiết, Giới thiệu, Liên hệ, Pháp lý, SEO/JSON-LD động)
  - `js/admin.js` — Admin CMS dạng sidebar (Dashboard, CRM 9 trạng thái + ghi chú/lịch sử/CSV, Trang chủ & Hero, Dự án, Giải pháp, Dịch vụ, Bảng giá, Blog, Media, Tài khoản & Audit Logs, Cài đặt/SEO/Pháp lý, Hệ thống & Sao lưu/Khôi phục an toàn)
  - `assets/` — Ảnh minh họa local cho 4 dự án mẫu
  - `_headers`, `_redirects`, `robots.txt`, `sitemap.xml`
- `functions/` — Cloudflare Pages Functions API
  - `api/[[path]].ts` — Toàn bộ `/api/*` có RBAC backend, session hash trong D1, rate limit, CSRF, chống duplicate lead, SSRF guard, audit log
  - `_lib/crypto.ts` — PBKDF2-SHA256, SHA-256 session token hash, HMAC-SHA256, so sánh thời gian hằng
  - `_lib/validation.ts` — Strict validation schemas & RBAC permissions
- `migrations/`
  - `0001_init.sql` — Schema nền (`leads`, `content`, `hits`)
  - `0002_crm_rbac.sql` — Migration cộng thêm (`lead_notes`, `lead_history`, `media`, `users`, `sessions`, `audit_logs`, cột CRM mở rộng cho `leads`)
- `schema.sql` — Schema tổng đồng bộ cho database D1 tạo mới
- `server.js` — Server Express cục bộ / preview
- `hash.mjs` — Tạo `ADMIN_SALT`, `ADMIN_HASH`, `SESSION_SECRET`

## Chạy thử & kiểm tra cục bộ

```bash
npm install
npm run typecheck
npm run lint
npm run build
npm run dev
```

Mở `http://localhost:3000` (trang chủ) và `http://localhost:3000/admin` (quản trị).

## Vai trò phân quyền (RBAC)

- `super_admin`: toàn quyền (CMS, Media, CRM, xóa leads, quản lý tài khoản, thu hồi session, Audit Logs, sao lưu & khôi phục CMS).
- `admin`: quản lý CMS, Media, CRM, xóa leads, xem Audit Logs và xuất sao lưu (không quản lý tài khoản/khôi phục).
- `content_manager`: Dashboard, Trang chủ, Dự án, Giải pháp, Dịch vụ, Bảng giá, Kiến thức, Cài đặt/SEO/Pháp lý và Media.
- `sales`: Dashboard và CRM khách hàng tiềm năng (xem, cập nhật trạng thái, ghi chú, xuất CSV).

## Triển khai Cloudflare (`xuanthang.io.vn`)

> Không ghi đè database hoặc thay đổi DNS khi chưa sao lưu.

1. Tạo D1 (nếu chưa có): `npx wrangler d1 create xuanthang` và điền `database_id` thật vào `wrangler.toml`.
2. Áp dụng schema/migration an toàn:
   - Database mới: `npx wrangler d1 execute xuanthang --remote --file=schema.sql`
   - Database đã chạy `0001_init.sql`: sao lưu trước (`npx wrangler d1 export xuanthang --remote --output=backup.sql`), sau đó chạy `npx wrangler d1 execute xuanthang --remote --file=migrations/0002_crm_rbac.sql`.
3. Gắn D1 binding trong Cloudflare Pages → **Settings → Bindings → D1 database** tên biến `DB`.
4. Cấu hình Secrets tùy chọn (nếu dùng đăng nhập env fallback thay cho khởi tạo `users` lần đầu):
   ```bash
   node hash.mjs 'mat-khau-manh-it-nhat-10-ky-tu'
   npx wrangler pages secret put ADMIN_SALT --project-name xuanthang-hub
   npx wrangler pages secret put ADMIN_HASH --project-name xuanthang-hub
   npx wrangler pages secret put SESSION_SECRET --project-name xuanthang-hub
   # Tùy chọn (phải là https:// công khai):
   npx wrangler pages secret put WEBHOOK_URL --project-name xuanthang-hub
   ```
5. Deploy sau khi kiểm tra:
   ```bash
   npx wrangler pages deploy public --project-name xuanthang-hub
   ```
   (Loại bỏ thư mục `public/assets/aistudio/` nếu tồn tại trong workspace trước khi push lên GitHub hoặc deploy.)
6. **Cloudflare Access vs RBAC nội bộ**: Nếu bật **Cloudflare Zero Trust Access** cho `/admin*` và `/api/admin/*`, đó là lớp xác thực biên (Zero Trust email OTP), còn tài khoản/RBAC trong bảng `users` kiểm soát quyền thao tác từng module bên trong ứng dụng.

## Phân loại chi phí vận hành

- **Chi phí bắt buộc**: Tên miền riêng hàng năm (`xuanthang.io.vn`).
- **Chi phí theo mức sử dụng**: Cloudflare Pages/Functions/D1 có gói miễn phí phù hợp quy mô nhỏ; hạn mức có thể thay đổi và phát sinh phí khi lưu lượng vượt giới hạn.
- **Chi phí tùy chọn**: API AI (Gemini/OpenAI/Claude), Cloudflare R2/ImageKit khi media lớn, dịch vụ email chuyên nghiệp, bảo trì định kỳ.
