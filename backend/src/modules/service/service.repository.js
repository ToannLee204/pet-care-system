import {
    Service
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