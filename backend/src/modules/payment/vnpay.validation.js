import { z } from "zod";

// Kiểm tra cấu trúc dữ liệu phản hồi từ VNPay
// Giữ nguyên chuỗi dữ liệu để phục vụ xác minh chữ ký
const vnpayCallbackQuerySchema = z
    .object({
        // Mã website được VNPay cấp
        vnp_TmnCode: z
            .string()
            .min(1)
            .max(32),

        // Mã yêu cầu thanh toán do Backend tạo
        vnp_TxnRef: z
            .string()
            .regex(/^[A-Za-z0-9]{1,100}$/),

        // Số tiền theo định dạng của VNPay
        vnp_Amount: z
            .string()
            .regex(/^[0-9]{1,15}$/),

        // Mã phản hồi giao dịch
        vnp_ResponseCode: z
            .string()
            .regex(/^[0-9]{2}$/),

        // Trạng thái giao dịch tại VNPay
        vnp_TransactionStatus: z
            .string()
            .regex(/^[0-9]{2}$/),

        // Mã giao dịch do VNPay cấp
        vnp_TransactionNo: z
            .string()
            .max(100)
            .optional(),

        // Mã ngân hàng thanh toán
        vnp_BankCode: z
            .string()
            .max(30)
            .optional(),

        // Mã giao dịch tại ngân hàng
        vnp_BankTranNo: z
            .string()
            .max(255)
            .optional(),

        // Loại thẻ thanh toán
        vnp_CardType: z
            .string()
            .max(30)
            .optional(),

        // Nội dung thanh toán
        vnp_OrderInfo: z
            .string()
            .max(500)
            .optional(),

        // Thời điểm thanh toán theo định dạng yyyyMMddHHmmss
        vnp_PayDate: z
            .string()
            .regex(/^[0-9]{14}$/)
            .optional(),

        // Chữ ký HMAC-SHA512 biểu diễn dưới dạng hex
        vnp_SecureHash: z
            .string()
            .regex(/^[a-fA-F0-9]{128}$/),
    })

    // Giữ lại tham số bổ sung để không làm mất dữ liệu ký
    // Đồng thời từ chối giá trị dạng mảng hoặc object
    .catchall(
        z.string().max(2048)
    )

    // Chỉ chấp nhận các tham số thuộc nhóm VNPay
    .refine(
        (query) =>
            Object.keys(query).every(
                (key) => /^vnp_[A-Za-z0-9_]+$/.test(key)
            ),
        {
            message: "Tham số phản hồi VNPay không hợp lệ.",
        }
    );

// Kiểm tra query khi khách hàng quay lại website
export const vnpayReturnQuerySchema =
    vnpayCallbackQuerySchema;

// Kiểm tra query khi máy chủ VNPay gửi kết quả thanh toán
export const vnpayIpnQuerySchema =
    vnpayCallbackQuerySchema;

// Kiểm tra yêu cầu VNPay Return theo cấu trúc middleware
export const vnpayReturnSchema = z.object({
    query: vnpayReturnQuerySchema,
});

// Kiểm tra yêu cầu VNPay IPN theo cấu trúc middleware
export const vnpayIpnSchema = z.object({
    query: vnpayIpnQuerySchema,
});