# MẠCH SỐ (`https://xuanthang.io.vn`)

> Lưu ý: **`MẠCH SỐ`** là **tên thương hiệu tạm thời**, được quản lý tập trung tại `public/data/projects.config.json` (`settings`) và chỉnh sửa trực tiếp trong **Admin → Cài đặt, SEO & Pháp lý** mà không cần sửa rải rác mã nguồn. Tên miền chính thức giữ nguyên: `https://xuanthang.io.vn`.

Website **dịch vụ xây dựng website, phần mềm & giải pháp số** cho cá nhân, hộ kinh doanh và doanh nghiệp (định vị service-first: dịch vụ, bảng giá, quy trình & kiến thức làm trọng tâm; các sản phẩm đã triển khai đóng vai trò **dự án tham khảo**), kèm hệ thống Admin CMS/CRM/RBAC.

Kiến trúc Production: **Cloudflare Workers + Workers Static Assets + D1** (kèm `server.js` chạy Express preview cục bộ — dùng bộ nhớ RAM chỉ để thử nghiệm, **không** dùng RAM cho Production). Worker xử lý `/api/*`, định tuyến `/admin` đến `admin.html` và chuyển các route SPA hợp lệ về `index.html`. Build kiểm tra TypeScript/Node, không tạo thư mục `dist`; thư mục static assets chính xác là `public`.

## Cấu trúc thư mục

- `public/` — Frontend tĩnh (HTML/CSS/ES Modules, không cần build framework)
  - `index.html`, `admin.html`
  - `css/` — Hệ thống **Fresh Tech Blue** (Header gradient xanh dương→cyan chữ trắng đạt WCAG AA, Footer xanh đậm→teal tách biệt, dải nền section xen kẽ `#FFFFFF` / `#E7F4FC` / `#E7F8F8`): `tokens.css`, `base.css`, `layout.css` (gồm `.privacy-bar`), `components.css`, `public.css`, `admin.css`
  - `assets/brand/` — Bộ nhận diện **8 file SVG vector**: `logo-mark.svg`, `logo-mark-light.svg`, `logo-mark-mono.svg`, `logo-horizontal.svg`, `logo-horizontal-dark.svg`, `logo-stacked.svg`, `favicon.svg`, `apple-touch-icon.svg` cùng `hero-platform.svg`
  - `assets/` — Ảnh dự án tham khảo (`T Flora`, `DAD Explore`, `Autopost`, `Wanderer’s Journeys` — hiển thị giới hạn trên trang chủ qua `home.maxHomeProjects`, không công khai link GitHub)
  - `data/projects.config.json` — Nguồn dữ liệu cấu hình gốc cho `settings` (thương hiệu, bảng màu Fresh Tech Blue, bộ 8 logo/favicon, chủ sở hữu pháp lý), `home` (gồm `maxHomeProjects`), `capabilities`, `projects`, `solutions` (8 nhóm), `services` (16 dịch vụ với trang chi tiết `/services/{slug}`), `plans` (4 gói với `coreFeatures`, `extendedFeatures`, ma trận `compare` 16 hạng mục), `process` (7 bước), `posts` (4 bài), `pages` (7 trang pháp lý)
  - `js/shared.js` — `DEFAULT_BRAND`, `PLAN_COMPARE_ROWS`, `PLAN_COMPARE_VALUES`, `ANALYTICS_EVENT_TYPES`, `getContrastRatio()`, `applyBrandTheme()`, RBAC permissions (gồm `analytics`), validation dùng chung, escape HTML, render Markdown an toàn, URL/webhook guard
  - `js/public/` — Public SPA modular: `icons.js`, `seo.js`, `analytics.js` (thống kê nội bộ ẩn danh có thanh chấp thuận `.privacy-bar` & tôn trọng DNT), `views.js`, `main.js`
  - `js/admin/` — Admin CMS modular: `dom.js`, `charts.js` (biểu đồ SVG tương tác zero-dependency + phễu chuyển đổi + breakdown bars), `views-crm.js` (Dashboard 5 hàng, tab Thống kê truy cập chuyên sâu + bộ lọc CRM), `views-cms.js` (thẻ thu gọn, tìm kiếm/lọc, liên kết xem nhanh trang public, chỉnh sửa ma trận so sánh 16 hạng mục), `views-system.js` (logo kit preview, color picker + hex, live Header/Footer preview, kiểm tra tương phản WCAG, khôi phục màu mặc định), `main.js`
  - `_headers`, `_redirects` (có `/services/*`), `robots.txt`, `sitemap.xml`
