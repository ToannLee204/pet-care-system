import {
    VNPAY_SANDBOX,
} from "../constants/vnpay.constant.js";

// Lấy và kiểm tra cấu hình kết nối VNPay Sandbox
export function getVnpayConfig(env = process.env) {
    const tmnCode = env.VNPAY_TMN_CODE?.trim();
    const hashSecret = env.VNPAY_HASH_SECRET?.trim();

    const payUrl =
        env.VNPAY_PAY_URL?.trim() ||
        VNPAY_SANDBOX.payUrl;

    const returnUrl = env.VNPAY_RETURN_URL?.trim();

    // Kiểm tra thông tin kết nối bắt buộc
    if (!tmnCode || !hashSecret || !returnUrl) {
        throw new Error(
            "Thiếu cấu hình VNPay Sandbox."
        );
    }

    // Kiểm tra địa chỉ cổng thanh toán
    if (
        !URL.canParse(payUrl) ||
        new URL(payUrl).protocol !== "https:"
    ) {
        throw new Error(
            "VNPAY_PAY_URL không hợp lệ."
        );
    }

    // Kiểm tra địa chỉ nhận kết quả thanh toán
    if (
        !URL.canParse(returnUrl) ||
        !["http:", "https:"].includes(
            new URL(returnUrl).protocol
        )
    ) {
        throw new Error(
            "VNPAY_RETURN_URL không hợp lệ."
        );
    }

    // Trả về cấu hình phục vụ các nghiệp vụ VNPay
    return Object.freeze({
        ...VNPAY_SANDBOX,
        tmnCode,
        hashSecret,
        payUrl,
        returnUrl,
    });
}