import { isIP } from "node:net";

import {
    UniqueConstraintError,
} from "sequelize";

import {
    sequelize,
} from "../../models/index.js";

import {
    USER_ROLES,
} from "../../constants/user.constant.js";

import {
    HTTP_STATUS,
} from "../../constants/http-status.constant.js";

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
    AppError,
} from "../../errors/app.error.js";

import {
    getVnpayConfig,
} from "../../config/vnpay.js";

import {
    createVnpayTxnRef,
    formatVnpayDate,
    createVnpayTimeWindow,
    formatVnpayAmount,
    buildVnpaySignedQuery,
    verifyVnpaySignature,
} from "./vnpay.util.js";

import {
    VNPAY_RESPONSE_CODES,
    VNPAY_TRANSACTION_STATUSES,
    VNPAY_RETURN_RESULTS,
    VNPAY_RETURN_MESSAGES,
} from "../../constants/vnpay.constant.js";

import * as invoiceQueryRepository
    from "../invoice/invoice-query.repository.js";

import * as paymentRepository
    from "./payment.repository.js";

import * as paymentTransactionRepository
    from "./payment-transaction.repository.js";

// Chuẩn hóa địa chỉ IP của khách hàng trước khi gửi sang VNPay
function normalizeVnpayIpAddress(ipAddress) {
    if (typeof ipAddress !== "string") {
        throw new AppError(
            "Không xác định được địa chỉ IP thanh toán.",
            HTTP_STATUS.BAD_REQUEST
        );
    }

    let ip = ipAddress.trim();

    // Chuyển địa chỉ localhost IPv6 sang IPv4
    if (ip === "::1") {
        ip = "127.0.0.1";
    }

    // Chuẩn hóa địa chỉ IPv4 được biểu diễn dưới dạng IPv6
    if (
        ip.startsWith("::ffff:") &&
        isIP(ip.slice(7)) === 4
    ) {
        ip = ip.slice(7);
    }

    // Chỉ chấp nhận địa chỉ IP hợp lệ
    if (!isIP(ip)) {
        throw new AppError(
            "Địa chỉ IP thanh toán không hợp lệ.",
            HTTP_STATUS.BAD_REQUEST
        );
    }

    return ip;
}

// Xác minh tài khoản và khóa hồ sơ khách hàng trong transaction
async function resolveVnpayCustomer(
    user,
    transaction
) {
    // Chỉ khách hàng được tạo yêu cầu thanh toán trực tuyến
    if (user.role !== USER_ROLES.CUSTOMER) {
        throw new AppError(
            "Bạn không có quyền thanh toán trực tuyến.",
            HTTP_STATUS.FORBIDDEN
        );
    }

    // Khóa hồ sơ khách hàng trước khi khóa tài khoản
    const customer =
        await paymentRepository.lockPaymentCustomerByUserId(
            user.id,
            transaction
        );

    if (!customer) {
        throw new AppError(
            "Không tìm thấy hồ sơ khách hàng.",
            HTTP_STATUS.NOT_FOUND
        );
    }

    // Kiểm tra lại trạng thái và vai trò tài khoản
    const activeUser =
        await paymentRepository.lockActivePaymentUser(
            user.id,
            USER_ROLES.CUSTOMER,
            transaction
        );

    if (!activeUser) {
        throw new AppError(
            "Tài khoản không còn đủ điều kiện thanh toán.",
            HTTP_STATUS.FORBIDDEN
        );
    }

    return customer;
}

