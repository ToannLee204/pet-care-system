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
    getMyInvoicesSchema,
    getMyInvoiceByIdSchema,
} from "./invoice.validation.js";

import {
    confirmCashPaymentSchema,
    createVnpayPaymentSchema,
} from "../payment/payment.validation.js";

import * as paymentController
    from "../payment/payment.controller.js";

import * as invoiceController from "./invoice.controller.js";

const router = Router();

// Tất cả chức năng hóa đơn đều yêu cầu đăng nhập
router.use(authenticate);

// ============================================================
// HÓA ĐƠN CÁ NHÂN DÀNH CHO KHÁCH HÀNG
// ============================================================

// IN03 - Xem danh sách hóa đơn cá nhân
router.get(
    "/my",
    authorize(USER_ROLES.CUSTOMER),
    validate(getMyInvoicesSchema),
    invoiceController.getMyInvoices
);

// IN04 - Xem chi tiết hóa đơn cá nhân
router.get(
    "/my/:id",
    authorize(USER_ROLES.CUSTOMER),
    validate(getMyInvoiceByIdSchema),
    invoiceController.getMyInvoiceById
);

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

// ============================================================
// THANH TOÁN HÓA ĐƠN
// ============================================================

// PM01 - Xác nhận đã thu đủ tiền mặt cho hóa đơn
router.post(
    "/:id/payments/cash",

    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.STAFF
    ),

    validate(confirmCashPaymentSchema),

    paymentController.confirmCashPayment
);

// PM02 - Khách hàng tạo yêu cầu thanh toán trực tuyến qua VNPay
router.post(
    "/:id/payments/vnpay",

    authorize(USER_ROLES.CUSTOMER),

    validate(createVnpayPaymentSchema),

    paymentController.createVnpayPayment
);

export default router;