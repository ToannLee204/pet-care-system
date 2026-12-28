import {
    Service,
    ComboService,
    AppointmentDetail
} from "../../models/index.js";

import {
    Op,
    col,
    fn,
    where
} from "sequelize";

import {
    SERVICE_TYPES,
    SERVICE_STATUSES
} from "../../constants/service.constant.js";

import {
    SERVICE_CATEGORY_STATUSES
} from "../../constants/service-category.constant.js";

// Tạo dịch vụ đơn trong cùng transaction đã khóa danh mục.
export function createSingleService(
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

            serviceType: SERVICE_TYPES.SINGLE,

            description: description ?? null,

            image: null,

            status: SERVICE_STATUSES.ACTIVE
        },
        {
            transaction
        }
    );
}

// Lấy thông tin danh mục cho cả danh sách và chi tiết dịch vụ.
function includeCategory() {
    return {
        association: "category",

        attributes: [
            "id",
            "name",
            "status"
        ],

        required: false
    };
}

// Lấy danh sách dịch vụ, tìm kiếm, lọc và phân trang.
export function findServices(
    query,
    {
        limit,
        offset
    }
) {
    const {
        search,
        categoryId,
        serviceType,
        status,
        petTypeId
    } = query;

    const filters = {};

    // Luôn lấy thông tin danh mục của dịch vụ.
    const include = [
        includeCategory()
    ];

    // Lọc theo danh mục.
    if (categoryId) {
        filters.categoryId = categoryId;
    }

    // Lọc dịch vụ đơn hoặc combo.
    if (serviceType) {
        filters.serviceType = serviceType;
    }

    // Lọc theo trạng thái của dịch vụ.
    if (status) {
        filters.status = status;
    }

    // Tìm kiếm theo tên dịch vụ.
    // Chỉ rõ tên bảng để tránh nhầm với cột name của danh mục.
    if (search) {
        filters[Op.and] = where(
            fn(
                "INSTR",
                col(`${Service.name}.name`),
                search
            ),
            Op.gt,
            0
        );
    }

    // Chỉ yêu cầu có bảng giá khi Admin lọc theo loại thú cưng.
    if (petTypeId) {
        include.push({
            association: "prices",

            attributes: [],

            required: true,

            where: {
                petTypeId
            }
        });
    }

    // Đếm và phân trang theo từng dịch vụ duy nhất.
    return Service.findAndCountAll({
        attributes: [
            "id",
            "categoryId",
            "name",
            "serviceType",
            "image",
            "status"
        ],

        where: filters,

        include,

        distinct: true,

        order: [
            ["id", "DESC"]
        ],

        limit,
        offset
    });
}

// Lấy chi tiết dịch vụ, danh mục, thành phần combo và bảng giá.
export function findServiceById(id) {
    return Service.findByPk(id, {
        include: [

            // Lấy thông tin danh mục.
            includeCategory(),

            // Lấy danh sách dịch vụ đơn thuộc combo.
            {
                association: "components",

                attributes: [
                    "id",
                    "name",
                    "serviceType",
                    "status"
                ],

                through: {
                    attributes: []
                },

                required: false
            },

            // Lấy danh sách mức giá bằng truy vấn riêng.
            {
                association: "prices",

                separate: true,

                order: [
                    ["petTypeId", "ASC"],
                    ["furType", "ASC"],
                    ["minWeight", "ASC"],
                    ["id", "ASC"]
                ],

                include: [

                    // Lấy thông tin loại thú cưng của từng mức giá.
                    {
                        association: "petType",

                        attributes: [
                            "id",
                            "name",
                            "status"
                        ],

                        required: false
                    }
                ]
            }
        ]
    });
}

// Tìm và khóa dịch vụ chưa xóa mềm trước khi thay đổi dữ liệu.
export function findServiceForUpdate(
    id,
    transaction
) {
    return Service.findByPk(id, {
        transaction,
        lock: true
    });
}

// Chỉ cập nhật danh mục, tên và mô tả của dịch vụ.
export function updateService(
    item,
    changes,
    transaction
) {
    return item.update(
        changes,
        {
            fields: [
                "categoryId",
                "name",
                "description"
            ],

            transaction
        }
    );
}

// Cập nhật trạng thái hoạt động của dịch vụ.
export function updateServiceStatus(
    item,
    status,
    transaction
) {
    return item.update(
        {
            status
        },
        {
            fields: ["status"],
            transaction
        }
    );
}

// Tìm combo cha chưa xóa mềm đang chứa dịch vụ này.
// Bao gồm cả combo ACTIVE và INACTIVE.
export function findParentCombo(
    serviceId,
    transaction
) {
    return ComboService.findOne({
        attributes: [
            "comboId"
        ],

        limit: 1,

        where: {
            serviceId
        },

        include: [
            {
                association: "combo",

                attributes: [],

                required: true
            }
        ],

        transaction,
        lock: true
    });
}

// Kiểm tra dịch vụ đặt trước hoặc phát sinh thuộc lịch chưa kết thúc.
export function findOpenServiceAppointment(
    serviceId,
    transaction
) {
    return AppointmentDetail.findOne({
        attributes: [
            "appointmentId"
        ],

        where: {
            serviceId
        },

        include: [
            {
                association: "appointment",

                attributes: [],

                required: true,

                where: {
                    status: {
                        [Op.notIn]: [
                            "COMPLETED",
                            "CANCELLED",
                            "REJECTED",
                            "NO_SHOW"
                        ]
                    }
                }
            }
        ],

        transaction,
        lock: true
    });
}

// Xóa mềm dịch vụ theo cấu hình paranoid của Model Service.
export function softDeleteService(
    item,
    transaction
) {
    return item.destroy({
        transaction
    });
}

// Lấy loại dịch vụ trước khi xử lý và lưu hình ảnh.
export function findServiceForImage(id) {
    return Service.findByPk(id, {
        attributes: [
            "id",
            "serviceType"
        ]
    });
}

// Chỉ cập nhật đường dẫn hình ảnh của dịch vụ.
export function updateServiceImage(
    item,
    image,
    transaction
) {
    return item.update(
        {
            image
        },
        {
            fields: ["image"],
            transaction
        }
    );
}

// Chỉ tìm ảnh đang được dịch vụ và danh mục hoạt động sử dụng.
export function findPublicServiceImage(
    serviceType,
    image
) {
    return Service.findOne({
        attributes: [
            "id",
            "image"
        ],

        where: {
            serviceType,
            image,
            status: SERVICE_STATUSES.ACTIVE
        },

        include: [
            {
                association: "category",

                attributes: [],

                required: true,

                where: {
                    status: SERVICE_CATEGORY_STATUSES.ACTIVE
                }
            }
        ]
    });
}