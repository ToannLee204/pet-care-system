import { Router } from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/authorize.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";

import { USER_ROLES } from "../../constants/user.constant.js";

import {
    createEmployeeSchema,
    getEmployeesSchema,
    getEmployeeByIdSchema,
    updateEmployeeSchema,
    changeEmployeeStatusSchema,
} from "./employee.validation.js";

import {
    createEmployee,
    getEmployees,
    getEmployeeById,
    updateEmployee,
    changeEmployeeStatus,
} from "./employee.controller.js";

const router = Router();

// Xác thực tài khoản trước khi truy cập module nhân viên
router.use(authenticate);

// Chỉ cho phép Admin quản lý nhân viên
router.use(authorize(USER_ROLES.ADMIN));

// Tạo tài khoản và hồ sơ nhân viên mới
router.post(
    "/",
    validate(createEmployeeSchema),
    createEmployee
);

// Lấy danh sách, tìm kiếm, lọc và phân trang nhân viên
router.get(
    "/",
    validate(getEmployeesSchema),
    getEmployees
);

// Xem thông tin chi tiết nhân viên theo ID
router.get(
    "/:id",
    validate(getEmployeeByIdSchema),
    getEmployeeById
);

// Cập nhật thông tin hồ sơ nhân viên
router.patch(
    "/:id",
    validate(updateEmployeeSchema),
    updateEmployee
);

// Thay đổi trạng thái làm việc của nhân viên
router.patch(
    "/:id/status",
    validate(changeEmployeeStatusSchema),
    changeEmployeeStatus
);

export default router;