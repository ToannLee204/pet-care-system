import {
    Pet,
    ReservedSlot,
    AppointmentHistory,
} from "../../models/index.js";

import {
    APPOINTMENT_ACTIONS,
} from "../../constants/appointment.constant.js";

// Khóa đúng thú cưng của khách hàng đang sở hữu lịch.
export function lockPet(row, tx) {
    return Pet.findOne({
        attributes: [
            "id",
        ],

        where: {
            id: row.petId,
            customerId: row.customerId,
        },

        transaction: tx,

        lock: tx.LOCK.UPDATE,
    });
}

// Lấy những khung giờ đang được chính lịch hẹn này giữ.
export function ownSlots(row, tx) {
    return ReservedSlot.findAll({
        attributes: [
            "slotTime",
        ],

        where: {
            appointmentId: row.id,
            employeeId: row.employeeId,
            petId: row.petId,
        },

        transaction: tx,
    });
}

// Lưu trạng thái dữ liệu trước và sau khi đổi lịch.
function snapshot(row) {
    return {
        startTime: row.startTime,

        endTime: row.endTime,

        employeeId: row.employeeId,

        requestedEmployeeId: row.requestedEmployeeId,

        confirmedAt: row.confirmedAt,

        expiredAt: row.expiredAt,

        totalDuration: row.totalDuration,

        totalPrice: row.totalPrice,
    };
}

// Thực hiện thay đổi lịch và khung giờ trong cùng transaction.
export async function saveMove(
    row,
    changes,
    slotTimes,
    userId,
    tx
) {
    // 1. Lưu thông tin lịch trước khi thay đổi.
    const oldStatus = row.status;

    const oldData = snapshot(row);

    // 2. Xóa các khung giờ cũ trong transaction.
    // Khóa ngoại ghép yêu cầu bỏ liên kết cũ
    // trước khi thay đổi nhân viên phụ trách.
    await ReservedSlot.destroy({
        where: {
            appointmentId: row.id,
        },

        transaction: tx,
    });

    // 3. Cập nhật thông tin lịch hẹn.
    await row.update(
        changes,
        {
            transaction: tx,
        }
    );

    // 4. Tạo toàn bộ khung giờ mới.
    await ReservedSlot.bulkCreate(
        slotTimes.map((slotTime) => ({
            appointmentId: row.id,

            employeeId: row.employeeId,

            petId: row.petId,

            slotTime,
        })),
        {
            transaction: tx,
        }
    );

    // 5. Lưu thông tin lịch sau khi thay đổi.
    const newData = snapshot(row);

    // 6. Ghi lịch sử đổi lịch hẹn.
    await AppointmentHistory.create(
        {
            appointmentId: row.id,

            changedBy: userId,

            action: APPOINTMENT_ACTIONS.RESCHEDULED,

            oldStatus,

            newStatus: row.status,

            oldData,

            newData,
        },
        {
            transaction: tx,
        }
    );

    // 7. Trả thông tin lịch hẹn sau khi đổi.
    return {
        id: row.id,

        appointmentCode: row.appointmentCode,

        status: row.status,

        ...newData,
    };
}