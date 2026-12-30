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

import {
    validate
} from "../../middlewares/validate.middleware.js";

import {
    createEmployeeScheduleSchema,
    getEmployeeSchedulesSchema,
    getMySchedulesSchema
} from "./employee-schedule.validation.js";

import * as scheduleController
    from "./employee-schedule.controller.js";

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
// Xem lịch làm việc cá nhân của nhân viên
personalRoutes.get(
    "/",
    validate(getMySchedulesSchema),
    scheduleController.getMySchedules
);

// Các API quản trị sẽ được khai báo bằng adminRoutes
// Phân ca làm việc cho nhân viên
adminRoutes.post(
    "/",
    validate(createEmployeeScheduleSchema),
    scheduleController.createEmployeeSchedule
);

// Xem danh sách lịch phân ca dành cho quản trị viên
adminRoutes.get(
    "/",
    validate(getEmployeeSchedulesSchema),
    scheduleController.getEmployeeSchedules
);

export default router;