import {
    Op,
    col,
    fn,
    where
} from "sequelize";

import {
    ServiceCategory,
    Service
} from "../../models/index.js";

import {
    SERVICE_CATEGORY_STATUSES
} from "../../constants/service-category.constant.js";

// Tạo danh mục dịch vụ, sử dụng trạng thái mặc định của Model.
export function createCategory({ name, description }) {
    return ServiceCategory.create({
        name,
        description: description ?? null
    });
}

// Lấy danh sách danh mục, tìm kiếm, lọc và phân trang.
export function findCategories(
    { search, status },
    { limit, offset }
) {
    const filters = {};

    // Lọc theo trạng thái hoạt động.
    if (status) {
        filters.status = status;
    }

    // Tìm kiếm theo tên, xử lý cả từ khóa chứa ký tự % và _.
    if (search) {
        filters[Op.and] = where(
            fn(
                "INSTR",
                col("name"),
                search
            ),
            Op.gt,
            0
        );
    }

    // Sắp xếp danh mục được tạo gần nhất lên đầu.
    return ServiceCategory.findAndCountAll({
        where: filters,

        order: [
            ["id", "DESC"]
        ],

        limit,
        offset
    });
}

// Tìm danh mục theo ID và khóa bản ghi khi cập nhật.
export function findCategoryById(id, transaction) {
    const options = transaction
        ? {
            transaction,
            lock: true
        }
        : {};

    return ServiceCategory.findByPk(id, options);
}

// Cập nhật các trường được phép của danh mục dịch vụ.
export function updateCategory(
    category,
    changes,
    transaction
) {
    return category.update(changes, {
        fields: [
            "name",
            "description"
        ],
        transaction
    });
}

// Chỉ cập nhật trạng thái hoạt động của danh mục.
export function updateCategoryStatus(
    category,
    status,
    transaction
) {
    return category.update(
        {
            status
        },
        {
            fields: ["status"],
            transaction
        }
    );
}

// Chỉ cập nhật đường dẫn ảnh do hệ thống tạo.
export function updateCategoryImage(
    category,
    image,
    transaction
) {
    return category.update(
        {
            image
        },
        {
            fields: ["image"],
            transaction
        }
    );
}

// Tìm một dịch vụ hoặc combo chưa xóa mềm thuộc danh mục.
export function findLinkedService(
    categoryId,
    transaction
) {
    return Service.findOne({
        attributes: ["id"],

        where: {
            categoryId
        },

        transaction,
        lock: true
    });
}

// Xóa mềm danh mục theo cấu hình paranoid của Model.
export function softDeleteCategory(
    category,
    transaction
) {
    return category.destroy({
        transaction
    });
}

// Tìm danh mục đang hoạt động và đang sử dụng ảnh được yêu cầu.
export function findPublicCategoryByImage(image) {
    return ServiceCategory.findOne({
        attributes: ["id"],

        where: {
            image,
            status: SERVICE_CATEGORY_STATUSES.ACTIVE
        }
    });
}