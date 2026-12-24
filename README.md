# Hub xuanthang.io.vn (Cloudflare Pages + Functions + D1)
1. `npx wrangler d1 create xuanthang`, dán ID vào wrangler.toml
2. `npx wrangler d1 execute xuanthang --remote --file=schema.sql`
3. `npx wrangler pages project create xuanthang-hub`
4. `node hash.mjs 'mat-khau-dai'`, rồi `npx wrangler pages secret put TEN --project-name xuanthang-hub` cho từng biến
5. `npx wrangler pages deploy`, sau đó gắn tên miền trong Custom domains
Chạy thử: chép kết quả hash vào .dev.vars, chạy lệnh ở bước 2 với `--local`, rồi `npx wrangler pages dev`. Quản trị tại /admin.
