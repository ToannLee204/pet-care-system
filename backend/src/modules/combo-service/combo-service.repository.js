import {
    Op
} from "sequelize";

import {
    Service,
    ServiceCategory,
    ComboService
} from "../../models/index.js";

import {
    SERVICE_TYPES,
    SERVICE_STATUSES
} from "../../constants/service.constant.js";

// Đọc các dịch vụ theo danh sách ID.
// Hỗ trợ đọc thông thường và đọc có khóa trong transaction.
export function findServicesByIds(
    ids,
    transaction,
    lock = false
) {
    return Service.findAll({
        attributes: [
            "id",
            "categoryId",
            "serviceType",
            "status"
        ],

        where: {
            id: {
                [Op.in]: ids
            }
        },

        order: [
            ["id", "ASC"]
        ],

        transaction,
        lock
    });
}

// Khóa các danh mục liên quan trước khi khóa dịch vụ.
export function lockCategories(
    ids,
    transaction
) {
    return ServiceCategory.findAll({
        attributes: [
            "id",
            "status"
        ],

        where: {
            id: {
                [Op.in]: ids
            }
        },

        order: [
            ["id", "ASC"]
        ],

        transaction,
        lock: true
    });
}

// Tạo bản ghi dịch vụ cha với loại COMBO.
export function createCombo(
    {
        categoryId,
        name,
        description
    },
    transaction
) {
    return Service.create(
        {
            categoryId,
            name,

            description: description ?? null,

            serviceType: SERVICE_TYPES.COMBO,

            status: SERVICE_STATUSES.ACTIVE,

            image: null
        },
        {
            transaction
        }
    );
}

// Đọc và khóa danh sách liên kết hiện tại của combo.
export function findLinks(
    comboId,
    transaction
) {
    return ComboService.findAll({
        attributes: [
            "serviceId"
        ],

        where: {
            comboId
        },

        transaction,
        lock: true
    });
}

// Thêm các liên kết dịch vụ thành phần trong cùng transaction.
export function addLinks(
    comboId,
    ids,
    transaction
) {
    return ComboService.bulkCreate(
        ids.map(serviceId => ({
            comboId,
            serviceId
        })),
        {
            transaction,
            validate: true
        }
    );
}

// Chỉ gỡ những liên kết không còn thuộc combo đang chỉnh sửa.
export function removeLinks(
    comboId,
    ids,
    transaction
) {
    return ComboService.destroy({
        where: {
            comboId,

            serviceId: {
                [Op.in]: ids
            }
        },

        transaction
    });
}