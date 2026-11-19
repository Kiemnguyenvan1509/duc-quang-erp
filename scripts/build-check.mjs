// Chạy `next build` vào thư mục riêng (.next-build) để kiểm tra bản production
// mà không phá dev server đang chạy (dev dùng .next). Chạy: npm run build:check
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";

const dir = ".next-build";
const res = spawnSync("npx", ["next", "build"], { stdio: "inherit", shell: true, env: { ...process.env, NEXT_DIST_DIR: dir } });
rmSync(dir, { recursive: true, force: true });
process.exit(res.status ?? 1);
