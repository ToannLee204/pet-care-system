import {
    sequelize,
} from "../../models/index.js";

import {
    APPOINTMENT_STATUSES,
} from "../../constants/appointment.constant.js";

import {
    INVOICE_STATUSES,
} from "../../constants/invoice.constant.js";

import {
    PAYMENT_METHODS,
    PAYMENT_TRANSACTION_STATUSES,
} from "../../constants/payment.constant.js";

import {
    VNPAY_RESPONSE_CODES,
    VNPAY_TRANSACTION_STATUSES,
    VNPAY_IPN_RESPONSE_CODES,
    VNPAY_IPN_MESSAGES,
} from "../../constants/vnpay.constant.js";

import {
    getVnpayConfig,
} from "../../config/vnpay.js";

import {
    verifyVnpaySignature,
    formatVnpayAmount,
    parseVnpayPayDate,
} from "./vnpay.util.js";

import {
    vnpayIpnQuerySchema,
} from "./vnpay.validation.js";

import {
    setTimeout as delay,
} from "node:timers/promises";

import * as invoiceQueryRepository
    from "../invoice/invoice-query.repository.js";

import * as paymentRepository
    from "./payment.repository.js";

import * as paymentTransactionRepository
    from "./payment-transaction.repository.js";

import * as reconciliationService
    from "./payment-reconciliation.service.js";

// Tạo phản hồi đúng định dạng giao thức IPN của VNPay
function buildIpnResponse(key) {
    return {
        RspCode: VNPAY_IPN_RESPONSE_CODES[key],
        Message: VNPAY_IPN_MESSAGES[key],
    };
}

// Chuẩn hóa mã giao dịch thực tế do VNPay cung cấp
function normalizeVnpayTransactionNo(value) {
    // Một số giao dịch không thành công chưa có mã thực tế
    if (
        typeof value !== "string" ||
        !/^[0-9]{1,100}$/.test(value) ||
        /^0+$/.test(value)
    ) {
        return null;
    }

    return value;
}

// Xác định trạng thái nghiệp vụ từ phản hồi VNPay
function classifyVnpayIpn(query) {
    const responseCode = query.vnp_ResponseCode;

    const transactionStatus =
        query.vnp_TransactionStatus;

    // Chỉ xác nhận thành công khi cả hai mã đều thành công
    if (
        responseCode === VNPAY_RESPONSE_CODES.SUCCESS &&
        transactionStatus ===
            VNPAY_TRANSACTION_STATUSES.SUCCESS
    ) {
        return PAYMENT_TRANSACTION_STATUSES.SUCCESS;
    }

    // Các trạng thái mâu thuẫn hoặc có dấu hiệu bất thường
    if (
        responseCode === VNPAY_RESPONSE_CODES.SUCCESS ||
        responseCode === "07" ||
        ![
            VNPAY_TRANSACTION_STATUSES.INCOMPLETE,
            VNPAY_TRANSACTION_STATUSES.FAILED,
        ].includes(transactionStatus)
    ) {
        return PAYMENT_TRANSACTION_STATUSES.REQUIRES_REVIEW;
    }

    // Khách hàng chủ động hủy thanh toán
    if (
        responseCode ===
        VNPAY_RESPONSE_CODES.CUSTOMER_CANCELLED
    ) {
        return PAYMENT_TRANSACTION_STATUSES.CANCELLED;
    }

    // Giao dịch hết thời gian hiệu lực
    if (
        responseCode ===
        VNPAY_RESPONSE_CODES.TRANSACTION_EXPIRED
    ) {
        return PAYMENT_TRANSACTION_STATUSES.EXPIRED;
    }

    // VNPay chưa hoàn tất giao dịch
    if (
        transactionStatus ===
        VNPAY_TRANSACTION_STATUSES.INCOMPLETE
    ) {
        return PAYMENT_TRANSACTION_STATUSES.PENDING;
    }

    // Các trường hợp giao dịch thất bại còn lại
    return PAYMENT_TRANSACTION_STATUSES.FAILED;
}

