import { Router } from "express";

import {
    validate,
} from "../../middlewares/validate.middleware.js";

import {
    vnpayReturnSchema,
} from "./vnpay.validation.js";

import * as paymentController
    from "./payment.controller.js";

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

export default router;