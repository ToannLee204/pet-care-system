import {
    sequelize
} from "../../models/index.js";

import {
    AppError
} from "../../errors/app.error.js";

import {
    HTTP_STATUS
} from "../../constants/http-status.constant.js";

import {
    getPaginationOptions,
    buildPagination
} from "../../utils/pagination.util.js";

import * as repository from "./service-category.repository.js";

// Lấy danh mục còn tồn tại hoặc trả về lỗi 404.
async function requireCategory(id, transaction) {
    const category = await repository.findCategoryById(
        id,
        transaction
    );

    // Từ chối nếu danh mục không tồn tại hoặc đã xóa mềm.
    if (!category) {
        throw new AppError(
            "Không tìm thấy danh mục dịch vụ",
            HTTP_STATUS.NOT_FOUND
        );
    }

    return category;
}

// Tạo danh mục dịch vụ.
// Middleware lỗi chung chuyển lỗi UNIQUE thành HTTP 409.
export function createServiceCategory(body) {
    return repository.createCategory(body);
}

// Lấy danh sách danh mục và xây dựng thông tin phân trang.
export async function getServiceCategories(query) {
    const options = getPaginationOptions(query);

    const {
        rows,
        count
    } = await repository.findCategories(
        query,
        options
    );

    return {
        data: rows,
        pagination: buildPagination(query, count)
    };
}

// Lấy thông tin chi tiết của một danh mục.
export function getServiceCategoryById(id) {
    return requireCategory(id);
}

// Cập nhật danh mục dịch vụ trong transaction.
export function updateServiceCategory(id, body) {
    return sequelize.transaction(async transaction => {

        // Kiểm tra sự tồn tại và khóa danh mục cần cập nhật.
        const category = await requireCategory(
            id,
            transaction
        );

        // Cập nhật các trường đã được validation.
        return repository.updateCategory(
            category,
            body,
            transaction
        );
    });
}