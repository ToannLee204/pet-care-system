import { Transaction } from "sequelize";

import {
    sequelize,
} from "../../models/index.js";

import {
    AppError,
} from "../../errors/app.error.js";

import {
    HTTP_STATUS,
} from "../../constants/http-status.constant.js";

import {
    SERVICE_TYPES,
} from "../../constants/service.constant.js";

import {
    getPaginationOptions,
    buildPagination,
} from "../../utils/pagination.util.js";

import * as repo from "./public.repository.js";

// Đảm bảo các truy vấn trong cùng request đọc nhất quán dữ liệu
function read(work) {
    return sequelize.transaction(
        {
            isolationLevel:
                Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
        },
        work
    );
}

// Xử lý phân trang cho các API danh sách công khai
async function list(
    fetchRows,
    query,
    transaction
) {
    const params = {
        ...query,

        ...getPaginationOptions(query),
    };

    const { rows, count } = await fetchRows(
        params,
        transaction
    );

    return {
        data: rows,

        pagination: buildPagination(
            query,
            count
        ),
    };
}

// Kiểm tra dịch vụ có được phép hiển thị công khai hay không
async function requirePublic(id, transaction) {
    const row = await repo.findPublicService(
        id,
        transaction
    );

    // Dịch vụ bị ẩn và dịch vụ không tồn tại cùng trả về 404
    if (!row) {
        throw new AppError(
            "Không tìm thấy dịch vụ",
            HTTP_STATUS.NOT_FOUND
        );
    }

    return row;
}

// PU01 - Lấy danh mục dịch vụ công khai
export function categories(query) {
    return read(
        (transaction) =>
            list(
                repo.categories,
                query,
                transaction
            )
    );
}

// PU02 - Lấy danh sách dịch vụ công khai
export function services(query) {
    return read(
        (transaction) =>
            list(
                repo.services,
                query,
                transaction
            )
    );
}

// PU03 - Lấy chi tiết dịch vụ và thành phần combo
export function detail(id) {
    return read(async (transaction) => {
        // Kiểm tra dịch vụ đủ điều kiện hiển thị
        const row = await requirePublic(
            id,
            transaction
        );

        // Chỉ lấy dịch vụ thành phần khi đây là combo
        const components =
            row.serviceType === SERVICE_TYPES.COMBO
                ? await repo.components(
                    id,
                    transaction
                )
                : [];

        return {
            ...row,

            components,
        };
    });
}

// PU04 - Lấy bảng giá của dịch vụ công khai
export function prices(id, query) {
    return read(async (transaction) => {
        // Kiểm tra dịch vụ trước khi cho phép xem bảng giá
        await requirePublic(
            id,
            transaction
        );

        return list(
            repo.prices,

            {
                ...query,

                id,
            },

            transaction
        );
    });
}