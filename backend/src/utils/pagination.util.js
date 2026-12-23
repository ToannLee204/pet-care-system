/**
 * Tạo tham số phân trang cho Sequelize
 */
export function getPaginationOptions({ page, limit }) {
    return {
        limit,
        offset: (page - 1) * limit,
    };
}

/**
 * Tạo thông tin phân trang trả về cho Frontend
 */
export function buildPagination({ page, limit }, totalItems) {
    if (!Number.isSafeInteger(totalItems) || totalItems < 0) {
        throw new TypeError(
            "totalItems phải là số nguyên không âm trong phạm vi an toàn"
        );
    }

    return {
        page,
        limit,
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
    };
}