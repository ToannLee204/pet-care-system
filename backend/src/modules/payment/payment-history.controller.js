import {
    sendSuccess,
} from "../../utils/api-response.util.js";

import * as historyService
    from "./payment-history.service.js";

// PM06 - Quản trị viên xem danh sách lịch sử thanh toán
export async function getPayments(req, res) {
    // Ngăn lưu bộ nhớ đệm đối với dữ liệu thanh toán
    res.set("Cache-Control", "no-store");

    // Lấy dữ liệu truy vấn đã được chuẩn hóa
    const query = req.validated.query;

    // Truy vấn danh sách khoản thanh toán
    const result = await historyService.getPayments(
        query
    );

    return sendSuccess(res, {
        message: "Lấy danh sách lịch sử thanh toán thành công.",

        data: result.data,

        pagination: result.pagination,
    });
}

// PM07 - Quản trị viên xem chi tiết khoản thanh toán
export async function getPaymentById(req, res) {
    // Ngăn lưu bộ nhớ đệm đối với dữ liệu thanh toán
    res.set("Cache-Control", "no-store");

    // Lấy ID khoản thanh toán đã được kiểm tra
    const { id } = req.validated.params;

    // Truy vấn thông tin chi tiết khoản thanh toán
    const payment = await historyService.getPaymentById(
        id
    );

    return sendSuccess(res, {
        message: "Lấy chi tiết khoản thanh toán thành công.",

        data: payment,
    });
}

