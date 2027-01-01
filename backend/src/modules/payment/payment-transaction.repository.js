import { Op } from "sequelize";

import {
    PaymentTransaction,
} from "../../models/index.js";

import {
    PAYMENT_TRANSACTION_STATUSES,
} from "../../constants/payment.constant.js";

import {
    requireBillingTransaction,
} from "../../utils/billing-query.util.js";

// Tạo yêu cầu thanh toán và lưu đúng thời điểm dùng để ký VNPay
export async function createPaymentTransaction(
    {
        invoiceId,
        txnRef,
        amount,
        createdAt,
        expiresAt,
    },
    transaction
) {
    requireBillingTransaction(transaction);

    return PaymentTransaction.create(
        {
            invoiceId,
            txnRef,
            amount,
            createdAt,
            expiresAt,

            status: PAYMENT_TRANSACTION_STATUSES.PENDING,
        },
        {
            transaction,

            validate: true,
        }
    );
}

// Tra cứu yêu cầu thanh toán theo mã do hệ thống tạo
export async function findTransactionByTxnRef(
    txnRef,
    transaction
) {
    return PaymentTransaction.findOne({
        where: {
            txnRef,
        },

        transaction,
    });
}

// Khóa yêu cầu thanh toán thuộc đúng hóa đơn đang xử lý
export async function lockTransactionByTxnRef(
    txnRef,
    invoiceId,
    transaction
) {
    requireBillingTransaction(transaction);

    return PaymentTransaction.findOne({
        where: {
            txnRef,
            invoiceId,
        },

        transaction,

        lock: transaction.LOCK.UPDATE,
    });
}

// Tra cứu giao dịch theo mã giao dịch thực tế của VNPay
export async function findTransactionByTransactionNo(
    transactionNo,
    transaction
) {
    if (
        typeof transactionNo !== "string" ||
        !transactionNo.trim()
    ) {
        return null;
    }

    return PaymentTransaction.findOne({
        where: {
            transactionNo,
        },

        transaction,
    });
}

// Tìm yêu cầu thanh toán đang chờ và chưa hết hạn
export async function lockActivePendingTransaction(
    invoiceId,
    currentTime,
    transaction
) {
    requireBillingTransaction(transaction);

    return PaymentTransaction.findOne({
        where: {
            invoiceId,

            status: PAYMENT_TRANSACTION_STATUSES.PENDING,

            expiresAt: {
                [Op.gt]: currentTime,
            },
        },

        order: [
            ["createdAt", "DESC"],
            ["id", "DESC"],
        ],

        transaction,

        lock: transaction.LOCK.UPDATE,
    });
}

// Lấy lịch sử các lần thử thanh toán của một hóa đơn
export async function findTransactionsByInvoiceId(
    invoiceId,
    {
        limit,
        offset,
        transaction,
    }
) {
    return PaymentTransaction.findAndCountAll({
        where: {
            invoiceId,
        },

        limit,
        offset,

        order: [
            ["createdAt", "DESC"],
            ["id", "DESC"],
        ],

        transaction,
    });
}

// Cập nhật kết quả trên giao dịch đã được Service khóa
export async function updatePaymentTransactionResult(
    paymentTransaction,
    data,
    transaction
) {
    requireBillingTransaction(transaction);

    // Chỉ cho phép thay đổi các thuộc tính kết quả giao dịch
    const allowedFields = [
        "status",
        "transactionNo",
        "bankCode",
        "responseCode",
        "transactionStatus",
        "paidAt",
    ];

    const updateData = {};

    for (const field of allowedFields) {
        if (
            Object.hasOwn(data, field) &&
            data[field] !== undefined
        ) {
            updateData[field] = data[field];
        }
    }

    return paymentTransaction.update(
        updateData,
        {
            transaction,

            validate: true,
        }
    );
}

// Tra cứu các yêu cầu chờ thanh toán đã hết thời gian hiệu lực
export async function findExpiredPendingTransactions(
    currentTime,
    limit = 100
) {
    return PaymentTransaction.findAll({
        attributes: [
            "id",
            "invoiceId",
            "txnRef",
            "expiresAt",
        ],

        where: {
            status: PAYMENT_TRANSACTION_STATUSES.PENDING,

            expiresAt: {
                [Op.lte]: currentTime,
            },
        },

        order: [
            ["expiresAt", "ASC"],
            ["id", "ASC"],
        ],

        limit,
    });
}

// Chỉ đánh dấu hết hạn nếu giao dịch vẫn đang chờ
export async function markPaymentTransactionAsExpired(
    transactionId,
    currentTime,
    transaction
) {
    requireBillingTransaction(transaction);

    const [affectedRows] =
        await PaymentTransaction.update(
            {
                status: PAYMENT_TRANSACTION_STATUSES.EXPIRED,
            },
            {
                where: {
                    id: transactionId,

                    status: PAYMENT_TRANSACTION_STATUSES.PENDING,

                    expiresAt: {
                        [Op.lte]: currentTime,
                    },
                },

                transaction,

                validate: true,
            }
        );

    return affectedRows;
}

// Tìm giao dịch trực tuyến có thể gây xung đột khi thu tiền mặt
export async function lockConflictingPaymentTransaction(
    invoiceId,
    transaction
) {
    requireBillingTransaction(transaction);

    return PaymentTransaction.findOne({
        where: {
            invoiceId,

            status: {
                [Op.in]: [
                    PAYMENT_TRANSACTION_STATUSES.PENDING,
                    PAYMENT_TRANSACTION_STATUSES.SUCCESS,
                    PAYMENT_TRANSACTION_STATUSES.REQUIRES_REVIEW,
                ],
            },
        },

        attributes: [
            "id",
            "invoiceId",
            "txnRef",
            "status",
            "expiresAt",
        ],

        order: [
            ["id", "ASC"],
        ],

        transaction,

        lock: transaction.LOCK.UPDATE,
    });
}

// Khóa các giao dịch có thể ảnh hưởng đến việc tạo yêu cầu VNPay
export async function lockOnlinePaymentCandidates(
    invoiceId,
    transaction
) {
    requireBillingTransaction(transaction);

    return PaymentTransaction.findAll({
        where: {
            invoiceId,

            status: {
                [Op.in]: [
                    PAYMENT_TRANSACTION_STATUSES.PENDING,
                    PAYMENT_TRANSACTION_STATUSES.SUCCESS,
                    PAYMENT_TRANSACTION_STATUSES.REQUIRES_REVIEW,
                ],
            },
        },

        attributes: [
            "id",
            "invoiceId",
            "txnRef",
            "amount",
            "status",
            "createdAt",
            "expiresAt",
        ],

        order: [
            ["id", "ASC"],
        ],

        transaction,

        lock: transaction.LOCK.UPDATE,
    });
}

// Tra cứu giao dịch và khoản thu tương ứng để hiển thị kết quả VNPay
export async function findVnpayReturnTransaction(txnRef) {
    return PaymentTransaction.findOne({
        where: {
            txnRef,
        },

        attributes: [
            "id",
            "invoiceId",
            "txnRef",
            "amount",
            "status",
            "transactionNo",
        ],

        include: [
            {
                association: "invoice",

                attributes: [
                    "id",
                    "totalAmount",
                    "status",
                ],

                required: true,

                include: [
                    {
                        association: "payment",

                        attributes: [
                            "id",
                            "paymentMethod",
                            "amount",
                            "transactionCode",
                        ],

                        required: false,
                    },
                ],
            },
        ],
    });
}