// Khóa lịch hẹn và hóa đơn thuộc khách hàng đang thanh toán
async function lockCustomerInvoice(
    invoiceId,
    customerId,
    transaction
) {
    // Xác định lịch hẹn liên quan đến hóa đơn
    const invoiceReference =
        await invoiceQueryRepository.findInvoiceReferenceById(
            invoiceId,
            transaction
        );

    if (!invoiceReference) {
        throw new AppError(
            "Không tìm thấy hóa đơn.",
            HTTP_STATUS.NOT_FOUND
        );
    }

    // Khóa lịch hẹn trước khi khóa hóa đơn
    const appointment =
        await invoiceQueryRepository.lockBillingAppointmentById(
            invoiceReference.appointmentId,
            transaction
        );

    // Kiểm tra quyền sở hữu trên dữ liệu vừa được khóa
    if (
        !appointment ||
        appointment.customerId !== customerId
    ) {
        throw new AppError(
            "Không tìm thấy hóa đơn.",
            HTTP_STATUS.NOT_FOUND
        );
    }

    // Khóa hóa đơn và kiểm tra lại liên kết với lịch hẹn
    const invoice =
        await invoiceQueryRepository.lockInvoiceById(
            invoiceId,
            appointment.id,
            transaction
        );

    if (!invoice) {
        throw new AppError(
            "Không tìm thấy hóa đơn.",
            HTTP_STATUS.NOT_FOUND
        );
    }

    return {
        appointment,
        invoice,
    };
}

// Kiểm tra trạng thái và tổng tiền trước khi tạo yêu cầu VNPay
function assertVnpayEligibility(
    appointment,
    invoice
) {
    // Không tạo giao dịch mới cho hóa đơn đã thanh toán
    if (invoice.status === INVOICE_STATUSES.PAID) {
        throw new AppError(
            "Hóa đơn đã được thanh toán.",
            HTTP_STATUS.CONFLICT
        );
    }

    // Chỉ thanh toán khi hoàn thành chăm sóc
    if (
        appointment.status !==
        APPOINTMENT_STATUSES.READY_FOR_PICKUP
    ) {
        throw new AppError(
            "Lịch hẹn chưa đủ điều kiện thanh toán.",
            HTTP_STATUS.CONFLICT
        );
    }

    // Kiểm tra thời điểm hoàn thành chăm sóc
    if (!appointment.readyAt || appointment.completedAt) {
        throw new AppError(
            "Thông tin hoàn thành chăm sóc không hợp lệ.",
            HTTP_STATUS.CONFLICT
        );
    }

    // Hóa đơn phải ở trạng thái chưa thanh toán
    if (invoice.status !== INVOICE_STATUSES.UNPAID) {
        throw new AppError(
            "Trạng thái hóa đơn không hợp lệ.",
            HTTP_STATUS.CONFLICT
        );
    }

    // Đối chiếu số tiền thực tế và giới hạn thanh toán VNPay
    let invoiceAmount;
    let appointmentAmount;

    try {
        invoiceAmount = formatVnpayAmount(
            invoice.totalAmount
        );

        appointmentAmount = formatVnpayAmount(
            appointment.totalPrice
        );
    } catch (error) {
        if (error instanceof RangeError) {
            throw new AppError(
                "Số tiền hóa đơn không phù hợp để thanh toán VNPay.",
                HTTP_STATUS.CONFLICT
            );
        }

        throw error;
    }

    // Không tiếp tục nếu có chênh lệch tổng tiền
    if (invoiceAmount !== appointmentAmount) {
        throw new AppError(
            "Tổng tiền hóa đơn không khớp với lịch hẹn.",
            HTTP_STATUS.CONFLICT
        );
    }
}

