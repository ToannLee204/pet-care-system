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

// Khởi tạo nhóm API lịch làm việc cá nhân
const personalRoutes = Router();

// Khởi tạo nhóm API quản lý phân ca
const adminRoutes = Router();

// Xác thực người dùng trước khi kiểm tra quyền
router.use(authenticate);

// Chuyển đường dẫn cá nhân không tồn tại về middleware 404 chung
function leaveRouter(req, res, next) {
    next("router");
}

// Nhóm API xem lịch làm việc cá nhân của nhân viên
router.use(
    "/me",
    authorize(USER_ROLES.STAFF),
    personalRoutes,
    leaveRouter
);

// Nhóm API quản lý phân ca dành cho Admin
router.use(
    authorize(USER_ROLES.ADMIN),
    adminRoutes
);

// Các API cá nhân sẽ được khai báo bằng personalRoutes

// Các API quản trị sẽ được khai báo bằng adminRoutes

export default router;