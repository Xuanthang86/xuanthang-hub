# MẠCH SỐ (`https://xuanthang.io.vn`)

> Lưu ý: **`MẠCH SỐ`** là **tên thương hiệu tạm thời**, được quản lý tập trung tại `public/data/projects.config.json` (`settings`) và chỉnh sửa trực tiếp trong **Admin → Cài đặt, SEO & Pháp lý** mà không cần sửa rải rác mã nguồn. Tên miền chính thức giữ nguyên: `https://xuanthang.io.vn`.

Website **dịch vụ xây dựng website, phần mềm & giải pháp số** cho cá nhân, hộ kinh doanh và doanh nghiệp (định vị service-first: dịch vụ, bảng giá, quy trình & kiến thức làm trọng tâm; các sản phẩm đã triển khai đóng vai trò **dự án tham khảo**), kèm hệ thống Admin CMS/CRM/RBAC.

Kiến trúc chính: **Cloudflare Pages + Pages Functions + D1** (kèm `server.js` chạy Express preview cục bộ — dùng bộ nhớ RAM chỉ để thử nghiệm, **không** dùng RAM cho Production).

## Cấu trúc thư mục

- `public/` — Frontend tĩnh (HTML/CSS/ES Modules, không cần build framework)
  - `index.html`, `admin.html`
  - `css/` — Hệ thống giao diện sáng, Header/Footer trắng: `tokens.css`, `base.css` (bao gồm `.content-copy` căn đều chọn lọc, tự chuyển trái trên mobile ≤ 480px), `layout.css`, `components.css` (accordion `<details>/<summary>`, bảng so sánh gói 16 hạng mục sticky cột trái), `public.css`, `admin.css`
  - `assets/brand/` — Bộ nhận diện SVG: `logo-mark.svg`, `logo-horizontal.svg`, `favicon.svg`, `hero-platform.svg` (minh họa Hero về nền tảng website/CMS/responsive/SEO)
  - `assets/` — Ảnh dự án tham khảo (`T Flora`, `DAD Explore`, `Autopost`, `Wanderer’s Journeys` — hiển thị giới hạn trên trang chủ qua `home.maxHomeProjects`, không công khai link GitHub)
  - `data/projects.config.json` — Nguồn dữ liệu cấu hình gốc cho `settings` (thương hiệu, màu sắc, logo, favicon, chủ sở hữu pháp lý), `home` (gồm `maxHomeProjects`), `capabilities`, `projects`, `solutions` (8 nhóm), `services` (16 dịch vụ với trang chi tiết `/services/{slug}`), `plans` (4 gói với `coreFeatures`, `extendedFeatures`, ma trận `compare` 16 hạng mục), `process` (7 bước), `posts` (4 bài), `pages` (7 trang pháp lý)
  - `js/shared.js` — `DEFAULT_BRAND`, `PLAN_COMPARE_ROWS`, `PLAN_COMPARE_VALUES`, `applyBrandTheme()`, RBAC permissions, validation dùng chung (bao gồm kiểm tra opt-in đồng ý dữ liệu cá nhân), escape HTML, render Markdown an toàn, URL/webhook guard
  - `js/public/` — Public SPA modular: `icons.js`, `seo.js`, `views.js`, `main.js` (bao gồm `/services/{slug}`, `/solutions/{slug}`, `/plans`, `/products`, `/p/{id}`, `/blog/{slug}` và trang 404 theo nhận diện thương hiệu)
  - `js/admin/` — Admin CMS modular: `dom.js`, `views-crm.js`, `views-cms.js` (thẻ thu gọn, tìm kiếm/lọc dịch vụ & bài viết, chỉnh sửa ma trận so sánh 16 hạng mục), `views-system.js`, `main.js`
  - `_headers`, `_redirects` (có `/services/*`), `robots.txt`, `sitemap.xml`
- `functions/` — Cloudflare Pages Functions API
  - `api/[[path]].ts` — Toàn bộ `/api/*` có RBAC backend, session hash trong D1, rate limit, CSRF, chống duplicate lead, SSRF guard, audit log
  - `_lib/crypto.ts` — PBKDF2-SHA256, SHA-256 session token hash, HMAC-SHA256, so sánh thời gian hằng
  - `_lib/validation.ts` — Strict validation schemas (đồng bộ `services`, `solutions`, `plans.compare`, `home.maxHomeProjects`), opt-in consent check & RBAC permissions
- `migrations/`
  - `0001_init.sql` — Schema nền (`leads`, `content`, `hits`)
  - `0002_crm_rbac.sql` — Migration cộng thêm (`lead_notes`, `lead_history`, `media`, `users`, `sessions`, `audit_logs`, cột CRM mở rộng cho `leads`)
- `schema.sql` — Schema tổng đồng bộ cho database D1 tạo mới
- `server.js` — Server Express cục bộ / preview (kèm trả HTTP `404` HTML cho route không tồn tại)
- `hash.mjs` — Tạo `ADMIN_SALT`, `ADMIN_HASH`, `SESSION_SECRET`

## Đổi thương hiệu / Logo / Màu sắc tập trung

1. **Qua giao diện Admin**: Đăng nhập `/admin` → **Cài đặt, SEO & Pháp lý** → cập nhật `name`, `nameLatin`, `shortName`, `englishDesc`, `tagline`, `taglineEn`, `logoUrl`, `logoMarkUrl`, `faviconUrl`, `appleTouchIconUrl`, `primaryColor`, `primaryHoverColor`, `darkColor`, `legalOwner`, `privacyContact`.
2. **Hoặc qua file cấu hình gốc** (cho triển khai mới): sửa object `settings` trong `public/data/projects.config.json` và thay các file SVG trong `public/assets/brand/`.

> Các trang công khai, SEO metadata, favicon, header/footer và trang Admin tự động áp dụng cấu hình mới qua `applyBrandTheme()`.

## Chạy thử & kiểm tra cục bộ

```bash
npm install
npm run typecheck
npm run lint
npm run build
npm run dev
```

Mở `http://localhost:3000` (trang chủ) và `http://localhost:3000/admin` (quản trị).

## Lưu ý pháp lý & bảo vệ dữ liệu cá nhân

- Biểu mẫu liên hệ sử dụng **checkbox đồng ý không tick sẵn (explicit opt-in)** và backend từ chối yêu cầu nếu thiếu xác nhận đồng ý.
- Checkbox nhận thông tin bài viết/sản phẩm mới được tách riêng và không bắt buộc.
- Bộ trang chính sách gồm: *Chính sách bảo mật*, *Chính sách bảo vệ dữ liệu cá nhân*, *Điều khoản sử dụng*, *Chính sách cookie*, *Điều khoản cung cấp dịch vụ*, *Liên hệ & tiếp nhận khiếu nại*, *Bản quyền và sở hữu trí tuệ*.
- **Không** tự điền thông tin pháp nhân, MST, địa chỉ hoặc số điện thoại giả định; chủ sở hữu cần bổ sung thông tin thật và rà soát theo pháp luật hiện hành (Luật BVDLCN 91/2025/QH15, Nghị định 356/2025/NĐ-CP, Luật TMĐT 122/2025/QH15 khi phát sinh giao dịch điện tử).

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
