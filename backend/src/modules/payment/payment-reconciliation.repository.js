import { Op } from "sequelize";
import { PaymentTransaction } from "../../models/index.js";

// Tìm giao dịch quá hạn chưa rõ kết quả
// hoặc đã được đánh dấu cần đối soát
export async function listVnpayReviewCandidates(
    afterId = 0,
    checkedAt = new Date()
) {
    if (
        !Number.isInteger(afterId) ||
        afterId < 0 ||
        afterId > 4294967295
    ) {
        throw new RangeError("ID bắt đầu không hợp lệ.");
    }

    const limit = 50;

    const rows = await PaymentTransaction.findAll({
        attributes: [
            "id",
            "invoiceId",
            "txnRef",
            "amount",
            "status",
            "expiresAt",
        ],

        where: {
            id: {
                [Op.gt]: afterId,
            },

            [Op.or]: [
                // Giao dịch đã được đánh dấu cần kiểm tra
                {
                    status: "REQUIRES_REVIEW",
                },

                // Giao dịch đã hết thời gian thanh toán
                // nhưng chưa nhận được kết quả cuối cùng
                {
                    status: "PENDING",

                    expiresAt: {
                        [Op.lte]: checkedAt,
                    },
                },
            ],
        },

        order: [
            ["id", "ASC"],
        ],

        limit: limit + 1,

        raw: true,
    });

    // Đọc dư một dòng để xác định còn trang tiếp theo
    const items = rows.slice(0, limit);

    const nextId = rows.length > limit
        ? items.at(-1).id
        : null;

    return {
        items,
        nextId,
    };
}

// Tìm và khóa các giao dịch liên quan khi phát hiện
// xung đột mã giao dịch do VNPay trả về
export async function findTransactionConflictForUpdate(
    txnRef,
    transactionNo,
    transaction
) {
    return PaymentTransaction.findAll({
        where: {
            [Op.or]: [
                {
                    txnRef,
                },
                {
                    transactionNo,
                },
            ],
        },

        order: [
            ["id", "ASC"],
        ],

        transaction,

        lock: transaction.LOCK.UPDATE,
    });
}

// Đánh dấu giao dịch đang chờ cần được đối soát
// khi mã giao dịch đã thuộc về một giao dịch khác
export async function markTransactionConflictForReview(
    paymentTransaction,
    {
        responseCode,
        transactionStatus,
    },
    transaction
) {
    return paymentTransaction.update(
        {
            status: "REQUIRES_REVIEW",
            responseCode,
            transactionStatus,
        },
        {
            transaction,

            fields: [
                "status",
                "responseCode",
                "transactionStatus",
            ],
        }
    );
}