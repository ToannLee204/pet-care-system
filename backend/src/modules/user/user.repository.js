import { User, Customer, Employee } from "../../models/index.js";
import { Op } from "sequelize";

// Lấy danh sách tài khoản kết hợp tìm kiếm, lọc và phân trang
export async function findUsers({
    search,
    role,
    status,
    limit,
    offset,
}) {
    const where = {};

    // Lọc theo vai trò
    if (role) {
        where.role = role;
    }

    // Lọc theo trạng thái
    if (status) {
        where.status = status;
    }

    // Tìm kiếm theo tên hiển thị hoặc email
    if (search) {
        const keyword = search.replace(/[\\%_]/g, "\\$&");
        const pattern = `%${keyword}%`;

        where[Op.or] = [
            {
                displayName: {
                    [Op.like]: pattern,
                },
            },
            {
                email: {
                    [Op.like]: pattern,
                },
            },
        ];
    }

    return User.findAndCountAll({
        attributes: [
            "id",
            "email",
            "displayName",
            "avatar",
            "role",
            "status",
            "createdAt",
        ],
        where,
        limit,
        offset,
        order: [
            ["id", "DESC"],
        ],
    });
}

// Lấy chi tiết tài khoản và hồ sơ liên quan
export async function findUserById(id) {
    return User.findByPk(id, {
        attributes: [
            "id",
            "email",
            "displayName",
            "avatar",
            "role",
            "status",
            "createdAt",
            "updatedAt",
        ],
        include: [
            {
                model: Customer,
                as: "customer",
                required: false,
                attributes: [
                    "id",
                    "fullName",
                    "phone",
                    "email",
                    "gender",
                    "dateOfBirth",
                    "address",
                ],
            },
            {
                model: Employee,
                as: "employee",
                required: false,
                attributes: [
                    "id",
                    "employeeCode",
                    "fullName",
                    "phone",
                    "gender",
                    "dateOfBirth",
                    "address",
                    "hireDate",
                    "description",
                    "status",
                ],
            },
        ],
    });
}

// Tìm và khóa bản ghi tài khoản trong transaction
export function findUserForStatusUpdate(id, transaction) {
    return User.findByPk(id, {
        attributes: [
            "id",
            "status",
        ],
        transaction,
        lock: true,
    });
}

// Cập nhật trạng thái tài khoản
export function updateUserStatus(user, status, transaction) {
    return user.update(
        { status },
        {
            fields: ["status"],
            transaction,
        }
    );
}

// Tìm và khóa bản ghi tài khoản để cập nhật
export function findUserForUpdate(id, transaction) {
    return User.findByPk(id, {
        attributes: [
            "id",
            "status",
            "displayName",
            "avatar",
            "role",
        ],
        transaction,
        lock: true,
    });
}

// Cập nhật tên hiển thị của tài khoản
export function updateDisplayName(user, displayName, transaction) {
    return user.update(
        { displayName },
        {
            fields: ["displayName"],
            transaction,
        }
    );
}

// Cập nhật ảnh đại diện
export function updateAvatar(user, avatar, transaction) {
    return user.update(
        { avatar },
        {
            fields: ["avatar"],
            transaction,
        }
    );
}

// Tìm và khóa hồ sơ nhân viên trước khi mở khóa tài khoản
export function findEmployeeForUnlock(userId, transaction) {
    return Employee.findOne({
        where: {
            userId,
        },

        attributes: [
            "id",
            "status",
        ],

        transaction,
        lock: true,
    });
}