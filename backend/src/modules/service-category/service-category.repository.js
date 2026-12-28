import {
    Op,
    col,
    fn,
    where
} from "sequelize";

import {
    ServiceCategory
} from "../../models/index.js";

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