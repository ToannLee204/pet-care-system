import {
    Op,
    col,
    fn,
    where
} from "sequelize";

import {
    Shift
} from "../../models/index.js";

// Tạo mới ca làm việc
export function createShift(data) {
    return Shift.create(data, {
        fields: [
            "name",
            "startTime",
            "endTime",
            "description",
            "status"
        ]
    });
}

// Lấy danh sách ca làm việc có tìm kiếm, lọc và phân trang
export function findShifts({
    search,
    status,
    limit,
    offset
}) {
    const filters = {};

    // Lọc theo trạng thái hoạt động của ca
    if (status) {
        filters.status = status;
    }

    // Tìm kiếm theo tên ca làm việc
    // Sử dụng INSTR để xử lý ký tự đặc biệt như % và _
    if (search) {
        filters[Op.and] = [
            where(
                fn("INSTR", col("name"), search),
                {
                    [Op.gt]: 0
                }
            )
        ];
    }

    return Shift.findAndCountAll({
        where: filters,

        // Sắp xếp theo giờ bắt đầu, sau đó theo ID
        order: [
            ["startTime", "ASC"],
            ["id", "ASC"]
        ],

        limit,
        offset
    });
}

// Tìm thông tin chi tiết ca làm việc theo ID
export function findShiftById(id) {
    return Shift.findByPk(id);
}