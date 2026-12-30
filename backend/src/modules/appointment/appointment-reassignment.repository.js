import {
    Op,
} from "sequelize";

import {
    Appointment,
    AppointmentHistory,
    Employee,
    ReservedSlot,
} from "../../models/index.js";

import {
    APPOINTMENT_ACTIONS,
} from "../../constants/appointment.constant.js";

// Đọc thông tin lịch trước khi xác định dữ liệu cần khóa.
export function findAppointment(id, tx) {
    return Appointment.findByPk(id, {
        transaction: tx,
    });
}

// Lấy mã sự kiện gần nhất của lịch hẹn.
export async function latestHistoryId(
    appointmentId,
    tx
) {
    const event = await AppointmentHistory.findOne({
        attributes: [
            "id",
        ],

        where: {
            appointmentId,
        },

        order: [
            ["id", "DESC"],
        ],

        transaction: tx,
    });

    return event?.id ?? null;
}

// Khóa nhân viên cũ và mới theo thứ tự ID tăng dần.
export async function lockPair(
    oldId,
    newId,
    tx
) {
    const ids = [
        oldId,
        newId,
    ].sort((a, b) => a - b);

    for (const id of ids) {
        await Employee.findByPk(id, {
            attributes: [
                "id",
            ],

            paranoid: false,

            transaction: tx,

            lock: tx.LOCK.UPDATE,
        });
    }
}

// Đọc các khung giờ hiện tại khi xem danh sách nhân viên.
export function readSlots(appointmentId, tx) {
    return ReservedSlot.findAll({
        attributes: [
            "employeeId",
            "petId",
            "slotTime",
        ],

        where: {
            appointmentId,
        },

        order: [
            ["slotTime", "ASC"],
        ],

        transaction: tx,
    });
}

// Tìm những nhân viên không bị trùng bất kỳ khung giờ nào.
export async function freeEmployees(
    ids,
    times,
    tx
) {
    if (!ids.length) {
        return [];
    }

    // Lấy những nhân viên đang bận trong khoảng cần điều chuyển.
    const busy = await ReservedSlot.findAll({
        attributes: [
            "employeeId",
        ],

        where: {
            employeeId: {
                [Op.in]: ids,
            },

            slotTime: {
                [Op.in]: times,
            },
        },

        transaction: tx,
    });

    // Loại bỏ các nhân viên đã bị chiếm khung giờ.
    const taken = new Set(
        busy.map((item) => item.employeeId)
    );

    const free = ids.filter(
        (id) => !taken.has(id)
    );

    if (!free.length) {
        return [];
    }

    // Chỉ trả thông tin cần thiết để ADMIN lựa chọn.
    return Employee.findAll({
        attributes: [
            "id",
            "employeeCode",
            "fullName",
        ],

        where: {
            id: {
                [Op.in]: free,
            },

            status: "ACTIVE",
        },

        order: [
            ["id", "ASC"],
        ],

        transaction: tx,
    });
}

// Điều chuyển nhân viên, thay khung giờ và ghi lịch sử.
export async function transfer(
    row,
    times,
    input,
    userId,
    now,
    tx
) {
    // 1. Ghi nhận nhân viên trước khi thay đổi.
    const previousEmployeeId = row.employeeId;

    const {
        employeeId,
        approval,
        reason,
    } = input;

    // 2. Xóa liên kết khung giờ cũ theo yêu cầu khóa ngoại ghép.
    await ReservedSlot.destroy({
        where: {
            appointmentId: row.id,
        },

        transaction: tx,
    });

    // 3. Chỉ cập nhật nhân viên thực hiện.
    await row.update(
        {
            employeeId,
        },
        {
            transaction: tx,
        }
    );

    // 4. Tạo lại đúng các khung giờ với nhân viên mới.
    await ReservedSlot.bulkCreate(
        times.map((slotTime) => ({
            appointmentId: row.id,

            employeeId,

            petId: row.petId,

            slotTime,
        })),
        {
            transaction: tx,
        }
    );

    // 5. Ghi lịch sử điều chuyển và thông tin khách đồng ý.
    const event = await AppointmentHistory.create(
        {
            appointmentId: row.id,

            action: APPOINTMENT_ACTIONS.REASSIGNED,

            changedBy: userId,

            oldStatus: row.status,

            newStatus: row.status,

            oldData: {
                employeeId: previousEmployeeId,
            },

            newData: {
                employeeId,

                requestedEmployeeId:
                    row.requestedEmployeeId,

                startTime: row.startTime,

                endTime: row.endTime,

                approval: approval
                    ? {
                        approved: true,

                        channel: approval.channel,

                        recordedAt: now.toISOString(),

                        recordedBy: userId,

                        customerId: row.customerId,

                        employeeId,
                    }
                    : null,
            },

            note: reason ?? null,
        },
        {
            transaction: tx,
        }
    );

    // 6. Trả thông tin kết quả điều chuyển.
    return {
        id: row.id,

        appointmentCode: row.appointmentCode,

        previousEmployeeId,

        employeeId,

        requestedEmployeeId:
            row.requestedEmployeeId,

        status: row.status,

        startTime: row.startTime,

        endTime: row.endTime,

        expiredAt: row.expiredAt,

        historyId: event.id,
    };
}