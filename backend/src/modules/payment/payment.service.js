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
    MONEY_AMOUNT_PATTERN,
} from "../../constants/money.constant.js";

import {
    AppError,
} from "../../errors/app.error.js";

import * as authRepository from "../auth/auth.repository.js";

import * as invoiceQueryRepository
    from "../invoice/invoice-query.repository.js";

import * as paymentRepository
    from "./payment.repository.js";

import * as paymentTransactionRepository
    from "./payment-transaction.repository.js";

// Xác minh và khóa thông tin người thu tiền trong transaction
async function resolveCashPaymentActor(
    user,
    transaction
) {
    // Chỉ cho phép quản trị viên và nhân viên xác nhận thanh toán
    if (
        user.role !== USER_ROLES.ADMIN &&
        user.role !== USER_ROLES.STAFF
    ) {
        throw new AppError(
            "Bạn không có quyền xác nhận thanh toán.",
            HTTP_STATUS.FORBIDDEN
        );
    }

    let employeeId = null;

    // Khóa hồ sơ nhân viên trước khi khóa tài khoản
    if (user.role === USER_ROLES.STAFF) {
        const employee =
            await paymentRepository.lockActivePaymentEmployee(
                user.id,
                transaction
            );

        // Không cho phép nhân viên đã nghỉ việc hoặc bị xóa hồ sơ
        if (!employee) {
            throw new AppError(
                "Hồ sơ nhân viên không còn hoạt động.",
                HTTP_STATUS.FORBIDDEN
            );
        }

        employeeId = employee.id;
    }

    // Kiểm tra lại trạng thái và vai trò tài khoản trong transaction
    const activeUser =
        await paymentRepository.lockActivePaymentUser(
            user.id,
            user.role,
            transaction
        );

    // Từ chối tài khoản đã bị khóa, xóa hoặc thay đổi vai trò
    if (!activeUser) {
        throw new AppError(
            "Tài khoản không còn đủ điều kiện xác nhận thanh toán.",
            HTTP_STATUS.FORBIDDEN
        );
    }

    // Sử dụng dữ liệu vừa được xác minh và khóa
    return {
        userId: activeUser.id,
        role: activeUser.role,
        employeeId,
    };
}

// Kiểm tra quyền thu tiền đối với lịch hẹn đã được khóa
function assertCashPaymentAccess(actor, appointment) {
    // Quản trị viên được phép xử lý mọi lịch
    if (actor.role === USER_ROLES.ADMIN) {
        return;
    }

    // Nhân viên chỉ được thu tiền trên lịch được giao
    if (
        actor.role === USER_ROLES.STAFF &&
        actor.employeeId === appointment.employeeId
    ) {
        return;
    }

    // Không tiết lộ hóa đơn ngoài phạm vi truy cập
    throw new AppError(
        "Không tìm thấy hóa đơn.",
        HTTP_STATUS.NOT_FOUND
    );
}

// Kiểm tra trạng thái lịch hẹn và hóa đơn trước khi thu tiền
function assertCashPaymentEligibility(
    appointment,
    invoice
) {
    // Không cho phép thu tiền lại hóa đơn đã thanh toán
    if (invoice.status === INVOICE_STATUSES.PAID) {
        throw new AppError(
            "Hóa đơn đã được thanh toán.",
            HTTP_STATUS.CONFLICT
        );
    }

    // Chỉ thu tiền khi thú cưng đã hoàn thành chăm sóc
    if (
        appointment.status !==
        APPOINTMENT_STATUSES.READY_FOR_PICKUP
    ) {
        throw new AppError(
            "Lịch hẹn chưa đủ điều kiện thanh toán.",
            HTTP_STATUS.CONFLICT
        );
    }

    // Kiểm tra dữ liệu thời điểm hoàn thành chăm sóc
    if (!appointment.readyAt || appointment.completedAt) {
        throw new AppError(
            "Thông tin hoàn thành chăm sóc không hợp lệ.",
            HTTP_STATUS.CONFLICT
        );
    }

    // Chỉ chấp nhận hóa đơn chưa thanh toán
    if (invoice.status !== INVOICE_STATUSES.UNPAID) {
        throw new AppError(
            "Trạng thái hóa đơn không hợp lệ.",
            HTTP_STATUS.CONFLICT
        );
    }

    // Kiểm tra dữ liệu tiền trước khi ghi nhận khoản thu
    if (
        !MONEY_AMOUNT_PATTERN.test(
            String(invoice.totalAmount)
        ) ||
        !MONEY_AMOUNT_PATTERN.test(
            String(appointment.totalPrice)
        )
    ) {
        throw new AppError(
            "Dữ liệu số tiền thanh toán không hợp lệ.",
            HTTP_STATUS.CONFLICT
        );
    }

    // Đối chiếu tổng hóa đơn với tổng dịch vụ thực tế
    if (
        Number(invoice.totalAmount) !==
        Number(appointment.totalPrice)
    ) {
        throw new AppError(
            "Tổng tiền hóa đơn không khớp với lịch hẹn.",
            HTTP_STATUS.CONFLICT
        );
    }
}

