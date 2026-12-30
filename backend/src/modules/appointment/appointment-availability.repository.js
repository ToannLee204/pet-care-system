import { Op } from "sequelize";

import {
    ReservedSlot,
} from "../../models/index.js";


// Lấy các khung giờ đã giữ của thú cưng hoặc nhân viên trong ngày.
export function findBusySlots(
    {
        petId,
        employeeIds,
        from,
        to,
    },
    transaction
) {
    return ReservedSlot.findAll({
        // Chỉ lấy những trường cần thiết để kiểm tra trùng giờ.
        attributes: [
            "employeeId",
            "petId",
            "slotTime",
        ],

        where: {
            // Giới hạn các khung giờ trong ngày cần tìm.
            slotTime: {
                [Op.gte]: from,
                [Op.lt]: to,
            },

            // Lấy lịch bận của thú cưng hoặc các nhân viên đang xét.
            [Op.or]: [
                {
                    petId,
                },
                {
                    employeeId: {
                        [Op.in]: employeeIds,
                    },
                },
            ],
        },

        // Trả về dữ liệu thuần để xử lý khung giờ.
        raw: true,

        transaction,
    });
}