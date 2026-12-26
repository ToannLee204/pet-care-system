import { Router } from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";

// Khởi tạo router quản lý hồ sơ thú cưng
const router = Router();

// Yêu cầu xác thực đối với toàn bộ API quản lý hồ sơ thú cưng
router.use(authenticate);

export default router;