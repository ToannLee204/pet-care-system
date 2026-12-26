import { sequelize } from "../../models/index.js";

import { AppError } from "../../errors/app.error.js";

import { HTTP_STATUS } from "../../constants/http-status.constant.js";
import { BREED_STATUSES } from "../../constants/breed.constant.js";
import { PET_TYPE_STATUSES } from "../../constants/pet-type.constant.js";

import * as petRepository from "./pet.repository.js";

// Xác định hồ sơ khách hàng từ tài khoản đang đăng nhập
async function requireMyCustomer(userId, transaction) {

    // Ngăn truy vấn nhầm hồ sơ khách tại quầy chưa có tài khoản
    if (!Number.isSafeInteger(userId) || userId <= 0) {
        throw new AppError(
            "Tài khoản không hợp lệ.",
            HTTP_STATUS.UNAUTHORIZED
        );
    }

    // Tìm hồ sơ khách hàng liên kết với tài khoản đăng nhập
    const customer = await petRepository.findCustomerByUserId(
        userId,
        transaction
    );

    // Kiểm tra sự tồn tại của hồ sơ khách hàng
    if (!customer) {
        throw new AppError(
            "Không tìm thấy hồ sơ khách hàng.",
            HTTP_STATUS.NOT_FOUND
        );
    }

    // Trả về hồ sơ khách hàng để xác định quyền sở hữu
    return customer;
}

// Kiểm tra giống và loại thú cưng còn được phép sử dụng
async function requireAvailableBreed(breedId, transaction) {

    // Tìm giống và loại thú cưng tương ứng
    const breed = await petRepository.findBreedForPet(
        breedId,
        transaction
    );

    // Kiểm tra sự tồn tại của giống thú cưng
    if (!breed) {
        throw new AppError(
            "Giống thú cưng không tồn tại.",
            HTTP_STATUS.NOT_FOUND
        );
    }

    // Kiểm tra trạng thái hoạt động của giống
    if (breed.status !== BREED_STATUSES.ACTIVE) {
        throw new AppError(
            "Giống thú cưng đã ngừng hoạt động.",
            HTTP_STATUS.CONFLICT
        );
    }

    // Kiểm tra sự tồn tại và trạng thái hoạt động của loại thú cưng
    if (breed.petType?.status !== PET_TYPE_STATUSES.ACTIVE) {
        throw new AppError(
            "Loại thú cưng không còn khả dụng.",
            HTTP_STATUS.CONFLICT
        );
    }
}

// Tạo hồ sơ thú cưng cho khách hàng đang đăng nhập
export function createMyPet(userId, data) {

    // Thực hiện kiểm tra và tạo hồ sơ trong cùng một giao dịch
    return sequelize.transaction(async (transaction) => {

        // Xác định hồ sơ khách hàng từ tài khoản đăng nhập
        const customer = await requireMyCustomer(
            userId,
            transaction
        );

        // Kiểm tra giống và loại thú cưng đang hoạt động
        await requireAvailableBreed(
            data.breedId,
            transaction
        );

        // Tạo hồ sơ thú cưng thuộc đúng khách hàng
        const pet = await petRepository.createPet(
            customer.id,
            data,
            transaction
        );

        // Trả về thông tin tóm tắt của thú cưng vừa tạo
        return {
            id: pet.id,
            customerId: pet.customerId,
            breedId: pet.breedId,
            name: pet.name
        };
    });
}

// Lấy danh sách thú cưng của khách hàng đang đăng nhập
export async function getMyPets(userId) {

    // Xác định hồ sơ khách hàng từ tài khoản đăng nhập
    const customer = await requireMyCustomer(userId);

    // Chỉ truy vấn thú cưng thuộc quyền sở hữu của khách hàng
    return petRepository.findPetsByCustomerId(
        customer.id
    );
}