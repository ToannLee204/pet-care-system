import {
    User,
    Customer,
} from "../../models/index.js";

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