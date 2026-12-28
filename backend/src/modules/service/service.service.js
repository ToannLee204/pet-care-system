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

// Kiểm tra sự tồn tại và giữ khóa dịch vụ đến khi kết thúc transaction.
async function lockService(
    id,
    transaction
) {
    const item = await serviceRepository.findServiceForUpdate(
        id,
        transaction
    );

    // Từ chối dịch vụ không tồn tại hoặc đã xóa mềm.
    if (!item) {
        throw new AppError(
            "Không tìm thấy dịch vụ",
            HTTP_STATUS.NOT_FOUND
        );
    }

    return item;
}

// Cập nhật thông tin dịch vụ trong transaction.
export function updateService(
    id,
    body
) {
    return sequelize.transaction(async transaction => {

        // Khóa danh mục đích trước dịch vụ nếu có gửi categoryId.
        const target = body.categoryId === undefined
            ? null
            : await categoryRepository.findCategoryById(
                body.categoryId,
                transaction
            );

        // Kiểm tra và khóa dịch vụ cần cập nhật.
        const item = await lockService(
            id,
            transaction
        );

        // Chỉ kiểm tra điều kiện chuyển khi thực sự đổi danh mục.
        if (
            body.categoryId !== undefined &&
            body.categoryId !== item.categoryId
        ) {
            // Danh mục đích phải tồn tại và chưa xóa mềm.
            if (!target) {
                throw new AppError(
                    "Không tìm thấy danh mục dịch vụ",
                    HTTP_STATUS.NOT_FOUND
                );
            }

            // Không cho phép chuyển sang danh mục ngừng hoạt động.
            if (
                target.status !== SERVICE_CATEGORY_STATUSES.ACTIVE
            ) {
                throw new AppError(
                    "Danh mục đích đã ngừng hoạt động",
                    HTTP_STATUS.CONFLICT
                );
            }
        }

        // Cập nhật các trường hợp lệ trong cùng transaction.
        return serviceRepository.updateService(
            item,
            body,
            transaction
        );
    });
}

// Thay đổi trạng thái hoạt động của dịch vụ.
export function changeServiceStatus(
    id,
    status
) {
    return sequelize.transaction(async transaction => {

        // Kiểm tra sự tồn tại và khóa dịch vụ.
        const item = await lockService(
            id,
            transaction
        );

        // Chỉ cập nhật khi trạng thái có thay đổi.
        if (item.status !== status) {
            await serviceRepository.updateServiceStatus(
                item,
                status,
                transaction
            );
        }

        return {
            id: item.id,
            status: item.status
        };
    });
}

// Xóa mềm dịch vụ khi không còn liên kết cần bảo vệ.
export function deleteService(id) {
    return sequelize.transaction(async transaction => {

        // Kiểm tra sự tồn tại và khóa dịch vụ.
        const item = await lockService(
            id,
            transaction
        );

        // Kiểm tra dịch vụ có đang thuộc combo chưa xóa hay không.
        const parent = await serviceRepository.findParentCombo(
            id,
            transaction
        );

        if (parent) {
            throw new AppError(
                "Không thể xóa dịch vụ còn nằm trong combo",
                HTTP_STATUS.CONFLICT
            );
        }

        // Kiểm tra lịch hẹn chưa kết thúc có sử dụng dịch vụ.
        const detail =
            await serviceRepository.findOpenServiceAppointment(
                id,
                transaction
            );

        if (detail) {
            throw new AppError(
                "Không thể xóa dịch vụ có lịch hẹn chưa kết thúc",
                HTTP_STATUS.CONFLICT
            );
        }

        // Xóa mềm và giữ nguyên dữ liệu liên quan.
        await serviceRepository.softDeleteService(
            item,
            transaction
        );

        return {
            id: item.id
        };
    });
}