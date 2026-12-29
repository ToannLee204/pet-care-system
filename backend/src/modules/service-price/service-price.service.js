import { Transaction } from "sequelize";

import { sequelize } from "../../models/index.js";

import { AppError } from "../../errors/app.error.js";

import {
    HTTP_STATUS,
} from "../../constants/http-status.constant.js";

import {
    PET_TYPE_STATUSES,
} from "../../constants/pet-type.constant.js";

import {
    SERVICE_PRICE_STATUSES,
} from "../../constants/service-price.constant.js";

import {
    getPaginationOptions,
    buildPagination,
} from "../../utils/pagination.util.js";

import {
    findServiceForUpdate,
} from "../service/service.repository.js";

import * as repo from "./service-price.repository.js";

// Cấu hình transaction cho các thao tác ghi bảng giá
const txOptions = {
    isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED,
};

// Kiểm tra sự tồn tại của bản ghi
function requireRow(row, label) {
    if (!row) {
        throw new AppError(
            `Không tìm thấy ${label}`,
            HTTP_STATUS.NOT_FOUND
        );
    }

    return row;
}

// Kiểm tra loại thú cưng tồn tại và đang hoạt động
async function checkPetType(id, transaction) {
    const type = requireRow(
        await repo.lockPetType(id, transaction),
        "loại thú cưng"
    );

    if (type.status !== PET_TYPE_STATUSES.ACTIVE) {
        throw new AppError(
            "Loại thú cưng đã ngừng hoạt động",
            HTTP_STATUS.CONFLICT
        );
    }
}

// Kiểm tra tính hợp lệ và chồng lấn của khoảng cân nặng
async function checkRange(data, excludeId, transaction) {
    // MySQL có thể trả DECIMAL dưới dạng chuỗi
    const minWeight = Number(data.minWeight);

    const maxWeight =
        data.maxWeight === null
            ? null
            : Number(data.maxWeight);

    // Kiểm tra cận trên và cận dưới sau khi ghép dữ liệu
    if (maxWeight !== null && maxWeight <= minWeight) {
        throw new AppError(
            "Cân nặng tối đa phải lớn hơn cân nặng tối thiểu",
            HTTP_STATUS.UNPROCESSABLE_ENTITY
        );
    }

    // Tìm mức giá khác có khoảng cân nặng giao nhau
    const conflict = await repo.findOverlap(
        {
            ...data,
            minWeight,
            maxWeight,
        },
        excludeId,
        transaction
    );

    if (conflict) {
        throw new AppError(
            `Khoảng cân nặng chồng lên mức giá #${conflict.id}`,
            HTTP_STATUS.CONFLICT
        );
    }
}

// SP01 - Tạo mức giá cho dịch vụ
export function createPrice(serviceId, body) {
    return sequelize.transaction(
        txOptions,
        async (transaction) => {
            // Khóa dịch vụ cha trước khi kiểm tra bảng giá
            requireRow(
                await findServiceForUpdate(
                    serviceId,
                    transaction
                ),
                "dịch vụ"
            );

            // Kiểm tra loại thú cưng
            await checkPetType(
                body.petTypeId,
                transaction
            );

            // Thiết lập dữ liệu tạo mới
            const data = {
                ...body,

                serviceId,

                status: SERVICE_PRICE_STATUSES.ACTIVE,
            };

            // Kiểm tra khoảng cân nặng
            await checkRange(
                data,
                undefined,
                transaction
            );

            // Lưu mức giá
            return repo.insertPrice(
                data,
                transaction
            );
        }
    );
}

// SP02 - Lấy danh sách mức giá của dịch vụ
export async function listPrices(serviceId, query) {
    // Phân biệt dịch vụ không tồn tại và dịch vụ chưa có giá
    requireRow(
        await repo.findService(serviceId),
        "dịch vụ"
    );

    const options = getPaginationOptions(query);

    const { rows, count } = await repo.listPrices(
        serviceId,
        query,
        options
    );

    return {
        data: rows,

        pagination: buildPagination(query, count),
    };
}

// SP03 - Lấy chi tiết mức giá
export async function getPrice(id) {
    return requireRow(
        await repo.findPrice(id),
        "mức giá"
    );
}

// SP04 và SP05 - Cập nhật thông tin hoặc trạng thái mức giá
export async function updatePrice(id, changes) {
    // Xác định dịch vụ cha trước khi bắt đầu khóa
    const { serviceId } = await getPrice(id);

    return sequelize.transaction(
        txOptions,
        async (transaction) => {
            // Luôn khóa dịch vụ cha trước mức giá
            requireRow(
                await findServiceForUpdate(
                    serviceId,
                    transaction
                ),
                "dịch vụ"
            );

            // Đọc lại bản ghi mới nhất sau khi đã khóa
            const row = requireRow(
                await repo.lockPrice(
                    id,
                    serviceId,
                    transaction
                ),
                "mức giá"
            );

            // Giữ nguyên nếu trạng thái được yêu cầu đã đúng
            if (changes.status === row.status) {
                return row;
            }

            // Cho phép ngừng áp dụng mức giá hiện tại
            if (
                changes.status ===
                SERVICE_PRICE_STATUSES.INACTIVE
            ) {
                return repo.savePrice(
                    row,
                    changes,
                    transaction
                );
            }

            // Ghép thông tin cũ với dữ liệu cập nhật
            const next = {
                ...row.get({ plain: true }),

                ...changes,
            };

            // Kiểm tra loại thú cưng khi đổi loại hoặc kích hoạt lại
            if (
                next.petTypeId !== row.petTypeId ||
                changes.status === SERVICE_PRICE_STATUSES.ACTIVE
            ) {
                await checkPetType(
                    next.petTypeId,
                    transaction
                );
            }

            // Kiểm tra khoảng cân nặng sau khi cập nhật
            await checkRange(
                next,
                id,
                transaction
            );

            // Lưu những trường thực sự được gửi lên
            return repo.savePrice(
                row,
                changes,
                transaction
            );
        }
    );
}