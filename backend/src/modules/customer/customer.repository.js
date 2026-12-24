import { Customer } from "../../models/index.js";

// Tìm khách hàng theo số điện thoại
export function findCustomerByPhone(phone) {
    return Customer.findOne({
        where: { phone },
        attributes: ["id", "fullName", "phone", "email"],
        raw: true,
    });
}