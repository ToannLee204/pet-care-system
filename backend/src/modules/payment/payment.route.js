import { Router } from "express";

import {
    validate,
} from "../../middlewares/validate.middleware.js";

import {
    vnpayReturnSchema,
} from "./vnpay.validation.js";

import * as paymentController
    from "./payment.controller.js";

import {
    authenticate,
} from "../../middlewares/auth.middleware.js";

import {
    authorize,
} from "../../middlewares/authorize.middleware.js";

import {
    USER_ROLES,
} from "../../constants/user.constant.js";

import {
    getVnpayReviewQueueSchema,
} from "./payment-reconciliation.validation.js";

import * as reconciliationController
    from "./payment-reconciliation.controller.js";

const router = Router();

// ============================================================
// TIẾP NHẬN KẾT QUẢ THANH TOÁN TỪ VNPAY
// ============================================================

// PM03 - Nhận kết quả khi trình duyệt quay về từ VNPay
router.get(
    "/vnpay/return",

    validate(vnpayReturnSchema),

    paymentController.handleVnpayReturn
);

// PM04 - Nhận thông báo kết quả thanh toán từ VNPay
// Chỉ cho phép GET thực hiện nghiệp vụ IPN
router.head("/vnpay/ipn", (req, res) => {
    return res.set("Allow", "GET").sendStatus(405);
});

router.get(
    "/vnpay/ipn",
    paymentController.handleVnpayIpn
);

// PM05 - Quản trị viên xem danh sách giao dịch
// VNPay quá hạn hoặc cần đối soát
router.get(
    "/vnpay/reconciliation",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(getVnpayReviewQueueSchema),
    reconciliationController.getVnpayReviewQueue
);



export default router;