import { Router } from "express";

import {
    authenticate
} from "../../middlewares/auth.middleware.js";

import {
    authorize
} from "../../middlewares/authorize.middleware.js";

import {
    USER_ROLES
} from "../../constants/user.constant.js";

const router = Router();

// Xác thực tài khoản và kiểm tra quyền quản trị viên
router.use(
    authenticate,
    authorize(USER_ROLES.ADMIN)
);

// Các API quản lý ca làm việc sẽ được bổ sung từ bước 13.3

export default router;