import { User, Employee } from "../../models/index.js";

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