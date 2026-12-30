import {
    Op,
} from "sequelize";

import {
    Appointment,
} from "../../models/index.js";

import {
    APPOINTMENT_STATUSES as S,
} from "../../constants/appointment.constant.js";

// Tìm ID các lịch hẹn đang chờ duyệt và có thể đã hết hạn.
export function findDueAppointments(
    cutoff,
    afterId,
    limit
) {
    return Appointment.findAll({
        attributes: [
            "id",
        ],

        where: {
            status: S.PENDING,

            // Chỉ lấy các bản ghi chưa được duyệt qua trong lượt quét.
            id: {
                [Op.gt]: afterId,
            },

            // Hết hạn giữ chỗ hoặc đã đến thời điểm bắt đầu lịch.
            [Op.or]: [
                {
                    expiredAt: {
                        [Op.lte]: cutoff,
                    },
                },

                {
                    startTime: {
                        [Op.lte]: cutoff,
                    },
                },
            ],
        },

        order: [
            ["id", "ASC"],
        ],

        limit,

        raw: true,
    });
}