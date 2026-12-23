import Sequelize from "sequelize";

import { sequelize } from "../../models/index.js";

import * as authRepository from "./auth.repository.js";

import { hashPassword } from "../../utils/password.util.js";

import { AppError } from "../../errors/app.error.js";

import { HTTP_STATUS } from "../../constants/http-status.constant.js";

import {
    USER_ROLES,
    USER_STATUSES,
} from "../../constants/user.constant.js";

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