import { HTTP_STATUS } from "../../constants/http-status.constant.js";
import { AppError } from "../../errors/app.error.js";
import * as customerRepository from "./customer.repository.js";


// Tìm kiếm khách hàng theo số điện thoại
export async function lookupCustomer(phone) {
    const customer = await customerRepository.findCustomerByPhone(phone);

    if (!customer) {
        throw new AppError(
            "Không tìm thấy khách hàng",
            HTTP_STATUS.NOT_FOUND
        );
    }

    return customer;
}

// Kiểm tra trùng số điện thoại và tạo hồ sơ khách hàng mới
export async function createCustomer(data) {
    const existing = await customerRepository.findCustomerByPhone(
        data.phone
    );

    if (existing) {
        throw new AppError(
            "Số điện thoại đã được sử dụng",
            HTTP_STATUS.CONFLICT
        );
    }

    // Ràng buộc UNIQUE tiếp tục bảo vệ khi có yêu cầu đồng thời
    const customer = await customerRepository.createCustomer(data);

    return {
        id: customer.id,
        fullName: customer.fullName,
        phone: customer.phone,
        email: customer.email,
    };
}