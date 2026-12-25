import { Router } from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/authorize.middleware.js";

import { USER_ROLES } from "../../constants/user.constant.js";

const router = Router();

// Xác thực tài khoản trước khi truy cập module nhân viên
router.use(authenticate);

// Chỉ cho phép Admin thực hiện các chức năng quản lý nhân viên
router.use(authorize(USER_ROLES.ADMIN));

export default router;