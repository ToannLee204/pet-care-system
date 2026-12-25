import { User, Employee } from "../../models/index.js";

import { Op } from "sequelize";

// Kiểm tra email kể cả khi tài khoản đã bị xóa mềm
export function findUserByEmail(email) {
    return User.findOne({
        where: { email },
        attributes: ["id"],
        paranoid: false,
    });
}

// Tìm nhân viên theo điều kiện, bao gồm hồ sơ đã xóa mềm
export function findExistingEmployee(where) {
    return Employee.findOne({
        where,
        attributes: ["id"],
        paranoid: false,
    });
}

// Tạo tài khoản đăng nhập cho nhân viên
export function createStaffUser(data, transaction) {
    return User.create(data, { transaction });
}

// Tạo hồ sơ nhân viên trong cùng giao dịch với tài khoản
export function createEmployee(data, transaction) {
    return Employee.create(data, { transaction });
}

// Tạo mẫu tìm kiếm và xử lý các ký tự đặc biệt của SQL LIKE
function toLikePattern(value) {
    return `%${value.replace(/[\\%_]/g, "\\$&")}%`;
}

// Lấy danh sách nhân viên theo điều kiện tìm kiếm, lọc và phân trang
export function findEmployees({
    search,
    phoneSearch,
    status,
    limit,
    offset,
}) {
    const where = {};

    // Lọc theo trạng thái làm việc của nhân viên
    if (status) {
        where.status = status;
    }

    // Tìm kiếm theo mã nhân viên, họ tên, số điện thoại và email
    if (search) {
        const pattern = toLikePattern(search);

        where[Op.or] = [
            {
                employeeCode: {
                    [Op.like]: pattern,
                },
            },
            {
                fullName: {
                    [Op.like]: pattern,
                },
            },
            {
                phone: {
                    [Op.like]: toLikePattern(phoneSearch),
                },
            },
            {
                "$user.email$": {
                    [Op.like]: pattern,
                },
            },
        ];
    }

    // Truy vấn danh sách nhân viên và tổng số bản ghi phù hợp
    return Employee.findAndCountAll({
        where,

        attributes: [
            "id",
            "employeeCode",
            "fullName",
            "phone",
            "hireDate",
            "status",
        ],

        include: [
            {
                model: User,
                as: "user",
                attributes: [
                    "id",
                    "email",
                    "status",
                ],
                required: false,
            },
        ],

        order: [
            ["id", "DESC"],
        ],

        limit,
        offset,
    });
}

// Lấy thông tin chi tiết nhân viên và tài khoản liên kết theo ID nhân viên
export function findEmployeeById(id, transaction) {
    return Employee.findByPk(id, {
        attributes: [
            "id",
            "userId",
            "employeeCode",
            "fullName",
            "phone",
            "gender",
            "dateOfBirth",
            "address",
            "hireDate",
            "description",
            "status",
            "createdAt",
            "updatedAt",
        ],

        include: [
            {
                model: User,
                as: "user",
                attributes: [
                    "id",
                    "email",
                    "displayName",
                    "avatar",
                    "status",
                ],
                required: false,
            },
        ],

        transaction,
    });
}

// Tìm và khóa hồ sơ nhân viên trước khi cập nhật
export function findEmployeeForUpdate(id, transaction) {
    return Employee.findByPk(id, {
        transaction,
        lock: true,
    });
}

// Kiểm tra số điện thoại đã thuộc về nhân viên khác hay chưa
export function findOtherEmployeeByPhone(
    id,
    phone,
    transaction
) {
    return Employee.findOne({
        where: {
            phone,
            id: {
                [Op.ne]: id,
            },
        },

        attributes: ["id"],

        paranoid: false,

        transaction,
    });
}

// Cập nhật các trường thông tin được phép của nhân viên
export function updateEmployee(
    employee,
    data,
    transaction
) {
    const allowedFields = [
        "fullName",
        "phone",
        "gender",
        "dateOfBirth",
        "address",
        "hireDate",
        "description",
    ];

    // Chỉ lấy những trường thực sự được gửi lên
    const fields = allowedFields.filter(
        (field) => data[field] !== undefined
    );

    return employee.update(data, {
        fields,
        transaction,
    });
}