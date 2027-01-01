import {
    sendSuccess,
} from "../../utils/api-response.util.js";

import * as reconciliationService
    from "./payment-reconciliation.service.js";

// PM05 - Lấy danh sách giao dịch VNPay cần đối soát
// Chỉ dành cho tài khoản quản trị viên
export async function getVnpayReviewQueue(req, res) {
    const { afterId } = req.validated.query;

    // Không lưu bộ nhớ đệm đối với dữ liệu thanh toán
    res.set("Cache-Control", "no-store");

    // Truy vấn danh sách giao dịch cần kiểm tra
    const result =
        await reconciliationService.getVnpayReviewQueue(
            afterId
        );

    // Trả danh sách giao dịch và thông tin phân trang
    return sendSuccess(res, {
        message: "Lấy danh sách giao dịch cần đối soát thành công.",

        data: {
            checkedAt: result.checkedAt,
            items: result.items,
        },

        pagination: {
            afterId,
            nextId: result.nextId,
            hasMore: result.nextId !== null,
        },
    });
}