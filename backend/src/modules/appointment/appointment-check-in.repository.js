import { Op } from "sequelize";
import { AppError } from "../../errors/app.error.js";

import {
    Appointment,
    AppointmentHistory,
    Pet,
    Employee,
    EmployeeSchedule,
    Shift,
    ReservedSlot,
} from "../../models/index.js";

import {
    APPOINTMENT_STATUSES,
    APPOINTMENT_ACTIONS,
} from "../../constants/appointment.constant.js";

// Khóa các dữ liệu liên quan trước khi tiếp nhận thú cưng.
export async function lockCheckInContext(id, staffUserId, tx) {
    // Đọc thông tin ban đầu để xác định dữ liệu cần khóa.
    const ref = await Appointment.findByPk(id, {
        attributes: [
            "id",
            "petId",
            "employeeId",
            "startTime",
        ],
        transaction: tx,
    });

    if (!ref) {
        return null;
    }

    const locked = {
        transaction: tx,
        lock: tx.LOCK.UPDATE,
    };

    // Khóa thú cưng và nhân viên theo thứ tự của module đặt lịch.
    const pet = await Pet.findByPk(ref.petId, locked);

    const employee = await Employee.findByPk(
        ref.employeeId,
        locked
    );

    // Nhân viên chỉ được tiếp nhận lịch đang được phân công.
    if (
        staffUserId !== null &&
        employee?.userId !== staffUserId
    ) {
        return null;
    }

    // Xác định ngày làm việc theo giờ Việt Nam.
    const workDate = new Date(
        ref.startTime.getTime() + 7 * 3600000
    ).toISOString().slice(0, 10);

    // Khóa các phân công làm việc trong ngày.
    const schedules = await EmployeeSchedule.findAll({
        where: {
            employeeId: ref.employeeId,
            workDate,
            status: "WORKING",
        },
        include: [
            {
                model: Shift,
                as: "shift",
                required: true,
            },
        ],
        ...locked,
    });

    // Khóa và đọc lại lịch hẹn.
    const row = await Appointment.findByPk(id, locked);

    if (!row) {
        return null;
    }

    // Phát hiện lịch vừa được đổi giờ hoặc điều chuyển nhân viên.
    if (
        row.employeeId !== ref.employeeId ||
        row.petId !== ref.petId ||
        row.startTime.getTime() !== ref.startTime.getTime()
    ) {
        throw new AppError(
            "Lịch hẹn vừa thay đổi. Vui lòng tải lại.",
            409
        );
    }

    return {
        row,
        employee,
        pet,
        schedules,
        workDate,
    };
}

// Kiểm tra khung giờ bị chiếm bởi lịch hẹn khác.
export function findCheckInConflict(row, slotTimes, tx) {
    return ReservedSlot.findOne({
        attributes: ["id"],

        where: {
            appointmentId: {
                [Op.ne]: row.id,
            },

            slotTime: {
                [Op.in]: slotTimes,
            },

            [Op.or]: [
                {
                    employeeId: row.employeeId,
                },
                {
                    petId: row.petId,
                },
            ],
        },

        transaction: tx,
        lock: tx.LOCK.UPDATE,
    });
}

// Đồng bộ khung giờ khi thời gian phục vụ thay đổi.
export async function syncReservedSlots(row, slotTimes, tx) {
    // Khóa các khung giờ hiện tại của lịch hẹn.
    const slots = await ReservedSlot.findAll({
        where: {
            appointmentId: row.id,
        },

        attributes: ["id", "slotTime"],

        transaction: tx,
        lock: tx.LOCK.UPDATE,
    });

    // Xác định các khung giờ cần giữ.
    const needed = new Set(
        slotTimes.map(time => time.getTime())
    );

    const removeIds = [];

    // Loại các khung đã có khỏi danh sách cần bổ sung.
    for (const slot of slots) {
        if (!needed.delete(slot.slotTime.getTime())) {
            removeIds.push(slot.id);
        }
    }

    // Bổ sung những khung giờ còn thiếu.
    if (needed.size > 0) {
        await ReservedSlot.bulkCreate(
            Array.from(needed, time => ({
                appointmentId: row.id,
                employeeId: row.employeeId,
                petId: row.petId,
                slotTime: new Date(time),
            })),
            {
                transaction: tx,
                validate: true,
            }
        );
    }

    // Giải phóng các khung không còn sử dụng.
    if (removeIds.length > 0) {
        await ReservedSlot.destroy({
            where: {
                appointmentId: row.id,

                id: {
                    [Op.in]: removeIds,
                },
            },

            transaction: tx,
        });
    }
}

// Đồng bộ khung giữ chỗ và ghi nhận tiếp nhận trong cùng giao dịch.
export async function saveCheckIn(plan, userId, tx) {
    const {
        row,
        now,
        arrivedAt,
        serviceStart,
        serviceEnd,
        slotTimes,
    } = plan;

    // Lưu thông tin trước khi tiếp nhận để ghi lịch sử.
    const oldData = {
        arrivedAt: row.arrivedAt,
        checkedInAt: row.checkedInAt,
        startTime: row.startTime,
        endTime: row.endTime,
    };

    // Đồng bộ khung giờ phục vụ sau khi tiếp nhận.
    await syncReservedSlots(
        row,
        slotTimes,
        tx
    );

    // Lưu trạng thái trước khi cập nhật.
    const oldStatus = row.status;

    // Chuẩn bị dữ liệu tiếp nhận.
    const newData = {
        arrivedAt,
        checkedInAt: now,
        startTime: serviceStart,
        endTime: serviceEnd,
    };

    // Cập nhật lịch hẹn sang trạng thái đã tiếp nhận.
    row.set({
        ...newData,
        status: APPOINTMENT_STATUSES.CHECKED_IN,
    });

    await row.save({
        transaction: tx,
    });

    // Ghi lịch sử tiếp nhận thú cưng.
    await AppointmentHistory.create(
        {
            appointmentId: row.id,
            changedBy: userId,
            action: APPOINTMENT_ACTIONS.STATUS_CHANGED,
            oldStatus,
            newStatus: row.status,
            oldData,
            newData,
            note: "Đã tiếp nhận thú cưng tại cửa hàng.",
        },
        {
            transaction: tx,
        }
    );

    return {
        id: row.id,
        status: row.status,
        ...newData,
    };
}