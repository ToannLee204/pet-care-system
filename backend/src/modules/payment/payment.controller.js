import {
    HTTP_STATUS,
} from "../../constants/http-status.constant.js";

import {
    sendSuccess,
} from "../../utils/api-response.util.js";

import * as paymentService from "./payment.service.js";

// PM01 - Xác nhận thanh toán tiền mặt cho hóa đơn
export async function confirmCashPayment(req, res) {
    const result = await paymentService.confirmCashPayment(
        req.user,
        req.validated.params.id,
        req.validated.body ?? {}
    );

    // Không lưu bộ nhớ đệm đối với kết quả thanh toán
    res.set("Cache-Control", "no-store");

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.CREATED,
        message: "Xác nhận thanh toán tiền mặt thành công.",
        data: result,
    });
}