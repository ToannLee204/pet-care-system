import * as userRepository from "./user.repository.js";

import { AppError } from "../../errors/app.error.js";
import { HTTP_STATUS } from "../../constants/http-status.constant.js";
import {
    USER_ROLES,
    USER_STATUSES,
} from "../../constants/user.constant.js";

import {
    getPaginationOptions,
    buildPagination,
} from "../../utils/pagination.util.js";

import { sequelize } from "../../models/index.js";

// Lấy danh sách tài khoản
export async function getUsers(query) {
    const { search, role, status } = query;

    const { limit, offset } = getPaginationOptions(query);

    const { rows, count } = await userRepository.findUsers({
        search,
        role,
        status,
        limit,
        offset,
    });

    return {
        data: rows,
        pagination: buildPagination(query, count),
    };
}

// Lấy chi tiết tài khoản
export async function getUserById(id) {
    const account = await userRepository.findUserById(id);

    if (!account) {
        throw new AppError(
            "Tài khoản không tồn tại",
            HTTP_STATUS.NOT_FOUND
        );
    }

    const {
        customer,
        employee,
        ...user
    } = account.get({ plain: true });

    let profile = null;

    switch (user.role) {
        case USER_ROLES.CUSTOMER:
            profile = customer ?? null;
            break;

        case USER_ROLES.STAFF:
            profile = employee ?? null;
            break;

        default:
            profile = null;
    }

    return {
        user,
        profile,
    };
}

// Khóa hoặc mở khóa tài khoản
export async function changeUserStatus(adminId, id, status) {
    // Không cho phép Admin tự khóa tài khoản
    if (adminId === id && status === USER_STATUSES.LOCKED) {
        throw new AppError(
            "Bạn không thể tự khóa tài khoản của mình",
            HTTP_STATUS.FORBIDDEN
        );
    }

    return sequelize.transaction(async (transaction) => {
        const user = await userRepository.findUserForStatusUpdate(
            id,
            transaction
        );

        // Kiểm tra tài khoản tồn tại
        if (!user) {
            throw new AppError(
                "Tài khoản không tồn tại",
                HTTP_STATUS.NOT_FOUND
            );
        }

        // Chỉ cập nhật khi trạng thái thay đổi
        if (user.status !== status) {
            await userRepository.updateUserStatus(
                user,
                status,
                transaction
            );
        }

        return {
            id: user.id,
            status: user.status,
        };
    });
}