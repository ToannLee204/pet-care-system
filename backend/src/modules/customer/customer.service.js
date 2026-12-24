import { HTTP_STATUS } from "../../constants/http-status.constant.js";
import { AppError } from "../../errors/app.error.js";
import * as customerRepository from "./customer.repository.js";
import {
    getPaginationOptions,
    buildPagination,
} from "../../utils/pagination.util.js";
import { sequelize } from "../../models/index.js";
import { phoneSchema } from "../../validations/phone.validation.js";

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

// Xử lý từ khóa tìm kiếm và xây dựng thông tin phân trang khách hàng
export async function getCustomers(query) {
    const { search } = query;

    // Chuẩn hóa từ khóa nếu người dùng nhập đầy đủ số điện thoại
    const phone = phoneSchema.safeParse(search);

    const { rows, count } = await customerRepository.findCustomers({
        ...getPaginationOptions(query),
        search,
        phoneSearch: phone.success ? phone.data : search,
    });

    return {
        data: rows,
        pagination: buildPagination(query, count),
    };
}

// Lấy chi tiết khách hàng và kiểm tra sự tồn tại của hồ sơ
export async function getCustomerById(id, transaction) {
    const customer = await customerRepository.findCustomerById(
        id,
        transaction
    );

    if (!customer) {
        throw new AppError(
            "Không tìm thấy khách hàng",
            HTTP_STATUS.NOT_FOUND
        );
    }

    return customer.get({ plain: true });
}

// Cập nhật hồ sơ khách hàng và lấy lại thông tin chi tiết trong cùng giao dịch
export async function updateCustomer(id, data) {
    return sequelize.transaction(async (transaction) => {
        // Tìm và khóa hồ sơ khách hàng cần cập nhật
        const customer = await customerRepository.findCustomerForUpdate(
            id,
            transaction
        );

        // Kiểm tra khách hàng có tồn tại hay không
        if (!customer) {
            throw new AppError(
                "Không tìm thấy khách hàng",
                HTTP_STATUS.NOT_FOUND
            );
        }

        // Cập nhật các trường thông tin được phép
        await customerRepository.updateCustomer(
            customer,
            data,
            transaction
        );

        // Lấy lại thông tin chi tiết sau khi cập nhật
        return getCustomerById(id, transaction);
    });
}