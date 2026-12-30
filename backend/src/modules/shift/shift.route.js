import { Router } from "express";

import {
    authenticate
} from "../../middlewares/auth.middleware.js";

import {
    authorize
} from "../../middlewares/authorize.middleware.js";

import {
    validate
} from "../../middlewares/validate.middleware.js";

import {
    USER_ROLES
} from "../../constants/user.constant.js";

import {
    createShiftSchema,
    getShiftsSchema,
    getShiftByIdSchema,
    updateShiftSchema,
    changeShiftStatusSchema
} from "./shift.validation.js";

import * as shiftController from "./shift.controller.js";

const router = Router();

// Xác thực tài khoản và kiểm tra quyền quản trị viên
router.use(
    authenticate,
    authorize(USER_ROLES.ADMIN)
);

// Không lưu phản hồi quản trị vào bộ nhớ đệm
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");

    next();
});

// Tạo mới ca làm việc
router.post(
    "/",
    validate(createShiftSchema),
    shiftController.createShift
);

// Lấy danh sách, tìm kiếm và phân trang ca làm việc
router.get(
    "/",
    validate(getShiftsSchema),
    shiftController.getShifts
);

// Lấy thông tin chi tiết ca làm việc
router.get(
    "/:id",
    validate(getShiftByIdSchema),
    shiftController.getShiftById
);

// Cập nhật thông tin ca làm việc
router.patch(
    "/:id",
    validate(updateShiftSchema),
    shiftController.updateShift
);

// Thay đổi trạng thái hoạt động của ca làm việc
router.patch(
    "/:id/status",
    validate(changeShiftStatusSchema),
    shiftController.changeShiftStatus
);

export default router;