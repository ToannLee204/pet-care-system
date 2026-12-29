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
    SERVICE_TYPES,
    SERVICE_STATUSES
} from "../../constants/service.constant.js";

import {
    SERVICE_CATEGORY_STATUSES
} from "../../constants/service-category.constant.js";

import * as repository
    from "./combo-service.repository.js";

import * as serviceRepository
    from "../service/service.repository.js";

    // Kiểm tra danh mục và dịch vụ trong giao dịch tạo hoặc sửa combo.
async function lockSelection(
    {
        comboId,
        categoryId,
        serviceIds
    },
    transaction
) {
    // Không cho phép combo chứa chính nó.
    if (serviceIds.includes(comboId)) {
        throw new AppError(
            "Combo không thể chứa chính nó",
            HTTP_STATUS.UNPROCESSABLE_ENTITY
        );
    }

    // Khi chỉnh sửa, đưa cả ID combo cha vào danh sách cần khóa.
    const ids = comboId
        ? [comboId, ...serviceIds]
        : serviceIds;

    // Đọc trước các dịch vụ để xác định danh mục liên quan.
    const before = await repository.findServicesByIds(
        ids,
        transaction
    );

    // Loại bỏ các ID danh mục trùng nhau.
    const categoryIds = new Set(
        before.map(item => item.categoryId)
    );

    // Bổ sung danh mục của combo mới khi thực hiện tạo combo.
    if (categoryId) {
        categoryIds.add(categoryId);
    }

    // Khóa các danh mục trước khi khóa dịch vụ.
    const categories = await repository.lockCategories(
        [...categoryIds],
        transaction
    );

    // Tạo Map để tra cứu trạng thái danh mục theo ID.
    const byCategory = new Map(
        categories.map(category => [
            category.id,
            category.status
        ])
    );

    // Đọc lại và khóa các dịch vụ trước khi kiểm tra nghiệp vụ.
    const current = await repository.findServicesByIds(
        ids,
        transaction,
        true
    );

    // Tạo Map để tra cứu dịch vụ theo ID.
    const byId = new Map(
        current.map(item => [
            item.id,
            item
        ])
    );

    // Kiểm tra combo đích khi thực hiện cập nhật thành phần.
    if (comboId) {
        const parent = byId.get(comboId);

        if (!parent) {
            throw new AppError(
                "Không tìm thấy combo",
                HTTP_STATUS.NOT_FOUND
            );
        }

        if (parent.serviceType !== SERVICE_TYPES.COMBO) {
            throw new AppError(
                "Dịch vụ này không phải combo",
                HTTP_STATUS.CONFLICT
            );
        }
    } else {

        // Kiểm tra danh mục cha khi thực hiện tạo combo mới.
        if (!byCategory.has(categoryId)) {
            throw new AppError(
                "Không tìm thấy danh mục combo",
                HTTP_STATUS.NOT_FOUND
            );
        }

        if (
            byCategory.get(categoryId) !==
            SERVICE_CATEGORY_STATUSES.ACTIVE
        ) {
            throw new AppError(
                "Danh mục combo đã ngừng hoạt động",
                HTTP_STATUS.CONFLICT
            );
        }
    }

    // Kiểm tra từng dịch vụ thành phần của combo.
    for (const id of serviceIds) {
        const item = byId.get(id);

        // Dịch vụ phải tồn tại và chưa xóa mềm.
        if (!item) {
            throw new AppError(
                `Không tìm thấy dịch vụ ID ${id}`,
                HTTP_STATUS.NOT_FOUND
            );
        }

        // Chỉ cho phép dịch vụ đơn làm thành phần.
        if (item.serviceType !== SERVICE_TYPES.SINGLE) {
            throw new AppError(
                "Không cho phép combo lồng combo",
                HTTP_STATUS.CONFLICT
            );
        }

        // Dịch vụ và danh mục của nó phải đang hoạt động.
        if (
            item.status !== SERVICE_STATUSES.ACTIVE ||
            byCategory.get(item.categoryId) !==
                SERVICE_CATEGORY_STATUSES.ACTIVE
        ) {
            throw new AppError(
                `Dịch vụ ID ${id} hoặc danh mục không khả dụng`,
                HTTP_STATUS.CONFLICT
            );
        }
    }
}

// Tạo combo và toàn bộ liên kết thành phần trong cùng transaction.
export function createCombo(body) {
    return sequelize.transaction(async transaction => {

        // Kiểm tra và khóa danh mục cùng các dịch vụ thành phần.
        await lockSelection(
            body,
            transaction
        );

        // Tạo bản ghi COMBO trong bảng services.
        const combo = await repository.createCombo(
            body,
            transaction
        );

        // Tạo các liên kết trong bảng combo_services.
        await repository.addLinks(
            combo.id,
            body.serviceIds,
            transaction
        );

        // Trả thông tin combo vừa tạo và danh sách ID thành phần.
        return {
            ...combo.toJSON(),
            serviceIds: body.serviceIds
        };
    });
}

// Thay thế danh sách thành phần và giữ nguyên các liên kết không thay đổi.
export function replaceComboComponents(
    comboId,
    serviceIds
) {
    return sequelize.transaction(async transaction => {

        // Kiểm tra combo cha và danh sách thành phần mới.
        await lockSelection(
            {
                comboId,
                serviceIds
            },
            transaction
        );

        // Đọc và khóa các liên kết hiện tại của combo.
        const links = await repository.findLinks(
            comboId,
            transaction
        );

        // Xác định tập hợp ID thành phần cũ.
        const oldIds = new Set(
            links.map(link => link.serviceId)
        );

        // Xác định tập hợp ID thành phần mới.
        const newIds = new Set(serviceIds);

        // Xác định các dịch vụ cần thêm.
        const added = serviceIds.filter(
            id => !oldIds.has(id)
        );

        // Xác định các dịch vụ cần gỡ.
        const removed = [...oldIds].filter(
            id => !newIds.has(id)
        );

        const result = {
            id: comboId,
            serviceIds
        };

        // Không ghi dữ liệu nếu danh sách thành phần không thay đổi.
        if (!added.length && !removed.length) {
            return result;
        }

        // Kiểm tra combo có lịch hẹn chưa kết thúc hay không.
        const open =
            await serviceRepository.findOpenServiceAppointment(
                comboId,
                transaction
            );

        if (open) {
            throw new AppError(
                "Combo có lịch hẹn chưa kết thúc",
                HTTP_STATUS.CONFLICT
            );
        }

        // Gỡ các thành phần không còn trong danh sách mới.
        if (removed.length) {
            await repository.removeLinks(
                comboId,
                removed,
                transaction
            );
        }

        // Thêm các dịch vụ thành phần mới.
        if (added.length) {
            await repository.addLinks(
                comboId,
                added,
                transaction
            );
        }

        return result;
    });
}