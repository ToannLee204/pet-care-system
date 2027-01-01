import {
    Op,
    fn,
    col,
    where,
} from "sequelize";

import {
    Payment,
} from "../../models/index.js";

// Danh sách thuộc tính hiển thị trong lịch sử thanh toán
const historyFields = [
    "id",
    "invoiceId",
    "paymentMethod",
    "amount",
    "transactionCode",
    "confirmedBy",
    "paidAt",
];

// Lấy thông tin hóa đơn và tài khoản xác nhận khoản thu
function getHistoryIncludes() {
    return [
        {
            association: "invoice",

            attributes: [
                "id",
                "invoiceCode",
                "appointmentId",
                "status",
            ],

            required: true,
        },

        {
            association: "confirmedByUser",

            attributes: [
                "id",
                "displayName",
            ],

            // Thanh toán VNPay không có người xác nhận
            // thủ công nên cần sử dụng LEFT JOIN
            required: false,
        },
    ];
}

// PM06 - Truy vấn danh sách khoản thanh toán
// theo bộ lọc và phân trang
export function findPaymentHistory({
    limit,
    offset,
    paymentMethod,
    keyword,
    paidFrom,
    paidBefore,
}) {
    const filters = {};

    // Lọc theo phương thức thanh toán
    if (paymentMethod) {
        filters.paymentMethod = paymentMethod;
    }

    // Lọc theo khoảng thời gian thực tế nhận tiền
    if (paidFrom || paidBefore) {
        filters.paidAt = {};

        // Bao gồm thời điểm bắt đầu
        if (paidFrom) {
            filters.paidAt[Op.gte] = paidFrom;
        }

        // Không bao gồm thời điểm kết thúc
        if (paidBefore) {
            filters.paidAt[Op.lt] = paidBefore;
        }
    }

    // Tìm kiếm theo mã hóa đơn hoặc mã giao dịch
    // LOCATE tìm chuỗi nguyên văn, kể cả ký tự % và _
    if (keyword) {
        filters[Op.or] = [
            "invoice.invoice_code",
            "Payment.transaction_code",
        ].map((field) =>
            where(
                fn(
                    "LOCATE",
                    keyword,
                    col(field)
                ),
                {
                    [Op.gt]: 0,
                }
            )
        );
    }

    return Payment.findAndCountAll({
        attributes: [...historyFields],

        include: getHistoryIncludes(),

        where: filters,

        // Ưu tiên khoản thanh toán mới nhất
        // Nếu cùng thời điểm thì ưu tiên ID lớn hơn
        order: [
            ["paidAt", "DESC"],
            ["id", "DESC"],
        ],

        limit,
        offset,
    });
}

// PM07 - Truy vấn chi tiết một khoản thanh toán
// theo ID khoản thu
export function findPaymentHistoryById(id) {
    return Payment.findByPk(id, {
        attributes: [
            ...historyFields,
            "note",
            "createdAt",
        ],

        include: getHistoryIncludes(),
    });
}

