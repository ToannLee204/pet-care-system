import {
    sequelize
} from "../../models/index.js";

import {
    getPaginationOptions,
    buildPagination
} from "../../utils/pagination.util.js";

import {
    AppError
} from "../../errors/app.error.js";

import {
    HTTP_STATUS
} from "../../constants/http-status.constant.js";

import {
    SERVICE_CATEGORY_STATUSES
} from "../../constants/service-category.constant.js";

import * as categoryRepository
    from "../service-category/service-category.repository.js";

import * as serviceRepository
    from "./service.repository.js";

// Khóa danh mục cha và kiểm tra điều kiện sử dụng.
async function requireActiveCategory(
    categoryId,
    transaction
) {
    // Tìm và khóa danh mục trong transaction hiện tại.
    const category = await categoryRepository.findCategoryById(
        categoryId,
        transaction
    );

    // Từ chối danh mục không tồn tại hoặc đã xóa mềm.
    if (!category) {
        throw new AppError(
            "Không tìm thấy danh mục dịch vụ",
            HTTP_STATUS.NOT_FOUND
        );
    }

    // Từ chối danh mục đang ngừng hoạt động.
    if (
        category.status !== SERVICE_CATEGORY_STATUSES.ACTIVE
    ) {
        throw new AppError(
            "Danh mục dịch vụ đã ngừng hoạt động",
            HTTP_STATUS.CONFLICT
        );
    }

    return category;
}

// Tạo dịch vụ đơn và chỉ trả kết quả sau khi commit thành công.
export function createService(body) {
    return sequelize.transaction(async transaction => {

        // Kiểm tra và khóa danh mục trước khi thêm dịch vụ.
        await requireActiveCategory(
            body.categoryId,
            transaction
        );

        // Tạo dịch vụ đơn trong cùng transaction.
        return serviceRepository.createSingleService(
            body,
            transaction
        );
    });
}

// Lấy danh sách dịch vụ và tính số trang sau khi lọc.
export async function getServices(query) {
    // Tính limit và offset từ thông tin phân trang.
    const options = getPaginationOptions(query);

    // Truy vấn danh sách và tổng số dịch vụ phù hợp.
    const {
        rows,
        count
    } = await serviceRepository.findServices(
        query,
        options
    );

    return {
        data: rows,
        pagination: buildPagination(
            query,
            count
        )
    };
}

// Lấy thông tin chi tiết của một dịch vụ hoặc combo.
export async function getServiceById(id) {
    const item = await serviceRepository.findServiceById(
        id
    );

    // Từ chối dịch vụ không tồn tại hoặc đã bị xóa mềm.
    if (!item) {
        throw new AppError(
            "Không tìm thấy dịch vụ",
            HTTP_STATUS.NOT_FOUND
        );
    }

    return item;
}