// Kiểm tra khả năng sử dụng lại giao dịch VNPay đang chờ
function resolvePendingTransaction(
    transactions,
    invoice,
    currentTime
) {
    // Không tạo giao dịch mới nếu đang có khoản cần đối soát
    const requiresReview = transactions.some(
        (item) =>
            item.status ===
            PAYMENT_TRANSACTION_STATUSES.REQUIRES_REVIEW
    );

    if (requiresReview) {
        throw new AppError(
            "Hóa đơn có giao dịch đang chờ đối soát.",
            HTTP_STATUS.CONFLICT
        );
    }

    // Phát hiện giao dịch đã thành công nhưng hóa đơn chưa đồng nhất
    const hasSuccess = transactions.some(
        (item) =>
            item.status ===
            PAYMENT_TRANSACTION_STATUSES.SUCCESS
    );

    if (hasSuccess) {
        throw new AppError(
            "Hóa đơn đã có giao dịch thanh toán thành công.",
            HTTP_STATUS.CONFLICT
        );
    }

    // Lấy các giao dịch đang chờ thanh toán
    const pendingTransactions = transactions.filter(
        (item) =>
            item.status ===
            PAYMENT_TRANSACTION_STATUSES.PENDING
    );

    // Phát hiện dữ liệu bất thường có nhiều giao dịch đang chờ
    if (pendingTransactions.length > 1) {
        throw new AppError(
            "Hóa đơn có nhiều giao dịch đang chờ. Vui lòng kiểm tra lại.",
            HTTP_STATUS.CONFLICT
        );
    }

    // Cho phép tạo giao dịch mới nếu chưa có giao dịch đang chờ
    if (pendingTransactions.length === 0) {
        return null;
    }

    const pending = pendingTransactions[0];

    // Kiểm tra số tiền giao dịch với hóa đơn hiện tại
    if (
        Number(pending.amount) !==
        Number(invoice.totalAmount)
    ) {
        throw new AppError(
            "Số tiền giao dịch không khớp với hóa đơn.",
            HTTP_STATUS.CONFLICT
        );
    }

    // Kiểm tra thông tin thời gian của giao dịch
    if (
        !(pending.createdAt instanceof Date) ||
        !(pending.expiresAt instanceof Date) ||
        !Number.isFinite(pending.createdAt.getTime()) ||
        !Number.isFinite(pending.expiresAt.getTime()) ||
        pending.expiresAt <= pending.createdAt
    ) {
        throw new AppError(
            "Thông tin thời gian giao dịch không hợp lệ.",
            HTTP_STATUS.CONFLICT
        );
    }

    // Không cấp lại URL cho giao dịch đã hết thời gian
    if (pending.expiresAt <= currentTime) {
        throw new AppError(
            "Giao dịch trước đã quá thời gian thanh toán và đang chờ xử lý.",
            HTTP_STATUS.CONFLICT
        );
    }

    return pending;
}

// Tạo URL thanh toán đã ký từ thông tin giao dịch
function buildVnpayPaymentUrl(
    paymentTransaction,
    invoice,
    ipAddress,
    config
) {
    // Xây dựng danh sách tham số gửi sang VNPay
    const params = {
        vnp_Version: config.version,

        vnp_Command: config.command,

        vnp_TmnCode: config.tmnCode,

        vnp_Amount: formatVnpayAmount(
            invoice.totalAmount
        ),

        vnp_CurrCode: config.currency,

        vnp_TxnRef: paymentTransaction.txnRef,

        vnp_OrderInfo:
            `Thanh toan hoa don ${invoice.id}`,

        vnp_OrderType: "other",

        vnp_Locale: config.locale,

        vnp_ReturnUrl: config.returnUrl,

        vnp_IpAddr: ipAddress,

        vnp_CreateDate: formatVnpayDate(
            paymentTransaction.createdAt
        ),

        vnp_ExpireDate: formatVnpayDate(
            paymentTransaction.expiresAt
        ),
    };

    // Tạo chuỗi truy vấn kèm chữ ký HMAC-SHA512
    const signedQuery = buildVnpaySignedQuery(
        params,
        config.hashSecret
    );

    // Ghép trực tiếp chuỗi đã ký để tránh mã hóa hai lần
    return `${config.payUrl}?${signedQuery}`;
}

// Chuẩn hóa dữ liệu trả về sau khi tạo yêu cầu VNPay
function buildVnpayPaymentResult(
    invoice,
    paymentTransaction,
    paymentUrl,
    reused
) {
    return {
        invoice: {
            id: invoice.id,
            invoiceCode: invoice.invoiceCode,
            totalAmount: invoice.totalAmount,
            status: invoice.status,
        },

        paymentTransaction: {
            txnRef: paymentTransaction.txnRef,
            status: paymentTransaction.status,
            amount: paymentTransaction.amount,
            createdAt: paymentTransaction.createdAt,
            expiresAt: paymentTransaction.expiresAt,
        },

        paymentUrl,

        reused,
    };
}