- `worker.ts` — Cloudflare Worker entrypoint, điều phối API và Static Assets.
- `functions/` — API dùng chung cho Cloudflare Worker (giữ wrapper Pages để tương thích khi cần rollback)
  - `api/[[path]].ts` — Toàn bộ `/api/*` gồm `POST /api/analytics/event`, `GET /api/admin/analytics`, `GET /api/admin/analytics/csv`, RBAC backend, session hash trong D1, rate limit, CSRF, chống duplicate lead, SSRF guard, audit log
  - `_lib/crypto.ts` — PBKDF2-SHA256, SHA-256 session token hash, HMAC-SHA256, so sánh thời gian hằng
  - `_lib/validation.ts` — Strict validation schemas (đồng bộ `analytics`, `services`, `solutions`, `plans.compare`, `home.maxHomeProjects`, `settings` màu/logo mở rộng), opt-in consent check & RBAC permissions
- `migrations/`
  - `0001_init.sql` — Schema nền (`leads`, `content`, `hits`)
  - `0002_crm_rbac.sql` — Migration cộng thêm (`lead_notes`, `lead_history`, `media`, `users`, `sessions`, `audit_logs`, cột CRM mở rộng cho `leads`)
  - `0003_analytics.sql` — Migration cộng thêm bảng `analytics_events` + 5 index (tách biệt hoàn toàn khỏi bảng `hits` rate-limit)
- `schema.sql` — Schema tổng đồng bộ cho database D1 tạo mới
- `server.js` — Server Express cục bộ / preview (đồng bộ toàn bộ API bao gồm Analytics in-memory & trả HTTP `404` HTML cho route không tồn tại)
- `hash.mjs` — Tạo `ADMIN_SALT`, `ADMIN_HASH`, `SESSION_SECRET`

## Đổi thương hiệu / Logo / Màu sắc tập trung

1. **Qua giao diện Admin**: Đăng nhập `/admin` → **Cài đặt, SEO & Pháp lý** → cập nhật `name`, `nameLatin`, `shortName`, `englishDesc`, `tagline`, `taglineEn`, `logoUrl`, `logoDarkUrl`, `logoMarkUrl`, `logoMarkLightUrl`, `logoStackedUrl`, `faviconUrl`, `appleTouchIconUrl`, 8 màu Fresh Tech Blue (`primaryColor`, `primaryHoverColor`, `cyanColor`, `darkColor`, `headerStartColor`, `headerEndColor`, `footerStartColor`, `footerEndColor`), `legalOwner`, `privacyContact`. Trang cài đặt có khung xem trước Header/Footer trực tiếp, cảnh báo tỷ lệ tương phản WCAG AA và nút **Khôi phục màu mặc định**.
2. **Hoặc qua file cấu hình gốc** (cho triển khai mới): sửa object `settings` trong `public/data/projects.config.json` và thay các file SVG trong `public/assets/brand/`.

> Các trang công khai, SEO metadata, favicon, header/footer và trang Admin tự động áp dụng cấu hình mới qua `applyBrandTheme()`.

## Hệ thống Thống kê nội bộ (First-party Privacy-safe Analytics)

- **Bảng dữ liệu riêng biệt**: `analytics_events` (từ `migrations/0003_analytics.sql`), tách biệt hoàn toàn khỏi bảng `hits` (chỉ dùng cho rate limit).
- **Bảo vệ quyền riêng tư**: **Không** lưu IP gốc, **không** lưu PII/nội dung biểu mẫu, **không** lưu query string/hash, **không** fingerprinting, **không** cookie quảng cáo bên thứ ba.
- **Tôn trọng lựa chọn người dùng**: chỉ gửi sự kiện khi khách chọn **Chấp nhận thống kê ẩn danh** trên thanh thông báo (`.privacy-bar`); tôn trọng tín hiệu `Do-Not-Track (DNT)`. Có thể đổi lại bất kỳ lúc nào qua nút **Tùy chọn thống kê** ở chân trang.
- **Chống nhiễu & lưu trữ**: loại bỏ user-agent bot cơ bản, chặn đường dẫn `/admin` & `/api`, chống gửi trùng (client 3s / server 5s), tự động dọn bản ghi cũ hơn **180 ngày**.
- **Báo cáo trong Admin**: **Tổng quan** (Dashboard 5 hàng với KPI + trend + biểu đồ SVG + nguồn/thiết bị + top trang/dịch vụ + leads/audit) và tab **Thống kê truy cập** (chọn khoảng thời gian, phễu chuyển đổi, tên miền giới thiệu, top CTA/dịch vụ/giải pháp/dự án/bài viết, xuất CSV).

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

