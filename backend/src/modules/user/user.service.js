import * as userRepository from "./user.repository.js";

import { AppError } from "../../errors/app.error.js";
import { HTTP_STATUS } from "../../constants/http-status.constant.js";
import {
    USER_ROLES,
    USER_STATUSES,
} from "../../constants/user.constant.js";

import {
    EMPLOYEE_STATUSES,
} from "../../constants/employee.constant.js";

import {
    getPaginationOptions,
    buildPagination,
} from "../../utils/pagination.util.js";

import { sequelize } from "../../models/index.js";

import {
    saveImage,
    deleteImage,
} from "../../utils/image.util.js";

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
        // Kiểm tra hồ sơ nhân viên khi Admin yêu cầu mở khóa tài khoản
        const profileForUnlock = status === USER_STATUSES.ACTIVE
            ? await userRepository.findEmployeeForUnlock(id, transaction)
            : null;
        const user = await userRepository.findUserForUpdate(
            id,
            transaction
        );

        // Kiểm tra tài khoản tồn tại
        // Không cho phép mở khóa tài khoản nhân viên đã nghỉ việc
        if (
            status === USER_STATUSES.ACTIVE &&
            user.role === USER_ROLES.STAFF &&
            profileForUnlock?.status !== EMPLOYEE_STATUSES.ACTIVE
        ) {
            throw new AppError(
                "Chỉ được mở khóa khi nhân viên có hồ sơ đang làm việc",
                HTTP_STATUS.CONFLICT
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

// Cập nhật thông tin tài khoản cá nhân
export async function updateMe(userId, { displayName }) {
    return sequelize.transaction(async (transaction) => {
        const user = await userRepository.findUserForUpdate(
            userId,
            transaction
        );

        // Kiểm tra tài khoản tồn tại
        if (!user) {
            throw new AppError(
                "Tài khoản không tồn tại",
                HTTP_STATUS.UNAUTHORIZED
            );
        }

        // Kiểm tra trạng thái tài khoản
        if (user.status !== USER_STATUSES.ACTIVE) {
            throw new AppError(
                "Tài khoản đã bị khóa",
                HTTP_STATUS.FORBIDDEN
            );
        }

        // Chỉ cập nhật khi tên hiển thị thay đổi
        if (user.displayName !== displayName) {
            await userRepository.updateDisplayName(
                user,
                displayName,
                transaction
            );
        }

        return {
            id: user.id,
            displayName: user.displayName,
        };
    });
}

// Dọn dẹp ảnh đại diện không còn sử dụng
async function cleanupAvatar(avatar) {
    if (!avatar) {
        return;
    }

    try {
        await deleteImage("avatars", avatar);
    } catch (error) {
        console.warn(
            "Không thể xóa ảnh đại diện",
            avatar,
            error.code
        );
    }
}

// Cập nhật ảnh đại diện cá nhân
export async function updateMyAvatar(userId, buffer) {
    // Lưu ảnh mới
    const newAvatar = await saveImage("avatars", buffer);

    let oldAvatar;
    let updateFinished = false;

    try {
        oldAvatar = await sequelize.transaction(async (transaction) => {
            const user = await userRepository.findUserForUpdate(
                userId,
                transaction
            );

            // Kiểm tra tài khoản tồn tại
            if (!user) {
                throw new AppError(
                    "Tài khoản không tồn tại",
                    HTTP_STATUS.UNAUTHORIZED
                );
            }

            // Kiểm tra trạng thái tài khoản
            if (user.status !== USER_STATUSES.ACTIVE) {
                throw new AppError(
                    "Tài khoản đã bị khóa",
                    HTTP_STATUS.FORBIDDEN
                );
            }

            // Lưu lại đường dẫn ảnh cũ
            const previous = user.avatar;

            // Cập nhật đường dẫn ảnh mới
            await userRepository.updateAvatar(
                user,
                newAvatar,
                transaction
            );

            updateFinished = true;

            return previous;
        });
    } catch (error) {
        // Xóa ảnh mới nếu chưa cập nhật thành công
        if (!updateFinished) {
            await cleanupAvatar(newAvatar);
        } else {
            // Giữ ảnh nếu chưa xác định được kết quả commit
            console.warn(
                "Cần kiểm tra kết quả commit ảnh đại diện",
                userId,
                newAvatar
            );
        }

        throw error;
    }

    // Xóa ảnh cũ sau khi transaction thành công
    await cleanupAvatar(oldAvatar);

    return {
        id: userId,
        avatar: newAvatar,
    };
}

// Xóa ảnh đại diện cá nhân
export async function deleteMyAvatar(userId) {
    const oldAvatar = await sequelize.transaction(async (transaction) => {
        const user = await userRepository.findUserForUpdate(
            userId,
            transaction
        );

        // Kiểm tra tài khoản tồn tại
        if (!user) {
            throw new AppError(
                "Tài khoản không tồn tại",
                HTTP_STATUS.UNAUTHORIZED
            );
        }

        // Kiểm tra trạng thái tài khoản
        if (user.status !== USER_STATUSES.ACTIVE) {
            throw new AppError(
                "Tài khoản đã bị khóa",
                HTTP_STATUS.FORBIDDEN
            );
        }

        // Lưu lại đường dẫn ảnh cũ
        const previous = user.avatar;

        // Cập nhật avatar về NULL
        if (previous) {
            await userRepository.updateAvatar(
                user,
                null,
                transaction
            );
        }

        return previous;
    });

    // Xóa file ảnh sau khi transaction thành công
    await cleanupAvatar(oldAvatar);

    return {
        id: userId,
        avatar: null,
    };
}