// PM02 - Tạo hoặc sử dụng lại yêu cầu thanh toán VNPay
export async function createVnpayPayment(
    user,
    invoiceId,
    ipAddress
) {
    // Kiểm tra cấu hình trước khi mở transaction
    const config = getVnpayConfig();

    // Chuẩn hóa địa chỉ IP yêu cầu thanh toán
    const normalizedIp = normalizeVnpayIpAddress(
        ipAddress
    );

    try {
        return await sequelize.transaction(
            async (transaction) => {
                // Khóa và xác minh hồ sơ khách hàng
                const customer =
                    await resolveVnpayCustomer(
                        user,
                        transaction
                    );

                // Khóa lịch hẹn và hóa đơn thuộc khách hàng
                const {
                    appointment,
                    invoice,
                } = await lockCustomerInvoice(
                    invoiceId,
                    customer.id,
                    transaction
                );

                // Kiểm tra điều kiện thanh toán
                assertVnpayEligibility(
                    appointment,
                    invoice
                );

                // Khóa các giao dịch trực tuyến liên quan
                const transactions =
                    await paymentTransactionRepository
                        .lockOnlinePaymentCandidates(
                            invoice.id,
                            transaction
                        );

                // Kiểm tra khoản thanh toán đã được ghi nhận
                const existingPayment =
                    await paymentRepository
                        .lockPaymentByInvoiceId(
                            invoice.id,
                            transaction
                        );

                if (existingPayment) {
                    throw new AppError(
                        "Hóa đơn đã có khoản thanh toán.",
                        HTTP_STATUS.CONFLICT
                    );
                }

                // Lấy thời gian sau khi đã hoàn thành khóa dữ liệu
                const currentTime = new Date();

                // Xác định giao dịch đang chờ còn hiệu lực
                const pendingTransaction =
                    resolvePendingTransaction(
                        transactions,
                        invoice,
                        currentTime
                    );

                let paymentTransaction =
                    pendingTransaction;

                const reused =
                    pendingTransaction !== null;

                // Chỉ tạo yêu cầu mới nếu chưa có giao dịch đang chờ
                if (!paymentTransaction) {
                    // Tạo mã tham chiếu riêng cho lần thanh toán này
                    const txnRef = createVnpayTxnRef();

                    // Tính thời gian tạo và hết hạn
                    const {
                        createdAt,
                        expiresAt,
                    } = createVnpayTimeWindow(
                        currentTime
                    );

                    // Lưu yêu cầu thanh toán vào database
                    paymentTransaction =
                        await paymentTransactionRepository
                            .createPaymentTransaction(
                                {
                                    invoiceId: invoice.id,
                                    txnRef,
                                    amount: invoice.totalAmount,
                                    createdAt,
                                    expiresAt,
                                },
                                transaction
                            );
                }

                // Tạo URL thanh toán có chữ ký hợp lệ
                const paymentUrl = buildVnpayPaymentUrl(
                    paymentTransaction,
                    invoice,
                    normalizedIp,
                    config
                );

                // Trả kết quả sau khi transaction được commit
                return buildVnpayPaymentResult(
                    invoice,
                    paymentTransaction,
                    paymentUrl,
                    reused
                );
            }
        );
    } catch (error) {
        // Xử lý xung đột mã giao dịch từ ràng buộc UNIQUE
        if (error instanceof UniqueConstraintError) {
            throw new AppError(
                "Phát sinh xung đột khi tạo giao dịch. Vui lòng thử lại.",
                HTTP_STATUS.CONFLICT
            );
        }

        throw error;
    }
}

// ============================================================
// XỬ LÝ KẾT QUẢ VNPay RETURN
// ============================================================

// Xác minh chữ ký và mã website của phản hồi VNPay
function assertValidVnpayReturn(query, config) {
    // Kiểm tra chữ ký trước khi truy vấn dữ liệu giao dịch
    const isValidSignature = verifyVnpaySignature(
        query,
        config.hashSecret
    );

    if (!isValidSignature) {
        throw new AppError(
            "Chữ ký phản hồi VNPay không hợp lệ.",
            HTTP_STATUS.BAD_REQUEST
        );
    }

    // Kiểm tra giao dịch có thuộc website hiện tại hay không
    if (query.vnp_TmnCode !== config.tmnCode) {
        throw new AppError(
            "Mã website VNPay không hợp lệ.",
            HTTP_STATUS.BAD_REQUEST
        );
    }
}

