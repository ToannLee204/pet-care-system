// Các phương thức thanh toán được hệ thống sử dụng
export const PAYMENT_METHODS = Object.freeze({
    CASH: "CASH",
    BANK_TRANSFER: "BANK_TRANSFER",
    VNPAY: "VNPAY",
});

// Các phương thức được phép sử dụng cho giao dịch mới
export const ENABLED_PAYMENT_METHODS = Object.freeze([
    PAYMENT_METHODS.CASH,
    PAYMENT_METHODS.VNPAY,
]);

// Trạng thái của từng lần yêu cầu thanh toán trực tuyến
export const PAYMENT_TRANSACTION_STATUSES = Object.freeze({
    PENDING: "PENDING",
    SUCCESS: "SUCCESS",
    FAILED: "FAILED",
    CANCELLED: "CANCELLED",
    EXPIRED: "EXPIRED",
    REQUIRES_REVIEW: "REQUIRES_REVIEW",
});

// Thời gian hiệu lực mặc định của yêu cầu thanh toán
export const PAYMENT_EXPIRATION_MINUTES = 15;