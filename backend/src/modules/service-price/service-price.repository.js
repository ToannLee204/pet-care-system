import { Op } from "sequelize";

import {
    Service,
    ServicePrice,
    PetType,
} from "../../models/index.js";

// Thông tin loại thú cưng trả về cùng mức giá
const petType = {
    association: "petType",
    attributes: ["id", "name", "status"],
};

// Tìm dịch vụ chưa bị xóa mềm
export function findService(id) {
    return Service.findByPk(id, {
        attributes: ["id"],
    });
}

// Lấy danh sách mức giá theo dịch vụ và bộ lọc
export function listPrices(serviceId, query, options) {
    const where = {
        serviceId,
    };

    // Chỉ bổ sung những điều kiện lọc được cung cấp
    for (const key of ["petTypeId", "furType", "status"]) {
        if (query[key] !== undefined) {
            where[key] = query[key];
        }
    }

    return ServicePrice.findAndCountAll({
        where,

        ...options,

        include: [petType],

        order: [
            ["petTypeId", "ASC"],
            ["furType", "ASC"],
            ["minWeight", "ASC"],
            ["id", "ASC"],
        ],
    });
}

// Lấy chi tiết mức giá và thông tin dịch vụ liên quan
export function findPrice(id) {
    return ServicePrice.findByPk(id, {
        include: [
            petType,

            {
                association: "service",
                required: true,
                attributes: [
                    "id",
                    "name",
                    "serviceType",
                    "status",
                ],
            },
        ],
    });
}

// Khóa và đọc lại mức giá hiện tại để cập nhật
export function lockPrice(id, serviceId, transaction) {
    return ServicePrice.findOne({
        where: {
            id,
            serviceId,
        },

        transaction,

        lock: true,
    });
}

// Khóa đọc loại thú cưng trong quá trình kiểm tra
export function lockPetType(id, transaction) {
    return PetType.findByPk(id, {
        transaction,

        lock: transaction.LOCK.SHARE,
    });
}

// Tìm mức giá có khoảng cân nặng bị chồng
export function findOverlap(data, excludeId, transaction) {
    const {
        serviceId,
        petTypeId,
        furType,
        minWeight,
        maxWeight,
    } = data;

    const where = {
        serviceId,

        petTypeId,

        furType,

        // Cận trên cũ không giới hạn hoặc lớn hơn cận dưới mới
        [Op.or]: [
            {
                maxWeight: null,
            },
            {
                maxWeight: {
                    [Op.gt]: minWeight,
                },
            },
        ],
    };

    // Cận dưới cũ phải nhỏ hơn cận trên mới
    if (maxWeight !== null) {
        where.minWeight = {
            [Op.lt]: maxWeight,
        };
    }

    // Loại chính bản ghi đang được cập nhật
    if (excludeId !== undefined) {
        where.id = {
            [Op.ne]: excludeId,
        };
    }

    return ServicePrice.findOne({
        attributes: ["id"],

        where,

        transaction,

        lock: true,
    });
}

// Tạo mức giá cho dịch vụ đơn hoặc combo
export function insertPrice(data, transaction) {
    return ServicePrice.create(data, {
        transaction,
    });
}

// Cập nhật các trường đã được kiểm tra
export function savePrice(row, changes, transaction) {
    return row.update(changes, {
        transaction,
    });
}