// Khóa dữ liệu theo đúng thứ tự chung của nghiệp vụ thanh toán
async function lockVnpayIpnContext(
    txnRef,
    transaction
) {
    // Tra cứu ban đầu để xác định hóa đơn liên quan
    const transactionReference =
        await paymentTransactionRepository
            .findTransactionByTxnRef(
                txnRef,
                transaction
            );

    // Kiểm tra chính xác mã tham chiếu
    if (
        !transactionReference ||
        transactionReference.txnRef !== txnRef
    ) {
        return null;
    }

    // Tìm lịch hẹn của hóa đơn
    const invoiceReference =
        await invoiceQueryRepository
            .findInvoiceReferenceById(
                transactionReference.invoiceId,
                transaction
            );

    if (!invoiceReference) {
        return null;
    }

    // Khóa lịch hẹn trước
    const appointment =
        await invoiceQueryRepository
            .lockBillingAppointmentById(
                invoiceReference.appointmentId,
                transaction
            );

    if (!appointment) {
        return null;
    }

    // Khóa hóa đơn thuộc lịch hẹn
    const invoice =
        await invoiceQueryRepository
            .lockInvoiceById(
                invoiceReference.id,
                appointment.id,
                transaction
            );

    if (!invoice) {
        return null;
    }

    // Khóa và đọc lại giao dịch VNPay
    const paymentTransaction =
        await paymentTransactionRepository
            .lockTransactionByTxnRef(
                txnRef,
                invoice.id,
                transaction
            );

    if (
        !paymentTransaction ||
        paymentTransaction.txnRef !== txnRef ||
        paymentTransaction.id !== transactionReference.id
    ) {
        return null;
    }

    // Khóa khoản thanh toán đã có nếu tồn tại
    const payment =
        await paymentRepository.lockPaymentByInvoiceId(
            invoice.id,
            transaction
        );

    return {
        appointment,
        invoice,
        paymentTransaction,
        payment,
    };
}

// Đối chiếu số tiền VNPay với giao dịch đã tạo
function isValidVnpayIpnAmount(
    query,
    paymentTransaction
) {
    try {
        const expectedAmount = formatVnpayAmount(
            paymentTransaction.amount
        );

        return (
            BigInt(query.vnp_Amount) ===
            BigInt(expectedAmount)
        );
    } catch (error) {
        if (error instanceof RangeError) {
            return false;
        }

        throw error;
    }
}

// Kiểm tra IPN thành công đã được ghi nhận đầy đủ trước đó
function isRecordedVnpayPayment(
    context,
    transactionNo
) {
    const {
        invoice,
        paymentTransaction,
        payment,
    } = context;

    return (
        transactionNo !== null &&

        paymentTransaction.status ===
            PAYMENT_TRANSACTION_STATUSES.SUCCESS &&

        paymentTransaction.transactionNo ===
            transactionNo &&

        invoice.status === INVOICE_STATUSES.PAID &&

        payment != null &&

        payment.paymentMethod === PAYMENT_METHODS.VNPAY &&

        payment.transactionCode === transactionNo &&

        Number(payment.amount) ===
            Number(paymentTransaction.amount) &&

        Number(invoice.totalAmount) ===
            Number(paymentTransaction.amount)
    );
}

// Đánh dấu giao dịch bất thường để quản trị viên đối soát
async function markVnpayRequiresReview(
    paymentTransaction,
    query,
    transaction
) {
    // Không tự hạ trạng thái giao dịch đã ghi nhận thành công
    if (
        paymentTransaction.status ===
        PAYMENT_TRANSACTION_STATUSES.SUCCESS
    ) {
        return buildIpnResponse("UNKNOWN_ERROR");
    }

    // Không thay đổi lại giao dịch đã chờ đối soát
    if (
        paymentTransaction.status ===
        PAYMENT_TRANSACTION_STATUSES.REQUIRES_REVIEW
    ) {
        return buildIpnResponse(
            "ORDER_ALREADY_CONFIRMED"
        );
    }

    const transactionNo = normalizeVnpayTransactionNo(
        query.vnp_TransactionNo
    );

    const updateData = {
        status: PAYMENT_TRANSACTION_STATUSES.REQUIRES_REVIEW,

        responseCode: query.vnp_ResponseCode,

        transactionStatus: query.vnp_TransactionStatus,

        bankCode: query.vnp_BankCode || null,
    };

    // Không ghi đè mã giao dịch cũ đã được lưu
    if (
        transactionNo &&
        !paymentTransaction.transactionNo
    ) {
        updateData.transactionNo = transactionNo;
    }

    // Lưu thời điểm VNPay báo đã thanh toán nếu hợp lệ
    if (
        query.vnp_ResponseCode === "00" &&
        query.vnp_TransactionStatus === "00"
    ) {
        const paidAt = parseVnpayPayDate(
            query.vnp_PayDate
        );

        if (paidAt) {
            updateData.paidAt = paidAt;
        }
    }

    await paymentTransactionRepository
        .updatePaymentTransactionResult(
            paymentTransaction,
            updateData,
            transaction
        );

    return buildIpnResponse("SUCCESS");
}

