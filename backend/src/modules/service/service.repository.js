import {
    Service
} from "../../models/index.js";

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