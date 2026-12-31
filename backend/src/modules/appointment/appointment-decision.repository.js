import {
    Appointment,
    AppointmentHistory,
    ReservedSlot,
    Employee,
} from "../../models/index.js";

import {
    requireActiveStaffAccount,
} from "./appointment-account.repository.js";

// Đọc trước thông tin lịch để xác định nhân viên và ngày cần khóa.
export function findTarget(id, tx) {
    return Appointment.findByPk(id, {
        attributes: [
            "id",
            "status",
            "employeeId",
            "startTime",
            "endTime",
            "expiredAt",
            "updatedAt",
        ],

        transaction: tx,
    });
}

// Khóa lịch hẹn và lấy dữ liệu mới nhất trước khi cập nhật.
export function lockAppointment(id, tx) {
    return Appointment.findByPk(id, {
        transaction: tx,
        lock: tx.LOCK.UPDATE,
    });
}

// Khóa các khung giờ đã giữ của lịch hẹn.
export function lockSlots(appointmentId, tx) {
    return ReservedSlot.findAll({
        attributes: [
            "slotTime",
            "employeeId",
            "petId",
        ],

        where: {
            appointmentId,
        },

        order: [
            ["slotTime", "ASC"],
        ],

        transaction: tx,
        lock: tx.LOCK.UPDATE,
    });
}

// Cập nhật lịch hẹn, xử lý khung giờ và ghi lịch sử thay đổi.
export async function saveDecision(
    row,
    changes,
    event,
    release,
    tx
) {
    // Lưu lại dữ liệu trước khi thay đổi trạng thái.
    const oldStatus = row.status;

    const oldData = {
        expiredAt: row.expiredAt,
        employeeId: row.employeeId,
    };

    // Cập nhật thông tin lịch hẹn.
    await row.update(changes, {
        transaction: tx,
    });

    // Giải phóng khung giờ khi lịch bị từ chối hoặc hết hạn.
    if (release) {
        await ReservedSlot.destroy({
            where: {
                appointmentId: row.id,
            },

            transaction: tx,
        });
    }

    // Ghi lịch sử thay đổi trạng thái lịch hẹn.
    await AppointmentHistory.create(
        {
            appointmentId: row.id,

            oldStatus,

            newStatus: row.status,

            oldData,

            newData: changes,

            ...event,
        },
        {
            transaction: tx,
        }
    );

    // Chỉ trả các trường cần thiết cho kết quả xử lý.
    return {
        id: row.id,
        appointmentCode: row.appointmentCode,
        status: row.status,
        confirmedAt: row.confirmedAt,
        cancelledAt: row.cancelledAt,
        expiredAt: row.expiredAt,
        cancelReason: row.cancelReason,
    };
}

// Tìm lịch hẹn theo phạm vi quyền của người yêu cầu hủy.
// ADMIN được xem toàn bộ, CUSTOMER chỉ được xem lịch của mình.
export function findForCancellation(
    id,
    customerUserId,
    tx,
    lock = false
) {
    return Appointment.findOne({
        where: {
            id,
        },

        include: customerUserId === null
            ? []
            : [
                {
                    association: "customer",

                    attributes: [],

                    required: true,

                    where: {
                        userId: customerUserId,
                    },
                },
            ],

        transaction: tx,

        // Khóa dòng khi thực hiện lần đọc kiểm tra cuối cùng.
        ...(lock
            ? {
                lock: tx.LOCK.UPDATE,
            }
            : {}),
    });
}

// Khóa hồ sơ nhân viên và lấy đúng lịch đang được phân công.
export async function lockAssignedAppointment(
    id,
    userId,
    tx
) {
    // 1. Tìm hồ sơ nhân viên đang hoạt động.
    const employee = await Employee.findOne({
        attributes: [
            "id",
        ],

        where: {
            userId,

            status: "ACTIVE",
        },

        transaction: tx,

        lock: tx.LOCK.SHARE,
    });

    // 2. Không có hồ sơ nhân viên hợp lệ.
    if (!employee) {
        return null;
    }

    // Kiểm tra lại tài khoản sau khi khóa hồ sơ nhân viên.
    await requireActiveStaffAccount(
        userId,
        tx
    );

    // 3. Chỉ khóa lịch đang được giao cho nhân viên này.
    return Appointment.findOne({
        where: {
            id,

            employeeId: employee.id,
        },

        transaction: tx,

        lock: tx.LOCK.UPDATE,
    });
}

// Ghi nhận thời điểm khách đến và lưu lịch sử thao tác.
export async function saveArrival(row, arrivedAt, userId, tx) {
    await Appointment.update(
        {
            arrivedAt,
        },
        {
            where: {
                id: row.id,
            },
            transaction: tx,
        }
    );

    await AppointmentHistory.create(
        {
            appointmentId: row.id,
            changedBy: userId,
            action: "STATUS_CHANGED",
            oldStatus: row.status,
            newStatus: row.status,
            oldData: {
                arrivedAt: null,
            },
            newData: {
                event: "ARRIVED",
                arrivedAt,
            },
            note: "Khách hàng đã đến cửa hàng.",
        },
        {
            transaction: tx,
        }
    );
}