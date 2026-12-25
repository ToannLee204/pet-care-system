import Sequelize from "sequelize";

import { sequelize } from "../../models/index.js";

import * as authRepository from "./auth.repository.js";

import {
    hashPassword,
    verifyPassword,
} from "../../utils/password.util.js";

import { AppError } from "../../errors/app.error.js";

import { HTTP_STATUS } from "../../constants/http-status.constant.js";

import {
    USER_ROLES,
    USER_STATUSES,
} from "../../constants/user.constant.js";

import { generateAccessToken } from "../../utils/jwt.util.js";

import authConfig from "../../config/auth.js";

import {
    findActiveEmployeeByUserId,
} from "./auth.repository.js";
/**
 * Đăng ký tài khoản khách hàng
 */
export async function register({
    fullName,
    email,
    phone,
    password,
}) {
    // Băm mật khẩu
    const passwordHash = await hashPassword(password);

    try {
        return await sequelize.transaction(async (transaction) => {
            // Tạo tài khoản
            const user = await authRepository.createUser(
                {
                    email,
                    passwordHash,
                    displayName: fullName,
                    role: USER_ROLES.CUSTOMER,
                    status: USER_STATUSES.ACTIVE,
                },
                transaction
            );

            // Tạo hồ sơ khách hàng
            const customer = await authRepository.createCustomer(
                {
                    userId: user.id,
                    fullName,
                    phone,
                    email,
                },
                transaction
            );

            // Trả về thông tin đăng ký
            return {
                userId: user.id,
                customerId: customer.id,
                fullName: customer.fullName,
                email: user.email,
                role: user.role,
            };
        });
    } catch (error) {
        // Xử lý trùng email hoặc số điện thoại
        if (error instanceof Sequelize.UniqueConstraintError) {
            throw new AppError(
                "Không thể đăng ký với email hoặc số điện thoại này. Nếu đã có hồ sơ tại cửa hàng, vui lòng liên hệ để xác minh.",
                HTTP_STATUS.CONFLICT
            );
        }

        throw error;
    }
}

/**
 * Đăng nhập tài khoản
 */
// Xác thực thông tin đăng nhập và cấp Access Token
export async function login({ email, password }) {
    // Tìm tài khoản
    const user = await authRepository.findUserByEmail(email);

    let isValid = false;

    // Xác minh mật khẩu
    if (user) {
        isValid = await verifyPassword(
            password,
            user.passwordHash
        );
    } else {
        // Hạn chế chênh lệch thời gian phản hồi
        await hashPassword(password);
    }

    // Kiểm tra thông tin đăng nhập và điều kiện truy cập tài khoản
    if (!user || !isValid || !(await canAccessAccount(user))) {
        throw new AppError(
            "Không thể đăng nhập. Vui lòng kiểm tra email và mật khẩu.",
            HTTP_STATUS.UNAUTHORIZED
        );
    }

    // Tạo Access Token và trả về thông tin tài khoản
    return {
        accessToken: generateAccessToken(user.id),
        tokenType: "Bearer",
        expiresIn: authConfig.accessTokenExpiresIn,

        user: {
            id: user.id,
            email: user.email,
            displayName: user.displayName,
            role: user.role,
        },
    };
}

/**
 * Lấy thông tin tài khoản hiện tại
 */
export async function getCurrentUser({
    id,
    email,
    displayName,
    avatar,
    role,
    status,
}) {
    let profile = null;

    // Lấy hồ sơ khách hàng
    if (role === USER_ROLES.CUSTOMER) {
        profile = await authRepository.findCustomerByUserId(id);
    }

    // Lấy hồ sơ nhân viên
    else if (role === USER_ROLES.STAFF) {
        profile = await authRepository.findEmployeeByUserId(id);
    }

    return {
        user: {
            id,
            email,
            displayName,
            avatar,
            role,
            status,
        },
        profile,
    };
}


/**
 * Đổi mật khẩu tài khoản
 */
export async function changePassword(
    userId,
    { currentPassword, newPassword }
) {
    // Tìm tài khoản
    const user = await authRepository.findActiveUserWithPassword(
        userId
    );

    if (!user) {
        throw new AppError(
            "Tài khoản không khả dụng",
            HTTP_STATUS.FORBIDDEN
        );
    }

    // Kiểm tra mật khẩu hiện tại
    const isValid = await verifyPassword(
        currentPassword,
        user.passwordHash
    );

    if (!isValid) {
        throw new AppError(
            "Mật khẩu hiện tại không chính xác",
            HTTP_STATUS.UNPROCESSABLE_ENTITY,
            [
                {
                    field: "body.currentPassword",
                    message: "Mật khẩu hiện tại không chính xác",
                },
            ]
        );
    }

    // Băm mật khẩu mới
    const newHash = await hashPassword(newPassword);

    // Cập nhật mật khẩu
    const count = await authRepository.updatePassword(
        userId,
        user.passwordHash,
        newHash
    );

    if (count !== 1) {
        throw new AppError(
            "Tài khoản đã thay đổi. Vui lòng thử lại.",
            HTTP_STATUS.CONFLICT
        );
    }
}

// Kiểm tra điều kiện truy cập của tài khoản và hồ sơ nhân viên
export async function canAccessAccount(user) {
    // Từ chối tài khoản không tồn tại hoặc đã bị khóa
    if (!user || user.status !== USER_STATUSES.ACTIVE) {
        return false;
    }

    // Kiểm tra hồ sơ làm việc đối với tài khoản nhân viên
    if (user.role === USER_ROLES.STAFF) {
        const employee = await authRepository.findActiveEmployeeByUserId(
            user.id
        );

        return Boolean(employee);
    }

    // Cho phép tài khoản Admin và Customer đang hoạt động
    return (
        user.role === USER_ROLES.ADMIN ||
        user.role === USER_ROLES.CUSTOMER
    );
}