// Đối chiếu thông tin giao dịch VNPay với dữ liệu hệ thống
function assertVnpayReturnData(query, paymentTransaction) {
    const invoice = paymentTransaction.invoice;

    // Kiểm tra chính xác mã yêu cầu thanh toán
    if (paymentTransaction.txnRef !== query.vnp_TxnRef) {
        throw new AppError(
            "Mã giao dịch VNPay không hợp lệ.",
            HTTP_STATUS.BAD_REQUEST
        );
    }

    // Kiểm tra liên kết giữa giao dịch và hóa đơn
    if (
        !invoice ||
        invoice.id !== paymentTransaction.invoiceId
    ) {
        throw new AppError(
            "Thông tin hóa đơn không hợp lệ.",
            HTTP_STATUS.CONFLICT
        );
    }

    // Quy đổi số tiền đã lưu sang định dạng VNPay
    let expectedAmount;

    try {
        expectedAmount = formatVnpayAmount(
            paymentTransaction.amount
        );
    } catch (error) {
        if (error instanceof RangeError) {
            throw new AppError(
                "Dữ liệu số tiền giao dịch không hợp lệ.",
                HTTP_STATUS.CONFLICT
            );
        }

        throw error;
    }

    // Đối chiếu số tiền VNPay trả về
    if (
        BigInt(query.vnp_Amount) !==
        BigInt(expectedAmount)
    ) {
        throw new AppError(
            "Số tiền VNPay không khớp với giao dịch.",
            HTTP_STATUS.BAD_REQUEST
        );
    }

    // Kiểm tra tổng tiền hóa đơn với giao dịch đã tạo
    if (
        Number(invoice.totalAmount) !==
        Number(paymentTransaction.amount)
    ) {
        throw new AppError(
            "Số tiền hóa đơn không khớp với giao dịch.",
            HTTP_STATUS.CONFLICT
        );
    }
}

// Kiểm tra khoản thu đã được hệ thống ghi nhận đúng giao dịch
function isVnpayPaymentRecorded(
    paymentTransaction,
    transactionNo
) {
    const invoice = paymentTransaction.invoice;

    const payment = invoice.payment;

    return (
        paymentTransaction.status ===
            PAYMENT_TRANSACTION_STATUSES.SUCCESS &&

        invoice.status === INVOICE_STATUSES.PAID &&

        payment != null &&

        payment.paymentMethod === PAYMENT_METHODS.VNPAY &&

        typeof transactionNo === "string" &&

        transactionNo.trim() !== "" &&

        transactionNo !== "0" &&

        paymentTransaction.transactionNo === transactionNo &&

        payment.transactionCode === transactionNo &&

        Number(payment.amount) ===
            Number(paymentTransaction.amount)
    );
}

