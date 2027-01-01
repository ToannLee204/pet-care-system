import sequelize from "../../config/database.js";

import * as reconciliationRepository
    from "./payment-reconciliation.repository.js";

// Kiểm tra lỗi vi phạm ràng buộc UNIQUE của database
function isUniqueConstraintError(error) {
    return (
        error?.name === "SequelizeUniqueConstraintError" &&
        Number(
            error?.original?.errno ??
            error?.parent?.errno
        ) === 1062
    );
}

// Kiểm tra mã giao dịch VNPay có giá trị thực tế
function isValidTransactionNo(transactionNo) {
    return (
        typeof transactionNo === "string" &&
        /^[0-9]{1,100}$/.test(transactionNo) &&
        !/^0+$/.test(transactionNo)
    );
}

// Xử lý xung đột mã giao dịch sau khi transaction
// nhận IPN ban đầu đã rollback hoàn toàn
export async function resolveVnpayTransactionConflict(
    error,
    query
) {
    // Chỉ xử lý lỗi trùng dữ liệu
    if (!isUniqueConstraintError(error)) {
        return false;
    }

    const {
        vnp_TxnRef: txnRef,
        vnp_TransactionNo: transactionNo,
        vnp_Amount: amount,
        vnp_ResponseCode: responseCode,
        vnp_TransactionStatus: transactionStatus,
    } = query;

    // Chỉ đối soát thông báo thanh toán thành công
    if (
        responseCode !== "00" ||
        transactionStatus !== "00"
    ) {
        return false;
    }

    if (!isValidTransactionNo(transactionNo)) {
        return false;
    }

    if (
        typeof txnRef !== "string" ||
        !txnRef ||
        typeof amount !== "string" ||
        !/^[0-9]{1,15}$/.test(amount)
    ) {
        return false;
    }

    // Tạo transaction mới sau khi transaction cũ rollback
    return sequelize.transaction(async (transaction) => {
        const records =
            await reconciliationRepository
                .findTransactionConflictForUpdate(
                    txnRef,
                    transactionNo,
                    transaction
                );

        // Giao dịch đang nhận thông báo IPN
        const currentTransaction = records.find(
            (record) => record.txnRef === txnRef
        );

        if (!currentTransaction) {
            return false;
        }

        // Xác nhận mã giao dịch thực sự thuộc về
        // một bản ghi khác trong database
        const conflictingTransaction = records.find(
            (record) =>
                record.id !== currentTransaction.id &&
                record.transactionNo === transactionNo
        );

        if (!conflictingTransaction) {
            return false;
        }

        // Kiểm tra lại số tiền theo đơn vị của VNPay
        const expectedAmount =
            BigInt(currentTransaction.amount) * 100n;

        if (BigInt(amount) !== expectedAmount) {
            return false;
        }

        // Không ghi đè giao dịch đã được xử lý
        // bởi một request khác
        if (
            currentTransaction.status !== "PENDING" ||
            currentTransaction.transactionNo != null ||
            currentTransaction.paidAt != null
        ) {
            return false;
        }

        // Chuyển giao dịch sang trạng thái cần đối soát
        await reconciliationRepository
            .markTransactionConflictForReview(
                currentTransaction,
                {
                    responseCode,
                    transactionStatus,
                },
                transaction
            );

        return true;
    });
}

// Lấy danh sách giao dịch cần đối soát
// tại cùng một thời điểm kiểm tra
export async function getVnpayReviewQueue(afterId = 0) {
    const checkedAt = new Date();

    // Truy vấn các giao dịch quá hạn chưa có kết quả
    // và các giao dịch đã được đánh dấu cần đối soát
    const { items, nextId } =
        await reconciliationRepository.listVnpayReviewCandidates(
            afterId,
            checkedAt
        );

    return {
        checkedAt,
        nextId,

        items: items.map((item) => {
            const expiresAt = item.expiresAt.getTime();

            // Tính khoảng thời gian kể từ khi hết hạn
            const elapsed = checkedAt.getTime() - expiresAt;

            // Phân loại lý do cần đối soát để hiển thị
            // mà không thay đổi trạng thái trong database
            return {
                ...item,

                reviewReason: item.status === "PENDING"
                    ? "OVERDUE_PENDING"
                    : "REQUIRES_REVIEW",

                // Số giây đã quá hạn, tối thiểu bằng 0
                overdueSeconds: Math.max(
                    0,
                    Math.floor(elapsed / 1000)
                ),
            };
        }),
    };
}