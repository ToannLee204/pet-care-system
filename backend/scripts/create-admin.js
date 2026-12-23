import { Transaction } from "sequelize";
import { z } from "zod";

import { sequelize, User } from "../src/models/index.js";

import { hashPassword } from "../src/utils/password.util.js";

import {
    USER_ROLES,
    USER_STATUSES,
} from "../src/constants/user.constant.js";

// Kiểm tra dữ liệu tài khoản Admin
const adminSchema = z.object({
    email: z.string()
        .trim()
        .toLowerCase()
        .email("Email không hợp lệ")
        .max(255, "Email tối đa 255 ký tự"),

    password: z.string()
        .min(15, "Mật khẩu phải có ít nhất 15 ký tự")
        .max(128, "Mật khẩu tối đa 128 ký tự"),
});

/**
 * Khởi tạo tài khoản Admin
 */
async function createAdmin(email, password) {
    const passwordHash = await hashPassword(password);

    return sequelize.transaction(
        {
            isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE,
        },
        async (transaction) => {
            const options = {
                transaction,
                paranoid: false,
                attributes: ["id"],
            };

            // Kiểm tra tài khoản Admin đã tồn tại
            const admin = await User.findOne({
                ...options,
                where: {
                    role: USER_ROLES.ADMIN,
                },
            });

            if (admin) {
                return "Đã có bản ghi Admin. Không tạo thêm.";
            }

            // Kiểm tra email đã được sử dụng
            const existingUser = await User.findOne({
                ...options,
                where: { email },
            });

            if (existingUser) {
                return "Email đã được sử dụng. Không tạo Admin.";
            }

            // Tạo tài khoản Admin
            await User.create(
                {
                    email,
                    passwordHash,
                    displayName: "Quản trị viên",
                    role: USER_ROLES.ADMIN,
                    status: USER_STATUSES.ACTIVE,
                },
                {
                    transaction,
                    logging: false,
                }
            );

            return "Tạo tài khoản Admin thành công.";
        }
    );
}

/**
 * Chạy script
 */
async function main() {
    try {
        const result = adminSchema.safeParse({
            email: process.env.ADMIN_EMAIL,
            password: process.env.ADMIN_PASSWORD,
        });

        if (!result.success) {
            for (const error of result.error.issues) {
                console.error(error.message);
            }

            process.exitCode = 1;
            return;
        }

        await sequelize.authenticate();

        console.log("Kết nối Database thành công.");

        const message = await createAdmin(
            result.data.email,
            result.data.password
        );

        console.log(message);
    } catch (error) {
        console.error("Khởi tạo Admin thất bại:", error.name);
        process.exitCode = 1;
    } finally {
        await sequelize.close();
    }
}

main();