// Xác định kết quả hiển thị từ phản hồi VNPay và dữ liệu hiện tại
function resolveVnpayReturnResult(
    query,
    paymentTransaction
) {
    const responseCode = query.vnp_ResponseCode;

    const transactionStatus = query.vnp_TransactionStatus;

    const transactionNo = query.vnp_TransactionNo;

    const invoice = paymentTransaction.invoice;

    // Ưu tiên trạng thái cần đối soát đã ghi nhận trong hệ thống
    if (
        paymentTransaction.status ===
        PAYMENT_TRANSACTION_STATUSES.REQUIRES_REVIEW
    ) {
        return VNPAY_RETURN_RESULTS.REQUIRES_REVIEW;
    }

    // Giao dịch đảo, nghi ngờ gian lận hoặc liên quan hoàn tiền
    if (
        [
            VNPAY_TRANSACTION_STATUSES.REVERSED,
            VNPAY_TRANSACTION_STATUSES.PROCESSING_REFUND,
            VNPAY_TRANSACTION_STATUSES.REFUND_SENT,
            VNPAY_TRANSACTION_STATUSES.SUSPECTED_FRAUD,
            VNPAY_TRANSACTION_STATUSES.REFUND_REJECTED,
        ].includes(transactionStatus) ||
        responseCode === "07"
    ) {
        return VNPAY_RETURN_RESULTS.REQUIRES_REVIEW;
    }

    // VNPay thông báo giao dịch thành công
    if (
        responseCode === VNPAY_RESPONSE_CODES.SUCCESS &&
        transactionStatus === VNPAY_TRANSACTION_STATUSES.SUCCESS
    ) {
        // Phản hồi thành công phải có mã giao dịch thực tế
        if (
            !transactionNo ||
            !transactionNo.trim() ||
            transactionNo === "0"
        ) {
            return VNPAY_RETURN_RESULTS.REQUIRES_REVIEW;
        }

        // Hệ thống đã ghi nhận đúng khoản thu tương ứng
        if (
            isVnpayPaymentRecorded(
                paymentTransaction,
                transactionNo
            )
        ) {
            return VNPAY_RETURN_RESULTS.SUCCESS;
        }

        // Return có thể đến trước IPN
        if (
            paymentTransaction.status ===
                PAYMENT_TRANSACTION_STATUSES.PENDING &&

            invoice.status === INVOICE_STATUSES.UNPAID &&

            !invoice.payment &&

            (
                !paymentTransaction.transactionNo ||
                paymentTransaction.transactionNo === transactionNo
            )
        ) {
            return VNPAY_RETURN_RESULTS.PROCESSING;
        }

        // VNPay báo thành công nhưng dữ liệu nội bộ không khớp
        return VNPAY_RETURN_RESULTS.REQUIRES_REVIEW;
    }

    // Không hiển thị thất bại nếu giao dịch đã được ghi nhận thành công
    if (
        paymentTransaction.status ===
            PAYMENT_TRANSACTION_STATUSES.SUCCESS ||

        invoice.status === INVOICE_STATUSES.PAID ||

        invoice.payment ||

        transactionStatus ===
            VNPAY_TRANSACTION_STATUSES.SUCCESS ||

        responseCode === VNPAY_RESPONSE_CODES.SUCCESS
    ) {
        return VNPAY_RETURN_RESULTS.REQUIRES_REVIEW;
    }

    // Khách hàng chủ động hủy giao dịch
    if (
        responseCode ===
        VNPAY_RESPONSE_CODES.CUSTOMER_CANCELLED
    ) {
        return VNPAY_RETURN_RESULTS.CANCELLED;
    }

    // Giao dịch hết thời gian thanh toán
    if (
        responseCode ===
        VNPAY_RESPONSE_CODES.TRANSACTION_EXPIRED
    ) {
        return VNPAY_RETURN_RESULTS.EXPIRED;
    }

    // Giao dịch chưa hoàn tất tại VNPay
    if (
        transactionStatus ===
        VNPAY_TRANSACTION_STATUSES.INCOMPLETE
    ) {
        return VNPAY_RETURN_RESULTS.PROCESSING;
    }

    // Giao dịch được VNPay xác nhận thất bại
    if (
        transactionStatus ===
        VNPAY_TRANSACTION_STATUSES.FAILED
    ) {
        return VNPAY_RETURN_RESULTS.FAILED;
    }

    // Trạng thái chưa được hệ thống nhận diện
    return VNPAY_RETURN_RESULTS.REQUIRES_REVIEW;
}

// PM03 - Tiếp nhận và xác minh kết quả khi khách quay về từ VNPay
export async function handleVnpayReturn(query) {
    // Lấy cấu hình VNPay hiện tại
    const config = getVnpayConfig();

    // Xác minh nguồn gốc và tính toàn vẹn của phản hồi
    assertValidVnpayReturn(
        query,
        config
    );

    // Tra cứu giao dịch đã được tạo tại PM02
    const paymentTransaction =
        await paymentTransactionRepository
            .findVnpayReturnTransaction(
                query.vnp_TxnRef
            );

    if (!paymentTransaction) {
        throw new AppError(
            "Không tìm thấy giao dịch thanh toán.",
            HTTP_STATUS.NOT_FOUND
        );
    }

    // Đối chiếu mã tham chiếu, hóa đơn và số tiền
    assertVnpayReturnData(
        query,
        paymentTransaction
    );

    // Xác định kết quả được phép hiển thị
    const result = resolveVnpayReturnResult(
        query,
        paymentTransaction
    );

    // Chỉ trả thông tin cần thiết cho giao diện kết quả
    return {
        result,

        message: VNPAY_RETURN_MESSAGES[result],

        paymentConfirmed:
            result === VNPAY_RETURN_RESULTS.SUCCESS,
    };
}