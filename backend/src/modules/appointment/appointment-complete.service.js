import sequelize from "../../config/database.js";

import {
    HTTP_STATUS,
} from "../../constants/http-status.constant.js";

import {
    AppError,
} from "../../errors/app.error.js";

import {
    USER_ROLES,
} from "../../constants/user.constant.js";

import {
    APPOINTMENT_STATUSES,
} from "../../constants/appointment.constant.js";

import {
    INVOICE_STATUSES,
} from "../../constants/invoice.constant.js";

import {
    PAYMENT_METHODS,
} from "../../constants/payment.constant.js";

import * as repo
    from "./appointment-complete.repository.js";

// Báo lỗi khi dữ liệu hiện tại không cho phép bàn giao
function conflict(message) {
    throw new AppError(
        message,
        HTTP_STATUS.CONFLICT
    );
}

// Kiểm tra số tiền VNĐ hợp lệ trước khi đối chiếu
// Sequelize có thể trả DECIMAL dưới dạng chuỗi
function validMoney(value) {
    return (
        ["string", "number"].includes(typeof value) &&
        /^(0|[1-9]\d{0,11})$/.test(String(value))
    );
}

// Kiểm tra tính nhất quán giữa lịch hẹn,
// hóa đơn và khoản thanh toán trước khi bàn giao
function checkPayment(
    appointment,
    invoice,
    payment,
    successes
) {
    const amount = appointment.totalPrice;

    // Đối chiếu toàn bộ số tiền đã chốt
    if (
        !payment ||
        !validMoney(amount) ||
        !validMoney(invoice.totalAmount) ||
        !validMoney(payment.amount) ||
        String(invoice.totalAmount) !== String(amount) ||
        String(payment.amount) !== String(amount)
    ) {
        conflict(
            "Thiếu khoản thu hoặc số tiền không khớp."
        );
    }

    // Kiểm tra giao dịch thanh toán trực tuyến
    if (
        payment.paymentMethod === PAYMENT_METHODS.VNPAY
    ) {
        const [tx] = successes;

        // VNPay phải có đúng một giao dịch thành công
        // và mã giao dịch khớp với khoản thu
        if (
            successes.length !== 1 ||
            payment.confirmedBy !== null ||
            typeof payment.transactionCode !== "string" ||
            !payment.transactionCode.trim() ||
            tx.transactionNo !== payment.transactionCode ||
            tx.responseCode !== "00" ||
            tx.transactionStatus !== "00" ||
            !validMoney(tx.amount) ||
            String(tx.amount) !== String(amount) ||
            !Number.isFinite(tx.paidAt?.getTime())
        ) {
            conflict(
                "Giao dịch VNPay chưa khớp với khoản thu."
            );
        }

        return;
    }

    // Thanh toán thủ công phải có tài khoản xác nhận
    // và không đồng thời có giao dịch VNPay thành công
    if (
        ![
            PAYMENT_METHODS.CASH,
            PAYMENT_METHODS.BANK_TRANSFER,
        ].includes(payment.paymentMethod) ||
        !Number.isInteger(payment.confirmedBy) ||
        payment.confirmedBy < 1 ||
        successes.length !== 0
    ) {
        conflict(
            "Khoản thu thủ công cần được kiểm tra lại."
        );
    }
}

// AP26 - Xác nhận đã bàn giao thú cưng cho khách hàng
// và hoàn thành lịch hẹn
export async function completeAppointment(
    appointmentId,
    user
) {
    return sequelize.transaction(async (transaction) => {
        // Kiểm tra và khóa tài khoản thực hiện
        const actor = await repo.lockCompletionActor(
            user,
            transaction
        );

        if (!actor) {
            throw new AppError(
                "Không có quyền bàn giao.",
                HTTP_STATUS.FORBIDDEN
            );
        }

        // Khóa lịch hẹn trước khi kiểm tra trạng thái
        const ap =
            await repo.lockAppointmentForCompletion(
                appointmentId,
                transaction
            );

        // STAFF chỉ được bàn giao lịch mình phụ trách
        // Che thông tin lịch nằm ngoài phạm vi truy cập
        if (
            !ap ||
            (
                actor.role === USER_ROLES.STAFF &&
                ap.employeeId !== actor.employeeId
            )
        ) {
            throw new AppError(
                "Không tìm thấy lịch hẹn.",
                HTTP_STATUS.NOT_FOUND
            );
        }

        // Chỉ bàn giao khi đã hoàn thành chăm sóc
        // và chưa từng xác nhận bàn giao
        if (
            ap.status !==
                APPOINTMENT_STATUSES.READY_FOR_PICKUP ||
            ap.completedAt !== null
        ) {
            conflict(
                "Lịch hẹn không còn ở trạng thái chờ bàn giao."
            );
        }

        // Khóa hóa đơn tương ứng với lịch hẹn
        const invoice =
            await repo.lockInvoiceForCompletion(
                ap.id,
                transaction
            );

        // Hóa đơn phải được thanh toán đầy đủ
        if (
            !invoice ||
            invoice.status !== INVOICE_STATUSES.PAID
        ) {
            conflict(
                "Chưa có hóa đơn đã thanh toán."
            );
        }

        // Khóa các giao dịch VNPay thành công
        // trước khi khóa bản ghi khoản thu
        const successes =
            await repo.lockSuccessfulTransactionsForCompletion(
                invoice.id,
                transaction
            );

        // Khóa khoản thanh toán thực tế
        const payment =
            await repo.lockPaymentForCompletion(
                invoice.id,
                transaction
            );

        // Đối chiếu số tiền và thông tin xác nhận
        checkPayment(
            ap,
            invoice,
            payment,
            successes
        );

        // Thời gian bàn giao được xác định từ máy chủ
        const completedAt = new Date();

        // Không cho phép thời điểm bàn giao xảy ra
        // trước thời điểm hoàn thành chăm sóc hoặc thu tiền
        for (const time of [
            ap.readyAt,
            payment.paidAt,
            ...successes.map((tx) => tx.paidAt),
        ]) {
            if (
                !(time instanceof Date) ||
                !Number.isFinite(time.getTime()) ||
                time > completedAt
            ) {
                conflict(
                    "Thời điểm hoàn tất chăm sóc hoặc thanh toán không hợp lệ."
                );
            }
        }

        // Cập nhật trạng thái lịch hẹn
        const count =
            await repo.markAppointmentCompleted(
                ap.id,
                completedAt,
                transaction
            );

        // Ngăn cập nhật trùng hoặc ghi đè thay đổi khác
        if (count !== 1) {
            conflict(
                "Lịch hẹn vừa thay đổi. Vui lòng tải lại."
            );
        }

        // Ghi nhận lịch sử bàn giao trong cùng transaction
        await repo.createCompletionHistory(
            {
                appointmentId: ap.id,
                changedBy: actor.id,
                completedAt,
                invoiceId: invoice.id,
                paymentId: payment.id,
            },
            transaction
        );

        // Chỉ trả thông tin cần thiết cho giao diện
        return {
            id: ap.id,
            appointmentCode: ap.appointmentCode,
            status: APPOINTMENT_STATUSES.COMPLETED,
            completedAt,
        };
    });
}