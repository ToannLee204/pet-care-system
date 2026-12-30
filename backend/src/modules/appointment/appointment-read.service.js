import { Transaction } from "sequelize";

import {
    sequelize,
} from "../../models/index.js";

import {
    USER_ROLES,
} from "../../constants/user.constant.js";

import {
    AppError,
} from "../../errors/app.error.js";

import {
    getPaginationOptions,
    buildPagination,
} from "../../utils/pagination.util.js";

import * as repo from "./appointment-read.repository.js";

// Xác định phạm vi truy cập dựa trên tài khoản đăng nhập.
function getScope(user) {
    if (
        !Number.isSafeInteger(user?.id) ||
        user.id <= 0
    ) {
        throw new AppError(
            "Tài khoản không hợp lệ",
            401
        );
    }

    switch (user.role) {
        case USER_ROLES.ADMIN:
            return {
                admin: true,
            };

        case USER_ROLES.CUSTOMER:
            return {
                customerUserId: user.id,
            };

        case USER_ROLES.STAFF:
            return {
                employeeUserId: user.id,
            };

        default:
            throw new AppError(
                "Bạn không có quyền xem lịch hẹn",
                403
            );
    }
}

// Đảm bảo dữ liệu nhất quán giữa các truy vấn trong cùng một lần đọc.
function readTransaction(callback) {
    return sequelize.transaction(
        {
            isolationLevel:
                Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
        },
        callback
    );
}

// Lấy danh sách lịch hẹn theo quyền và phân trang.
export async function listAppointments(user, query) {
    const scope = getScope(user);

    const page = getPaginationOptions(query);

    const { rows, count } = await readTransaction(
        (tx) => repo.findPage(
            scope,
            query,
            page,
            tx
        )
    );

    return {
        data: rows,

        pagination: buildPagination(
            query,
            count
        ),
    };
}

// Lấy chi tiết lịch hẹn trong phạm vi được phép.
export async function getAppointmentById(user, id) {
    const scope = getScope(user);

    const appointment = await readTransaction(
        (tx) => repo.findDetail(
            scope,
            id,
            tx
        )
    );

    // Không tiết lộ sự tồn tại của lịch thuộc người khác.
    if (!appointment) {
        throw new AppError(
            "Không tìm thấy lịch hẹn",
            404
        );
    }

    return appointment;
}