// Ghi nhận kết quả giao dịch VNPay không thành công
async function handleUnsuccessfulVnpayIpn(
    context,
    query,
    resultStatus,
    transaction
) {
    const {
        paymentTransaction,
    } = context;

    // Không ghi đè giao dịch thành công
    if (
        paymentTransaction.status ===
        PAYMENT_TRANSACTION_STATUSES.SUCCESS
    ) {
        return buildIpnResponse("UNKNOWN_ERROR");
    }

    // Không tự động xử lý lại giao dịch đang chờ đối soát
    if (
        paymentTransaction.status ===
        PAYMENT_TRANSACTION_STATUSES.REQUIRES_REVIEW
    ) {
        return buildIpnResponse(
            "ORDER_ALREADY_CONFIRMED"
        );
    }

    // Giao dịch chưa có kết quả cuối cùng
    if (
        resultStatus ===
        PAYMENT_TRANSACTION_STATUSES.PENDING
    ) {
        return buildIpnResponse("UNKNOWN_ERROR");
    }

    // Giữ nguyên kết quả cuối cùng đã được xử lý
    if (
        paymentTransaction.status !==
        PAYMENT_TRANSACTION_STATUSES.PENDING
    ) {
        return buildIpnResponse(
            "ORDER_ALREADY_CONFIRMED"
        );
    }

    // Cập nhật kết quả thất bại, hủy hoặc hết hạn
    await paymentTransactionRepository
        .updatePaymentTransactionResult(
            paymentTransaction,
            {
                status: resultStatus,

                responseCode: query.vnp_ResponseCode,

                transactionStatus:
                    query.vnp_TransactionStatus,

                transactionNo:
                    normalizeVnpayTransactionNo(
                        query.vnp_TransactionNo
                    ),

                bankCode: query.vnp_BankCode || null,

                paidAt: null,
            },
            transaction
        );

    return buildIpnResponse("SUCCESS");
}

