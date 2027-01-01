import {
    createHmac,
    randomBytes,
    timingSafeEqual,
} from "node:crypto";

import {
    VNPAY_AMOUNT_MULTIPLIER,
} from "../../constants/vnpay.constant.js";

import {
    PAYMENT_EXPIRATION_MINUTES,
} from "../../constants/payment.constant.js";

import {
    MONEY_AMOUNT_PATTERN,
} from "../../constants/money.constant.js";

// Tạo mã yêu cầu thanh toán duy nhất cho mỗi lần thử VNPay
export function createVnpayTxnRef() {
    return "PAY" +
        randomBytes(16)
            .toString("hex")
            .toUpperCase();
}

// Chuyển thời gian sang định dạng yyyyMMddHHmmss theo GMT+7
export function formatVnpayDate(date) {
    // Kiểm tra đối tượng thời gian đầu vào
    if (
        !(date instanceof Date) ||
        !Number.isFinite(date.getTime())
    ) {
        throw new TypeError(
            "Thời gian VNPay không hợp lệ."
        );
    }

    // Chuyển thời điểm UTC sang giờ Việt Nam
    const local = new Date(
        date.getTime() + 7 * 3600000
    );

    // Loại bỏ các ký tự phân cách ngày và giờ
    return local
        .toISOString()
        .slice(0, 19)
        .replace(/[-T:]/g, "");
}

// Tạo thời điểm bắt đầu và hết hạn của yêu cầu thanh toán
export function createVnpayTimeWindow(
    now = new Date()
) {
    // Sao chép thời gian để không thay đổi dữ liệu đầu vào
    const createdAt = new Date(now.getTime());

    // Đồng bộ độ chính xác thời gian đến giây
    createdAt.setUTCMilliseconds(0);

    // Tính thời điểm hết hạn theo cấu hình thanh toán
    const expiresAt = new Date(
        createdAt.getTime() +
        PAYMENT_EXPIRATION_MINUTES * 60000
    );

    return {
        createdAt,
        expiresAt,

        createDate: formatVnpayDate(createdAt),

        expireDate: formatVnpayDate(expiresAt),
    };
}

// Quy đổi số tiền VNĐ sang định dạng VNPay yêu cầu
export function formatVnpayAmount(amount) {
    // Chỉ nhận số nguyên dương hoặc chuỗi số nguyên dương
    if (
        !["string", "number"].includes(typeof amount) ||
        !MONEY_AMOUNT_PATTERN.test(String(amount)) ||
        Number(amount) <= 0
    ) {
        throw new RangeError(
            "Số tiền VNPay không hợp lệ."
        );
    }

    // Nhân số tiền với hệ số quy đổi của VNPay
    const value = String(
        Number(amount) * VNPAY_AMOUNT_MULTIPLIER
    );

    // Kiểm tra giới hạn độ dài sau khi quy đổi
    if (value.length > 12) {
        throw new RangeError(
            "Số tiền vượt định dạng VNPay."
        );
    }

    return value;
}

// Sắp xếp và mã hóa tham số theo quy tắc ký dữ liệu VNPay
function serializeVnpayParams(params) {
    return Object.keys(params)
        .sort()
        .map((key) => {
            const value = params[key];

            // Chỉ chấp nhận tên tham số VNPay và giá trị chuỗi
            if (
                !/^vnp_[A-Za-z0-9_]+$/.test(key) ||
                typeof value !== "string"
            ) {
                throw new TypeError(
                    "Tham số VNPay không hợp lệ."
                );
            }

            // Mã hóa giá trị và chuyển khoảng trắng thành dấu cộng
            const encodedValue = encodeURIComponent(
                value
            ).replace(/%20/g, "+");

            return `${key}=${encodedValue}`;
        })
        .join("&");
}

// Tạo chữ ký HMAC-SHA512 bằng khóa bí mật của VNPay
function signVnpayData(data, secret) {
    // Kiểm tra khóa bí mật trước khi tạo chữ ký
    if (
        typeof secret !== "string" ||
        !secret.trim()
    ) {
        throw new Error(
            "Thiếu khóa bí mật VNPay."
        );
    }

    return createHmac("sha512", secret)
        .update(data, "utf8")
        .digest();
}

// Tạo chuỗi tham số thanh toán kèm chữ ký VNPay
export function buildVnpaySignedQuery(
    params,
    secret
) {
    // Không cho phép truyền sẵn chữ ký vào dữ liệu cần ký
    if (
        Object.hasOwn(params, "vnp_SecureHash") ||
        Object.hasOwn(params, "vnp_SecureHashType")
    ) {
        throw new Error(
            "Dữ liệu đầu vào đã chứa trường chữ ký."
        );
    }

    // Chuẩn hóa dữ liệu theo thứ tự tham số
    const data = serializeVnpayParams(params);

    if (!data) {
        throw new Error(
            "Thiếu tham số thanh toán VNPay."
        );
    }

    // Tạo chữ ký và chuyển sang chuỗi hexadecimal
    const secureHash = signVnpayData(
        data,
        secret
    ).toString("hex");

    // Sử dụng chính chuỗi đã ký để tạo query thanh toán
    return `${data}&vnp_SecureHash=${secureHash}`;
}

// Xác minh tính toàn vẹn của dữ liệu VNPay trả về
export function verifyVnpaySignature(
    query,
    secret
) {
    // Kiểm tra cấu trúc dữ liệu phản hồi
    if (
        !query ||
        typeof query !== "object" ||
        Array.isArray(query)
    ) {
        return false;
    }

    // Tách chữ ký khỏi dữ liệu dùng để xác minh
    const {
        vnp_SecureHash: hash,
        vnp_SecureHashType: type,
        ...params
    } = query;

    // Chữ ký HMAC-SHA512 phải có 128 ký tự hex
    if (
        typeof hash !== "string" ||
        !/^[0-9a-f]{128}$/i.test(hash)
    ) {
        return false;
    }

    // Chỉ chấp nhận thuật toán chữ ký đang sử dụng
    if (
        type !== undefined &&
        (
            typeof type !== "string" ||
            !/^HMACSHA512$/i.test(type)
        )
    ) {
        return false;
    }

    let data;

    try {
        // Sắp xếp và mã hóa lại dữ liệu phản hồi
        data = serializeVnpayParams(params);
    } catch {
        return false;
    }

    if (!data) {
        return false;
    }

    // Tạo chữ ký dự kiến từ dữ liệu nhận được
    const expectedSignature = signVnpayData(
        data,
        secret
    );

    // Chuyển chữ ký VNPay sang Buffer
    const receivedSignature = Buffer.from(
        hash,
        "hex"
    );

    // So sánh hai chữ ký bằng hàm của Node.js
    return timingSafeEqual(
        expectedSignature,
        receivedSignature
    );
}

// Chuyển thời điểm thanh toán VNPay GMT+7 thành đối tượng Date
export function parseVnpayPayDate(value) {
    // Kiểm tra định dạng yyyyMMddHHmmss
    if (
        typeof value !== "string" ||
        !/^\d{14}$/.test(value)
    ) {
        return null;
    }

    // Chuyển sang chuỗi thời gian ISO có múi giờ Việt Nam
    const isoDate = value.replace(
        /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/,
        "$1-$2-$3T$4:$5:$6+07:00"
    );

    const date = new Date(isoDate);

    // Loại bỏ ngày giờ không hợp lệ
    if (!Number.isFinite(date.getTime())) {
        return null;
    }

    // Ngăn JavaScript tự điều chỉnh ngày không tồn tại
    if (formatVnpayDate(date) !== value) {
        return null;
    }

    return date;
}