import {
    UniqueConstraintError
} from "sequelize";

import {
    AppError
} from "../../errors/app.error.js";

import {
    HTTP_STATUS
} from "../../constants/http-status.constant.js";

import {
    SHIFT_STATUSES
} from "../../constants/shift.constant.js";

import {
    getPaginationOptions,
    buildPagination
} from "../../utils/pagination.util.js";

import * as shiftRepository from "./shift.repository.js";

// Chuẩn hóa dữ liệu ca làm việc trước khi trả về cho client
function toShiftData(shift) {
    return {
        id: shift.id,
        name: shift.name,
        startTime: shift.startTime,
        endTime: shift.endTime,
        description: shift.description,
        status: shift.status,
        createdAt: shift.createdAt,
        updatedAt: shift.updatedAt
    };
}

// Tạo mới ca làm việc
export async function createShift({
    name,
    startTime,
    endTime,
    description
}) {
    try {
        // Tạo ca làm việc với trạng thái mặc định đang hoạt động
        const shift = await shiftRepository.createShift({
            name,
            startTime,
            endTime,
            description: description ?? null,
            status: SHIFT_STATUSES.ACTIVE
        });

        return toShiftData(shift);

    } catch (error) {
        // Xử lý trường hợp tên ca làm việc đã tồn tại
        // Bao gồm cả trường hợp nhiều yêu cầu tạo đồng thời
        if (error instanceof UniqueConstraintError) {
            throw new AppError(
                "Tên ca làm việc đã được sử dụng.",
                HTTP_STATUS.CONFLICT
            );
        }

        // Chuyển các lỗi khác đến middleware xử lý lỗi chung
        throw error;
    }
}

// Lấy danh sách ca làm việc có tìm kiếm và phân trang
export async function getShifts(query) {
    // Tính toán giới hạn và vị trí bắt đầu lấy dữ liệu
    const {
        limit,
        offset
    } = getPaginationOptions(query);

    // Truy vấn danh sách ca làm việc
    const {
        rows,
        count
    } = await shiftRepository.findShifts({
        search: query.search,
        status: query.status,
        limit,
        offset
    });

    // Trả về dữ liệu và thông tin phân trang
    return {
        data: rows.map(toShiftData),
        pagination: buildPagination(query, count)
    };
}

// Lấy thông tin chi tiết ca làm việc theo ID
export async function getShiftById(id) {
    // Tìm ca làm việc
    const shift = await shiftRepository.findShiftById(id);

    // Kiểm tra ca làm việc có tồn tại hay không
    if (!shift) {
        throw new AppError(
            "Không tìm thấy ca làm việc.",
            HTTP_STATUS.NOT_FOUND
        );
    }

    return toShiftData(shift);
}