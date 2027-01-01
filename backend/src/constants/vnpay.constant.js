// Cấu hình giao thức thanh toán VNPay Sandbox
export const VNPAY_SANDBOX = Object.freeze({
    version: "2.1.0",
    command: "pay",
    currency: "VND",
    locale: "vn",
    payUrl: "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
});

// Mã phản hồi thanh toán thường gặp từ VNPay
export const VNPAY_RESPONSE_CODES = Object.freeze({
    SUCCESS: "00",
    TRANSACTION_EXPIRED: "11",
    CUSTOMER_CANCELLED: "24",
    INSUFFICIENT_BALANCE: "51",
});

// Trạng thái giao dịch do VNPay trả về
export const VNPAY_TRANSACTION_STATUSES = Object.freeze({
    SUCCESS: "00",
    INCOMPLETE: "01",
    FAILED: "02",
    REVERSED: "04",
    PROCESSING_REFUND: "05",
    REFUND_SENT: "06",
    SUSPECTED_FRAUD: "07",
    REFUND_REJECTED: "09",
});

// Mã phản hồi của hệ thống khi tiếp nhận IPN từ VNPay
export const VNPAY_IPN_RESPONSE_CODES = Object.freeze({
    SUCCESS: "00",
    ORDER_NOT_FOUND: "01",
    ORDER_ALREADY_CONFIRMED: "02",
    INVALID_AMOUNT: "04",
    INVALID_SIGNATURE: "97",
    UNKNOWN_ERROR: "99",
});

// Hệ số quy đổi số tiền theo giao thức VNPay
export const VNPAY_AMOUNT_MULTIPLIER = 100;

// Kết quả thanh toán hiển thị cho khách hàng
export const VNPAY_RETURN_RESULTS = Object.freeze({
    SUCCESS: "SUCCESS",
    PROCESSING: "PROCESSING",
    FAILED: "FAILED",
    CANCELLED: "CANCELLED",
    EXPIRED: "EXPIRED",
    REQUIRES_REVIEW: "REQUIRES_REVIEW",
});

// Thông báo tương ứng với kết quả thanh toán VNPay
export const VNPAY_RETURN_MESSAGES = Object.freeze({
    SUCCESS: "Thanh toán thành công.",

    PROCESSING:
        "Giao dịch đang được xác nhận. Vui lòng kiểm tra lại hóa đơn sau.",

    FAILED:
        "Thanh toán không thành công.",

    CANCELLED:
        "Bạn đã hủy giao dịch thanh toán.",

    EXPIRED:
        "Giao dịch đã hết thời gian thanh toán.",

    REQUIRES_REVIEW:
        "Giao dịch cần được đối soát. Vui lòng liên hệ cửa hàng trước khi thanh toán lại.",
});

// Nội dung phản hồi kết quả tiếp nhận IPN cho VNPay
export const VNPAY_IPN_MESSAGES = Object.freeze({
    SUCCESS: "Confirm Success",

    ORDER_NOT_FOUND: "Order not found",

    ORDER_ALREADY_CONFIRMED: "Order already confirmed",

    INVALID_AMOUNT: "Invalid amount",

    INVALID_SIGNATURE: "Invalid checksum",

    UNKNOWN_ERROR: "Unknown error",
});