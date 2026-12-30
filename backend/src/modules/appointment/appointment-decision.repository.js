import {
    Appointment,
    AppointmentHistory,
    ReservedSlot,
} from "../../models/index.js";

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