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

// Trạng thái giao dịch thành công từ VNPay
export const VNPAY_TRANSACTION_STATUSES = Object.freeze({
    SUCCESS: "00",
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