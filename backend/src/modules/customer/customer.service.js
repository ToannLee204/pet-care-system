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