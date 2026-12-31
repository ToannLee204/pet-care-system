import { Op } from "sequelize";

import {
    Appointment,
    AppointmentHistory,
    Employee,
    EmployeeSchedule,
    Shift,
    ReservedSlot,
    User,
    Pet,
} from "../../models/index.js";

import {
    APPOINTMENT_ACTIONS,
} from "../../constants/appointment.constant.js";

import { AppError } from "../../errors/app.error.js";

// Khóa dữ liệu phục vụ bàn giao lịch khẩn cấp.
export async function lockEmergencyContext(
    id,
    body,
    workDate,
    tx
) {
    // Đọc trước thông tin cần thiết để xác định thứ tự khóa.
    const ref = await Appointment.findByPk(id, {
        attributes: [
            "id",
            "petId",
            "employeeId",
        ],

        transaction: tx,
    });

    if (!ref) {
        throw new AppError(
            "Không tìm thấy lịch hẹn.",
            404
        );
    }

    if (ref.employeeId !== body.currentEmployeeId) {
        throw new AppError(
            "Nhân viên phụ trách đã thay đổi.",
            409
        );
    }

    const locked = {
        transaction: tx,
        lock: tx.LOCK.UPDATE,
    };

    // Khóa hồ sơ thú cưng.
    const pet = await Pet.findByPk(
        ref.petId,
        locked
    );

    if (!pet) {
        throw new AppError(
            "Không tìm thấy hồ sơ thú cưng.",
            409
        );
    }

    // Khóa hai nhân viên theo thứ tự ID tăng dần.
    const employees = await Employee.findAll({
        where: {
            id: {
                [Op.in]: [
                    ref.employeeId,
                    body.employeeId,
                ],
            },
        },

        order: [
            ["id", "ASC"],
        ],

        ...locked,
    });

    const oldEmployee = employees.find(
        item => item.id === ref.employeeId
    );

    const newEmployee = employees.find(
        item => item.id === body.employeeId
    );

    if (!oldEmployee || !newEmployee) {
        throw new AppError(
            "Không tìm thấy nhân viên bàn giao.",
            404
        );
    }

    // Khóa tài khoản của hai nhân viên.
    const accounts = await User.findAll({
        where: {
            id: {
                [Op.in]: [
                    oldEmployee.userId,
                    newEmployee.userId,
                ],
            },

            role: "STAFF",
        },

        attributes: [
            "id",
            "status",
        ],

        order: [
            ["id", "ASC"],
        ],

        ...locked,
    });

    const oldAccount = accounts.find(
        item => item.id === oldEmployee.userId
    );

    const newAccount = accounts.find(
        item => item.id === newEmployee.userId
    );

    // Khóa phân ca của nhân viên nhận bàn giao.
    const schedules = await EmployeeSchedule.findAll({
        where: {
            employeeId: newEmployee.id,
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

    // Khóa và kiểm tra lại lịch hẹn.
    const row = await Appointment.findByPk(
        id,
        locked
    );

    if (
        !row ||
        row.employeeId !== oldEmployee.id ||
        row.petId !== pet.id ||
        row.customerId !== pet.customerId
    ) {
        throw new AppError(
            "Dữ liệu lịch hẹn đã thay đổi.",
            409
        );
    }

    return {
        row,
        oldEmployee,
        newEmployee,
        oldAccount,
        newAccount,
        schedules,
    };
}

// Kiểm tra nhân viên mới và thú cưng có bị trùng lịch hay không.
export function findEmergencyConflict(
    row,
    employeeId,
    slotTimes,
    tx
) {
    return ReservedSlot.findOne({
        where: {
            appointmentId: {
                [Op.ne]: row.id,
            },

            slotTime: {
                [Op.in]: slotTimes,
            },

            [Op.or]: [
                { employeeId },
                { petId: row.petId },
            ],
        },

        attributes: ["id"],

        transaction: tx,
        lock: tx.LOCK.UPDATE,
    });
}

// Chuyển nhân viên phụ trách và đồng bộ khung giờ.
export async function saveEmergencyTransfer(
    context,
    body,
    adminId,
    slotTimes,
    now,
    tx
) {
    const {
        row,
        oldEmployee,
        newEmployee,
    } = context;

    // Lưu dữ liệu trước khi bàn giao.
    const oldData = {
        employeeId: oldEmployee.id,
        status: row.status,
        startedAt: row.startedAt,
    };

    // Xóa khung cũ trước khi thay đổi employeeId.
    await ReservedSlot.destroy({
        where: {
            appointmentId: row.id,
        },

        transaction: tx,
    });

    // Cập nhật nhân viên phụ trách mới.
    await row.update(
        {
            employeeId: newEmployee.id,
        },
        {
            transaction: tx,
        }
    );

    // Giữ các khung giờ còn lại cho nhân viên mới.
    await ReservedSlot.bulkCreate(
        slotTimes.map(slotTime => ({
            appointmentId: row.id,
            employeeId: newEmployee.id,
            petId: row.petId,
            slotTime,
        })),
        {
            transaction: tx,
            validate: true,
        }
    );

    // Ghi lịch sử bàn giao khẩn cấp.
    await AppointmentHistory.create(
        {
            appointmentId: row.id,

            changedBy: adminId,

            action: APPOINTMENT_ACTIONS.REASSIGNED,

            oldStatus: row.status,

            newStatus: row.status,

            oldData,

            newData: {
                employeeId: newEmployee.id,

                emergency: true,

                transferredAt: now,

                firstReservedSlot: slotTimes[0],

                approval: body.approval
                    ? {
                        channel: body.approval.channel,
                        recordedBy: adminId,
                        recordedAt: now,
                        customerId: row.customerId,
                        employeeId: newEmployee.id,
                    }
                    : null,
            },

            note: body.reason,
        },
        {
            transaction: tx,
        }
    );

    return {
        appointmentId: row.id,
        appointmentCode: row.appointmentCode,
        status: row.status,

        previousEmployeeId: oldEmployee.id,

        employeeId: newEmployee.id,

        employeeName: newEmployee.fullName,

        transferredAt: now,

        reservedSlotCount: slotTimes.length,
    };
}