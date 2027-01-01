import {
    HTTP_STATUS,
} from "../../constants/http-status.constant.js";

import {
    sendSuccess,
} from "../../utils/api-response.util.js";
import * as vnpayIpnService from "./vnpay-ipn.service.js";

import * as paymentService from "./payment.service.js";
import * as vnpayService from "./vnpay.service.js";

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

// PM02 - Tạo hoặc sử dụng lại yêu cầu thanh toán VNPay
export async function createVnpayPayment(req, res) {
    // Gọi Service tạo đường dẫn thanh toán cho khách hàng
    const result = await vnpayService.createVnpayPayment(
        req.user,
        req.validated.params.id,
        req.ip
    );

    // Không lưu bộ nhớ đệm đối với đường dẫn thanh toán
    res.set("Cache-Control", "no-store");

    // Phân biệt giao dịch mới và giao dịch được sử dụng lại
    return sendSuccess(res, {
        statusCode: result.reused
            ? HTTP_STATUS.OK
            : HTTP_STATUS.CREATED,

        message: result.reused
            ? "Sử dụng lại yêu cầu thanh toán VNPay còn hiệu lực."
            : "Tạo yêu cầu thanh toán VNPay thành công.",

        data: result,
    });
}

// PM03 - Hiển thị kết quả khi khách hàng quay về từ VNPay
export async function handleVnpayReturn(req, res) {
    // Không lưu bộ nhớ đệm đối với thông tin giao dịch
    res.set("Cache-Control", "no-store");

    // Hạn chế gửi địa chỉ chứa tham số thanh toán sang trang khác
    res.set("Referrer-Policy", "no-referrer");

    // Xác minh phản hồi VNPay và lấy kết quả hiển thị
    const result = await vnpayService.handleVnpayReturn(
        req.validated.query
    );

    return sendSuccess(res, {
        message: result.message,

        data: {
            result: result.result,
            paymentConfirmed: result.paymentConfirmed,
        },
    });
}

// PM04 - Tiếp nhận thông báo kết quả thanh toán từ VNPay
export async function handleVnpayIpn(req, res) {
    // Ngăn lưu bộ nhớ đệm và chuyển tiếp thông tin URL
    res.set({
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
    });

    // Chuyển nguyên dữ liệu query cho Service kiểm tra
    // chữ ký và xử lý kết quả thanh toán
    const result = await vnpayIpnService.handleVnpayIpn(
        req.query
    );

    // Trả kết quả theo đúng cấu trúc phản hồi IPN của VNPay
    return res.status(HTTP_STATUS.OK).json(result);
}