import { Customer } from "../../models/index.js";

// Tìm khách hàng theo số điện thoại
export function findCustomerByPhone(phone) {
    return Customer.findOne({
        where: { phone },
        attributes: ["id", "fullName", "phone", "email"],
        raw: true,
    });
}

// Tạo hồ sơ khách hàng chưa liên kết với tài khoản đăng nhập
export function createCustomer({
    fullName,
    phone,
    email,
    gender,
    dateOfBirth,
    address,
}) {
    return Customer.create({
        userId: null,
        fullName,
        phone,
        email: email ?? null,
        gender: gender ?? null,
        dateOfBirth: dateOfBirth ?? null,
        address: address ?? null,
    });
}