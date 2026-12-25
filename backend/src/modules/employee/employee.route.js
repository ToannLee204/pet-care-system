import { Router } from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/authorize.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";

import { USER_ROLES } from "../../constants/user.constant.js";

import {
    createEmployeeSchema,
} from "./employee.validation.js";

import {
    createEmployee,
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

export default router;