- `super_admin`: toàn quyền (Tổng quan, Thống kê, CMS, Media, CRM, xóa leads, quản lý tài khoản, thu hồi session, Audit Logs, sao lưu & khôi phục CMS).
- `admin`: quản lý Tổng quan, Thống kê, CMS, Media, CRM, xóa leads, xem Audit Logs và xuất sao lưu (không quản lý tài khoản/khôi phục).
- `content_manager`: Tổng quan, Thống kê, Trang chủ, Dự án, Giải pháp, Dịch vụ, Bảng giá, Kiến thức, Cài đặt/SEO/Pháp lý và Media.
- `sales`: Tổng quan, Thống kê và CRM khách hàng tiềm năng (xem, lọc, cập nhật trạng thái, ghi chú, xuất CSV).

## Triển khai Cloudflare Workers (`xuanthang.io.vn`)

> Production sử dụng Cloudflare Workers + Workers Static Assets + D1. Không xóa Pages project cũ hoặc đổi domain trước khi Worker mới được kiểm tra thành công.

1. **D1 database**: Worker đã khai báo binding `DB` tới database `xuanthang-hub-db` (ID được cấu hình trong `wrangler.toml`). Đây là database mới, cần khởi tạo schema một lần:
   ```bash
   npx wrangler d1 execute xuanthang-hub-db --remote --file=schema.sql
   ```
   Chỉ chạy lệnh trên với database mới, trống. Không chạy lại trên database đã có dữ liệu.
2. **Secrets (khuyến nghị)**: tạo secret phiên đăng nhập ngẫu nhiên và thêm vào Worker:
   ```bash
   npx wrangler secret put SESSION_SECRET
   ```
   Có thể thêm webhook nếu sử dụng:
   ```bash
   npx wrangler secret put WEBHOOK_URL
   ```
   Không cần cấu hình `ADMIN_HASH`/`ADMIN_SALT` để tạo tài khoản lần đầu; trang `/admin` sẽ hiển thị quy trình thiết lập Super Admin một lần khi bảng `users` chưa có tài khoản.
3. **Build & preview**:
   ```bash
   bun install
   bun run build
   bun run dev:worker
   ```
   Mở URL localhost do Wrangler hiển thị, kiểm tra trang chủ, `/admin`, các route SPA và API.
4. **Cloudflare Workers Builds** (nếu kết nối GitHub):
   - Repository: `Xuanthang86/xuanthang-hub`; Production branch: **main**.
   - Framework preset: **None**; Root directory: repository root.
   - Build command: `bun run build`; Deploy command: `bun run deploy`.
   - Nếu chỉ sử dụng `main`, tắt Preview Builds để không tạo Preview cho nhánh khác.
5. **Deploy thủ công**:
   ```bash
   bun run deploy
   ```
   Sau khi deploy, kiểm tra `https://<worker-subdomain>.workers.dev/`, `/admin`, `/api/auth-status` và gửi thử một biểu mẫu kiểm tra. Sau khi xác nhận hoạt động ổn định mới gắn custom domain `xuanthang.io.vn` vào Worker.
6. **Khởi tạo tài khoản quản trị**: truy cập `/admin`. Khi hệ thống báo chưa thiết lập, tạo tài khoản Super Admin đầu tiên với mật khẩu mạnh (tối thiểu 10 ký tự). Endpoint thiết lập chỉ hoạt động một lần; sau khi tài khoản đầu tiên được tạo, chế độ setup tự khóa.
7. **Rollback**: giữ nguyên Pages project và cấu hình domain cũ cho đến khi Worker mới hoạt động ổn định. Chỉ chuyển domain sau khi hoàn tất kiểm thử; không xóa Pages project trong quá trình chuyển đổi.

## Phân loại chi phí vận hành

- **Chi phí bắt buộc**: Tên miền riêng hàng năm (`xuanthang.io.vn`).
- **Chi phí theo mức sử dụng**: Cloudflare Pages/Functions/D1 có gói miễn phí phù hợp quy mô nhỏ; hạn mức có thể thay đổi và phát sinh phí khi lưu lượng vượt giới hạn.
- **Chi phí tùy chọn**: API AI (Gemini/OpenAI/Claude), Cloudflare R2/ImageKit khi media lớn, dịch vụ email chuyên nghiệp, bảo trì định kỳ.