// Ghi nhận khoản thu VNPay sau khi xác minh giao dịch thành công
async function handleSuccessfulVnpayIpn(
    context,
    query,
    transaction
) {
    const {
        appointment,
        invoice,
        paymentTransaction,
        payment,
    } = context;

    // Lấy mã giao dịch thực tế của VNPay
    const transactionNo = normalizeVnpayTransactionNo(
        query.vnp_TransactionNo
    );

    // Kiểm tra giao dịch thành công đã được ghi nhận trước đó
    if (
        isRecordedVnpayPayment(
            context,
            transactionNo
        )
    ) {
        return buildIpnResponse(
            "ORDER_ALREADY_CONFIRMED"
        );
    }

    // Chuyển thời điểm thanh toán sang Date
    const paidAt = parseVnpayPayDate(
        query.vnp_PayDate
    );

    // Kiểm tra các trường hợp cần đối soát
    const requiresReview =
        !transactionNo ||

        !paidAt ||

        paymentTransaction.status !==
            PAYMENT_TRANSACTION_STATUSES.PENDING ||

        invoice.status !== INVOICE_STATUSES.UNPAID ||

        payment !== null ||

        appointment.status !==
            APPOINTMENT_STATUSES.READY_FOR_PICKUP ||

        !appointment.readyAt ||

        appointment.completedAt !== null ||

        Number(invoice.totalAmount) !==
            Number(paymentTransaction.amount) ||

        Number(appointment.totalPrice) !==
            Number(invoice.totalAmount) ||

        (
            paymentTransaction.transactionNo != null &&
            paymentTransaction.transactionNo !== transactionNo
        );

    // Không tự động ghi nhận khoản thu nếu có dữ liệu bất thường
    if (requiresReview) {
        return markVnpayRequiresReview(
            paymentTransaction,
            query,
            transaction
        );
    }

    // Đối soát nếu thời điểm thanh toán nằm ngoài hiệu lực giao dịch
    if (
        paidAt < paymentTransaction.createdAt ||
        paidAt > paymentTransaction.expiresAt
    ) {
        return markVnpayRequiresReview(
            paymentTransaction,
            query,
            transaction
        );
    }

    // Tạo khoản thanh toán trực tuyến từ số tiền đã xác minh
    await paymentRepository.createPayment(
        {
            invoiceId: invoice.id,

            paymentMethod: PAYMENT_METHODS.VNPAY,

            amount: invoice.totalAmount,

            transactionCode: transactionNo,

            confirmedBy: null,

            paidAt,

            note: null,
        },
        transaction
    );

    // Chuyển hóa đơn từ UNPAID sang PAID
    const affectedRows =
        await invoiceQueryRepository.markInvoiceAsPaid(
            invoice.id,
            transaction
        );

    // Hủy toàn bộ giao dịch nếu không cập nhật được hóa đơn
    if (affectedRows !== 1) {
        throw new Error(
            "Không thể cập nhật hóa đơn thanh toán VNPay."
        );
    }

    // Ghi nhận kết quả giao dịch thành công
    await paymentTransactionRepository
        .updatePaymentTransactionResult(
            paymentTransaction,
            {
                status:
                    PAYMENT_TRANSACTION_STATUSES.SUCCESS,

                transactionNo,

                responseCode: query.vnp_ResponseCode,

                transactionStatus:
                    query.vnp_TransactionStatus,

                bankCode: query.vnp_BankCode || null,

                paidAt,
            },
            transaction
        );

    // Phản hồi sau khi các thao tác ghi đã hoàn tất
    return buildIpnResponse("SUCCESS");
}

// Thực hiện lại toàn bộ transaction IPN khi MariaDB
// phát hiện deadlock giữa các giao dịch đồng thời
async function retryIpnDeadlock(runTransaction, maxRetries = 4) {

    for (let attempt = 0; ; attempt++) {
        try {
            // Mỗi lần thực hiện phải tạo transaction mới
            return await runTransaction();
        } catch (error) {
            // Lấy lỗi database gốc được Sequelize bao bọc
            const db =
                error?.original ??
                error?.parent ??
                error;

            // Chỉ thực hiện lại khi gặp deadlock MariaDB
            const deadlock =
                Number(db?.errno) === 1213 ||
                db?.code === "ER_LOCK_DEADLOCK";

            // Giữ nguyên lỗi nghiệp vụ, lỗi UNIQUE
            // và các lỗi khác ngoài phạm vi retry
            if (!deadlock || attempt >= maxRetries) {
                throw error;
            }

            // Tăng dần thời gian chờ giữa các lần retry
            // và thêm độ trễ ngẫu nhiên để giảm tranh chấp
            const base = 20 * 2 ** attempt;

            await delay(
                base + Math.floor(Math.random() * base)
            );
        }
    }
}

// Dùng chung giới hạn retry cho IPN và đối soát. Nếu đối soát gặp
// deadlock, chỉ chạy lại đối soát với lỗi UNIQUE ban đầu.
async function runVerifiedIpnTransaction(query, processIpn) {
    let remaining = 5;
    const attempt = await retryIpnDeadlock(() => {
        remaining--;
        return executeIpnTransaction(processIpn);
    }, remaining - 1);

    if (!attempt.conflictError) {
        return attempt.result;
    }

    // Không chạy lại IPN khi đã xác định lỗi UNIQUE.
    if (remaining > 0) {
        const resolved = await retryIpnDeadlock(
            () => reconciliationService.resolveVnpayTransactionConflict(
                attempt.conflictError,
                query
            ),
            remaining - 1
        );
        if (resolved) {
            return buildIpnResponse("SUCCESS");
        }
    }

    throw attempt.conflictError;
}

