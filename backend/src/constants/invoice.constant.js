// Trạng thái hóa đơn.
export const INVOICE_STATUSES = Object.freeze({
    UNPAID: "UNPAID",
    PAID: "PAID",
});

// Giới hạn lưu trữ hóa đơn.
export const INVOICE_LIMITS = Object.freeze({
    MAX_TOTAL_AMOUNT: 999999999999,
});