import { User } from "../../models/index.js";

import { AppError } from "../../errors/app.error.js";

// Khóa và kiểm tra tài khoản nhân viên trước khi giao công việc.
export async function requireActiveStaffAccount(
    userId,
    transaction
) {
    const user = await User.findOne({
        where: {
            id: userId,
            role: "STAFF",
            status: "ACTIVE",
        },

        attributes: ["id"],

        transaction,
        lock: transaction.LOCK.SHARE,
    });

    if (!user) {
        throw new AppError(
            "Tài khoản nhân viên đã bị khóa hoặc không còn hoạt động.",
            409
        );
    }

    return user;
}