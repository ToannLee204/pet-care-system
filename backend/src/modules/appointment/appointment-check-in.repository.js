import { Op } from "sequelize";
import { AppError } from "../../errors/app.error.js";

import {
    Appointment,
    Pet,
    Employee,
    EmployeeSchedule,
    Shift,
    ReservedSlot,
} from "../../models/index.js";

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