// Tạo transaction mới để đọc và khóa lại dữ liệu ở mỗi lần thử.
async function executeIpnTransaction(processIpn) {
    const transaction = await sequelize.transaction();
    let result;

    try {
        result = await processIpn(transaction);
    } catch (error) {
        // Sequelize MySQL tự rollback khi gặp 1213. Rollback lần nữa
        // sẽ che lỗi deadlock gốc và khiến retry không chạy.
        if (!transaction.finished) {
            await transaction.rollback();
        }

        // Chỉ chuyển lỗi UNIQUE sang đối soát sau khi rollback hoàn tất.
        if (error?.name === "SequelizeUniqueConstraintError") {
            return { conflictError: error };
        }
        throw error;
    }

    // Lỗi commit không phải là xung đột đã rollback.
    await transaction.commit();
    return { result };
}

// PM04 - Tiếp nhận và xử lý thông báo thanh toán từ VNPay
export async function handleVnpayIpn(rawQuery) {
    try {
        // Kiểm tra cấu trúc dữ liệu IPN
        const validation =
            await vnpayIpnQuerySchema.safeParseAsync(
                rawQuery
            );

        if (!validation.success) {
            return buildIpnResponse(
                "INVALID_SIGNATURE"
            );
        }

        const query = validation.data;

        // Lấy cấu hình VNPay từ môi trường
        const config = getVnpayConfig();

        // Xác minh chữ ký trước khi truy vấn database
        const validSignature = verifyVnpaySignature(
            query,
            config.hashSecret
        );

        if (!validSignature) {
            return buildIpnResponse(
                "INVALID_SIGNATURE"
            );
        }

        // Kiểm tra mã website đã được đăng ký
        if (query.vnp_TmnCode !== config.tmnCode) {
            return buildIpnResponse(
                "INVALID_SIGNATURE"
            );
        }

        // Phân loại kết quả thanh toán
        const resultStatus = classifyVnpayIpn(query);

        // Xử lý toàn bộ nghiệp vụ trong cùng transaction
        return await runVerifiedIpnTransaction(
            query,
            async (transaction) => {
                // Khóa và lấy dữ liệu giao dịch
                const context =
                    await lockVnpayIpnContext(
                        query.vnp_TxnRef,
                        transaction
                    );

                if (!context) {
                    return buildIpnResponse(
                        "ORDER_NOT_FOUND"
                    );
                }

                // Đối chiếu số tiền VNPay với giao dịch đã lưu
                const validAmount =
                    isValidVnpayIpnAmount(
                        query,
                        context.paymentTransaction
                    );

                if (!validAmount) {
                    return buildIpnResponse(
                        "INVALID_AMOUNT"
                    );
                }

                // Xử lý giao dịch thành công
                if (
                    resultStatus ===
                    PAYMENT_TRANSACTION_STATUSES.SUCCESS
                ) {
                    return handleSuccessfulVnpayIpn(
                        context,
                        query,
                        transaction
                    );
                }

                // Xử lý giao dịch cần đối soát
                if (
                    resultStatus ===
                    PAYMENT_TRANSACTION_STATUSES.REQUIRES_REVIEW
                ) {
                    return markVnpayRequiresReview(
                        context.paymentTransaction,
                        query,
                        transaction
                    );
                }

                // Xử lý giao dịch thất bại, hủy hoặc hết hạn
                return handleUnsuccessfulVnpayIpn(
                    context,
                    query,
                    resultStatus,
                    transaction
                );
            }
        );
    } catch (error) {
        // Chỉ ghi thông tin lỗi cần thiết, không ghi dữ liệu bí mật
        console.error("Lỗi xử lý VNPay IPN", {
            name: error?.name,
        });

        // Thông báo lỗi để VNPay có thể gửi lại IPN
        return buildIpnResponse("UNKNOWN_ERROR");
    }
}
