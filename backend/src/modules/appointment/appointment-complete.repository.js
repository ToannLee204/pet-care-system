import {
    Appointment,
    AppointmentHistory,
    Invoice,
    Payment,
    PaymentTransaction,
    Employee,
    User,
} from "../../models/index.js";

import {
    USER_ROLES,
    USER_STATUSES,
} from "../../constants/user.constant.js";

import {
    EMPLOYEE_STATUSES,
} from "../../constants/employee.constant.js";

import {
    APPOINTMENT_STATUSES,
    APPOINTMENT_ACTIONS,
} from "../../constants/appointment.constant.js";

// Khóa lịch hẹn trước khi kiểm tra điều kiện bàn giao
export async function lockAppointmentForCompletion(
    appointmentId,
    transaction
) {
    return Appointment.findByPk(appointmentId, {
        attributes: [
            "id",
            "appointmentCode",
            "customerId",
            "petId",
            "employeeId",
            "status",
            "totalPrice",
            "readyAt",
            "completedAt",
        ],

        transaction,

        lock: transaction.LOCK.UPDATE,
    });
}

// Khóa hóa đơn được lập khi hoàn thành chăm sóc
export async function lockInvoiceForCompletion(
    appointmentId,
    transaction
) {
    return Invoice.findOne({
        where: {
            appointmentId,
        },

        attributes: [
            "id",
            "invoiceCode",
            "appointmentId",
            "totalAmount",
            "status",
        ],

        transaction,

        lock: transaction.LOCK.UPDATE,
    });
}

// Lấy và khóa các giao dịch VNPay thành công
// để đối chiếu với khoản thanh toán đã ghi nhận
export async function lockSuccessfulTransactionsForCompletion(
    invoiceId,
    transaction
) {
    return PaymentTransaction.findAll({
        where: {
            invoiceId,
            status: "SUCCESS",
        },

        attributes: [
            "id",
            "invoiceId",
            "txnRef",
            "amount",
            "status",
            "transactionNo",
            "responseCode",
            "transactionStatus",
            "paidAt",
        ],

        order: [
            ["id", "ASC"],
        ],

        transaction,

        lock: transaction.LOCK.UPDATE,
    });
}

// Khóa khoản tiền thực tế đã ghi nhận cho hóa đơn
export async function lockPaymentForCompletion(
    invoiceId,
    transaction
) {
    return Payment.findOne({
        where: {
            invoiceId,
        },

        attributes: [
            "id",
            "invoiceId",
            "paymentMethod",
            "amount",
            "transactionCode",
            "confirmedBy",
            "paidAt",
        ],

        transaction,

        lock: transaction.LOCK.UPDATE,
    });
}

// Chuyển lịch hẹn sang trạng thái hoàn thành
// khi vẫn đang chờ khách nhận thú cưng
export async function markAppointmentCompleted(
    appointmentId,
    completedAt,
    transaction
) {
    const [affectedRows] = await Appointment.update(
        {
            status: APPOINTMENT_STATUSES.COMPLETED,
            completedAt,
        },
        {
            where: {
                id: appointmentId,

                status:
                    APPOINTMENT_STATUSES.READY_FOR_PICKUP,

                completedAt: null,
            },

            fields: [
                "status",
                "completedAt",
            ],

            transaction,
        }
    );

    return affectedRows;
}

// Ghi nhận lịch sử hoàn thành và bàn giao thú cưng
export async function createCompletionHistory(
    {
        appointmentId,
        changedBy,
        completedAt,
        invoiceId,
        paymentId,
    },
    transaction
) {
    return AppointmentHistory.create(
        {
            appointmentId,

            // User.id của tài khoản trực tiếp bàn giao
            changedBy,

            action: APPOINTMENT_ACTIONS.STATUS_CHANGED,

            oldStatus:
                APPOINTMENT_STATUSES.READY_FOR_PICKUP,

            newStatus:
                APPOINTMENT_STATUSES.COMPLETED,

            oldData: {
                completedAt: null,
            },

            newData: {
                event: "PET_HANDED_OVER",
                completedAt: completedAt.toISOString(),
                invoiceId,
                paymentId,
            },

            note: "Đã bàn giao thú cưng cho khách hàng.",
        },
        {
            transaction,
        }
    );
}

// Kiểm tra lại tài khoản thực hiện bàn giao
// và giữ khóa chia sẻ trong suốt transaction
export async function lockCompletionActor(
    user,
    transaction
) {
    if (
        !user ||
        ![USER_ROLES.ADMIN, USER_ROLES.STAFF]
            .includes(user.role)
    ) {
        return null;
    }

    let employeeId = null;

    // STAFF phải có hồ sơ nhân viên đang hoạt động
    if (user.role === USER_ROLES.STAFF) {
        const employee = await Employee.findOne({
            where: {
                userId: user.id,
                status: EMPLOYEE_STATUSES.ACTIVE,
            },

            attributes: [
                "id",
                "userId",
            ],

            transaction,

            lock: transaction.LOCK.SHARE,
        });

        if (!employee) {
            return null;
        }

        employeeId = employee.id;
    }

    // Kiểm tra lại vai trò và trạng thái tài khoản
    // để tránh sử dụng thông tin xác thực đã thay đổi
    const account = await User.findOne({
        where: {
            id: user.id,
            role: user.role,
            status: USER_STATUSES.ACTIVE,
        },

        attributes: [
            "id",
            "role",
        ],

        transaction,

        lock: transaction.LOCK.SHARE,
    });

    if (!account) {
        return null;
    }

    return {
        id: account.id,
        role: account.role,
        employeeId,
    };
}