// Kiểm tra giao dịch VNPay trước khi xác nhận thu tiền mặt
async function assertNoOnlinePaymentConflict(
    invoiceId,
    transaction
) {
    const paymentTransaction =
        await paymentTransactionRepository
            .lockConflictingPaymentTransaction(
                invoiceId,
                transaction
            );

    // Không có giao dịch trực tuyến gây xung đột
    if (!paymentTransaction) {
        return;
    }

    // Khách đang thực hiện thanh toán trực tuyến
    if (
        paymentTransaction.status ===
        PAYMENT_TRANSACTION_STATUSES.PENDING
    ) {
        throw new AppError(
            "Hóa đơn đang có yêu cầu thanh toán trực tuyến chưa được xử lý.",
            HTTP_STATUS.CONFLICT
        );
    }

    // Giao dịch cần được kiểm tra trước khi tiếp tục thu tiền
    if (
        paymentTransaction.status ===
        PAYMENT_TRANSACTION_STATUSES.REQUIRES_REVIEW
    ) {
        throw new AppError(
            "Hóa đơn có giao dịch đang chờ đối soát.",
            HTTP_STATUS.CONFLICT
        );
    }

    // Giao dịch thành công nhưng dữ liệu hóa đơn chưa đồng nhất
    throw new AppError(
        "Hóa đơn đã có giao dịch trực tuyến thành công. Vui lòng kiểm tra lại.",
        HTTP_STATUS.CONFLICT
    );
}

// Chuẩn hóa kết quả xác nhận thanh toán tiền mặt
function buildCashPaymentResult(
    appointment,
    invoice,
    payment
) {
    return {
        invoice: {
            id: invoice.id,
            invoiceCode: invoice.invoiceCode,
            totalAmount: invoice.totalAmount,
            status: INVOICE_STATUSES.PAID,
        },

        appointment: {
            id: appointment.id,
            appointmentCode: appointment.appointmentCode,
            status: appointment.status,
            completedAt: appointment.completedAt,
        },

        payment: {
            id: payment.id,
            invoiceId: payment.invoiceId,
            paymentMethod: payment.paymentMethod,
            amount: payment.amount,
            transactionCode: payment.transactionCode,
            confirmedBy: payment.confirmedBy,
            paidAt: payment.paidAt,
            note: payment.note,
        },
    };
}

// PM01 - Xác nhận đã nhận đủ tiền mặt cho một hóa đơn
export async function confirmCashPayment(
    user,
    invoiceId,
    data = {}
) {
    try {
        return await sequelize.transaction(
            async (transaction) => {
                // Khóa và xác minh người thu tiền trước khi khóa lịch hẹn
                const actor = await resolveCashPaymentActor(
                    user,
                    transaction
                );

                // Tìm thông tin định danh hóa đơn
                const invoiceReference =
                    await invoiceQueryRepository
                        .findInvoiceReferenceById(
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
                    await invoiceQueryRepository
                        .lockBillingAppointmentById(
                            invoiceReference.appointmentId,
                            transaction
                        );

                if (!appointment) {
                    throw new AppError(
                        "Không tìm thấy hóa đơn.",
                        HTTP_STATUS.NOT_FOUND
                    );
                }

                // Kiểm tra quyền trên lịch hẹn đã khóa
                assertCashPaymentAccess(
                    actor,
                    appointment
                );

                // Khóa hóa đơn và kiểm tra lại liên kết lịch hẹn
                const invoice =
                    await invoiceQueryRepository
                        .lockInvoiceById(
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

                // Kiểm tra điều kiện và số tiền phải thu
                assertCashPaymentEligibility(
                    appointment,
                    invoice
                );

                // Kiểm tra yêu cầu thanh toán trực tuyến
                await assertNoOnlinePaymentConflict(
                    invoice.id,
                    transaction
                );

                // Kiểm tra khoản thu đã tồn tại trên hóa đơn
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

                // Ghi nhận thời điểm xác nhận thu đủ tiền
                const paidAt = new Date();

                // Tạo khoản thanh toán từ tổng tiền hóa đơn đã khóa
                const payment =
                    await paymentRepository.createPayment(
                        {
                            invoiceId: invoice.id,

                            paymentMethod:
                                PAYMENT_METHODS.CASH,

                            amount: invoice.totalAmount,

                            transactionCode: null,

                            confirmedBy: actor.userId,

                            paidAt,

                            note: data.note ?? null,
                        },
                        transaction
                    );

                // Chỉ cập nhật hóa đơn còn ở trạng thái UNPAID
                const affectedRows =
                    await invoiceQueryRepository
                        .markInvoiceAsPaid(
                            invoice.id,
                            transaction
                        );

                // Rollback cả khoản thu nếu cập nhật hóa đơn thất bại
                if (affectedRows !== 1) {
                    throw new AppError(
                        "Không thể cập nhật trạng thái thanh toán của hóa đơn.",
                        HTTP_STATUS.CONFLICT
                    );
                }

                // Giữ nguyên trạng thái lịch hẹn để chờ bàn giao
                return buildCashPaymentResult(
                    appointment,
                    invoice,
                    payment
                );
            }
        );
    } catch (error) {
        // Xử lý xung đột do ràng buộc duy nhất của khoản thanh toán
        if (error instanceof UniqueConstraintError) {
            throw new AppError(
                "Phát sinh xung đột khi ghi nhận thanh toán.",
                HTTP_STATUS.CONFLICT
            );
        }

        // Chuyển các lỗi còn lại cho middleware xử lý lỗi chung
        throw error;
    }
}

