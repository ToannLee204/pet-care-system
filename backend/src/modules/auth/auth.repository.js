import {
    User,
    Customer,
    Employee,
} from "../../models/index.js";

import { USER_STATUSES } from "../../constants/user.constant.js";

import {
    EMPLOYEE_STATUSES,
} from "../../constants/employee.constant.js";

/**
 * Tạo tài khoản người dùng
 */
export function createUser(data, transaction) {
    return User.create(data, {
        transaction,
        logging: false,
    });
}

/**
 * Tạo hồ sơ khách hàng
 */
export function createCustomer(data, transaction) {
    return Customer.create(data, {
        transaction,
        logging: false,
    });
}

/**
 * Tìm tài khoản theo email để đăng nhập
 */
export function findUserByEmail(email) {
    return User.scope("withPassword").findOne({
        where: { email },
        attributes: [
            "id",
            "email",
            "passwordHash",
            "displayName",
            "role",
            "status",
        ],
    });
}

/**
 * Lấy hồ sơ khách hàng theo User ID
 */
export function findCustomerByUserId(userId) {
    return Customer.findOne({
        where: { userId },
        attributes: [
            "id",
            "fullName",
            "phone",
            "email",
            "gender",
            "dateOfBirth",
            "address",
        ],
    });
}

/**
 * Lấy hồ sơ nhân viên theo User ID
 */
export function findEmployeeByUserId(userId) {
    return Employee.findOne({
        where: { userId },
        attributes: [
            "id",
            "employeeCode",
            "fullName",
            "phone",
            "gender",
            "dateOfBirth",
            "address",
            "hireDate",
            "status",
        ],
    });
}

/**
 * Lấy tài khoản đang hoạt động kèm mật khẩu
 */
export function findActiveUserWithPassword(userId) {
    return User.scope("withPassword").findOne({
        where: {
            id: userId,
            status: USER_STATUSES.ACTIVE,
        },
        attributes: [
            "id",
            "passwordHash",
        ],
        logging: false,
    });
}

/**
 * Cập nhật mật khẩu tài khoản
 */
export async function updatePassword(userId, oldHash, newHash) {
    const [count] = await User.update(
        {
            passwordHash: newHash,
        },
        {
            where: {
                id: userId,
                status: USER_STATUSES.ACTIVE,
                passwordHash: oldHash,
            },
            logging: false,
        }
    );

    return count;
}

// Tìm hồ sơ nhân viên đang làm việc theo ID tài khoản đăng nhập
export function findActiveEmployeeByUserId(userId) {
    return Employee.findOne({
        where: {
            userId,
            status: EMPLOYEE_STATUSES.ACTIVE,
        },

        attributes: [
            "id",
        ],

        paranoid: true,
    });
}