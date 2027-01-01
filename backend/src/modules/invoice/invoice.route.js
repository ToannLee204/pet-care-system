import { Router } from "express";

import {
    USER_ROLES,
} from "../../constants/user.constant.js";

import {
    authenticate,
} from "../../middlewares/auth.middleware.js";

import {
    authorize,
} from "../../middlewares/authorize.middleware.js";

import {
    validate,
} from "../../middlewares/validate.middleware.js";

import {
    getInvoicesSchema,
    getInvoiceByIdSchema,
} from "./invoice.validation.js";

import * as invoiceController from "./invoice.controller.js";

const router = Router();

// Tất cả chức năng hóa đơn đều yêu cầu đăng nhập
router.use(authenticate);

// ============================================================
// HÓA ĐƠN DÀNH CHO ADMIN VÀ STAFF
// ============================================================

// IN01 - Xem danh sách hóa đơn theo phạm vi được phép
router.get(
    "/",
    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.STAFF
    ),
    validate(getInvoicesSchema),
    invoiceController.getInvoices
);

// IN02 - Xem chi tiết hóa đơn theo phạm vi được phép
router.get(
    "/:id",
    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.STAFF
    ),
    validate(getInvoiceByIdSchema),
    invoiceController.getInvoiceById
);

export default router;