import * as breedRepository from "./breed.repository.js";
import {
    getPaginationOptions,
    buildPagination
} from "../../utils/pagination.util.js";
import { AppError } from "../../errors/app.error.js";
import { HTTP_STATUS } from "../../constants/http-status.constant.js";

import { sequelize } from "../../models/index.js";

import { PET_TYPE_STATUSES } from "../../constants/pet-type.constant.js";
import { BREED_STATUSES } from "../../constants/breed.constant.js";

// Lấy danh sách giống đang hoạt động theo loại thú cưng
export async function getBreedOptions(petTypeId) {

    // Truy vấn loại thú cưng và danh sách giống tương ứng
    const petType =
        await breedRepository.findPetTypeWithActiveBreeds(
            petTypeId
        );

    // Kiểm tra loại thú cưng có tồn tại và đang hoạt động hay không
    if (!petType) {
        throw new AppError(
            "Loại thú cưng không tồn tại hoặc đã ngừng hoạt động.",
            HTTP_STATUS.NOT_FOUND
        );
    }

    // Trả về danh sách giống thuộc loại thú cưng
    return petType.breeds;
}

// Xử lý nghiệp vụ lấy danh sách giống thú cưng dành cho Admin
export async function getBreeds(query) {

    // Tính số lượng bản ghi và vị trí bắt đầu phân trang
    const { limit, offset } = getPaginationOptions(query);

    // Truy vấn danh sách giống theo điều kiện tìm kiếm và lọc
    const { rows, count } = await breedRepository.findBreeds({
        search: query.search,
        petTypeId: query.petTypeId,
        status: query.status,
        limit,
        offset
    });

    // Trả về danh sách giống và thông tin phân trang
    return {
        data: rows,
        pagination: buildPagination(query, count)
    };
}

// Kiểm tra loại thú cưng tồn tại và đang hoạt động
async function requireActivePetType(id, transaction) {

    // Tìm và khóa loại thú cưng cần kiểm tra
    const petType = await breedRepository.findPetTypeForUpdate(
        id,
        transaction
    );

    // Kiểm tra sự tồn tại của loại thú cưng
    if (!petType) {
        throw new AppError(
            "Loại thú cưng không tồn tại.",
            HTTP_STATUS.NOT_FOUND
        );
    }

    // Không cho phép sử dụng loại thú cưng đã ngừng hoạt động
    if (petType.status !== PET_TYPE_STATUSES.ACTIVE) {
        throw new AppError(
            "Loại thú cưng đã ngừng hoạt động.",
            HTTP_STATUS.CONFLICT
        );
    }
}

// Tìm và kiểm tra sự tồn tại của giống thú cưng cần cập nhật
async function requireBreed(id, transaction) {

    // Tìm và khóa bản ghi giống thú cưng
    const breed = await breedRepository.findBreedForUpdate(
        id,
        transaction
    );

    // Kiểm tra giống thú cưng có tồn tại hay không
    if (!breed) {
        throw new AppError(
            "Giống thú cưng không tồn tại.",
            HTTP_STATUS.NOT_FOUND
        );
    }

    // Trả về đối tượng giống thú cưng để tiếp tục xử lý
    return breed;
}

// Thêm mới giống thú cưng
export function createBreed({
    petTypeId,
    name,
    description = null
}) {

    // Kiểm tra loại và tạo giống trong cùng một giao dịch
    return sequelize.transaction(async (transaction) => {

        // Kiểm tra loại thú cưng tồn tại và đang hoạt động
        await requireActivePetType(
            petTypeId,
            transaction
        );

        // Tạo giống mới với trạng thái mặc định đang hoạt động
        return breedRepository.createBreed(
            {
                petTypeId,
                name,
                description,
                status: BREED_STATUSES.ACTIVE
            },
            transaction
        );
    });
}

// Cập nhật thông tin giống thú cưng
export function updateBreed(id, changes) {

    // Thực hiện toàn bộ quá trình cập nhật trong cùng một giao dịch
    return sequelize.transaction(async (transaction) => {

        // Tìm và khóa giống thú cưng cần cập nhật
        const breed = await requireBreed(
            id,
            transaction
        );

        // Kiểm tra trường hợp Admin muốn thay đổi loại thú cưng
        if (
            changes.petTypeId !== undefined &&
            changes.petTypeId !== breed.petTypeId
        ) {

            // Kiểm tra giống đã được sử dụng trong hồ sơ thú cưng hay chưa
            const pet = await breedRepository.findPetByBreedId(
                id,
                transaction
            );

            // Ngăn thay đổi loại khi giống đã được sử dụng
            if (pet) {
                throw new AppError(
                    "Không thể đổi loại vì đã có hồ sơ thú cưng sử dụng giống này.",
                    HTTP_STATUS.CONFLICT
                );
            }

            // Kiểm tra loại thú cưng mới tồn tại và đang hoạt động
            await requireActivePetType(
                changes.petTypeId,
                transaction
            );
        }

        // Cập nhật các trường thông tin mà Admin đã gửi lên
        return breedRepository.updateBreed(
            breed,
            changes,
            transaction
        );
    });
}

// Thay đổi trạng thái hoạt động của giống thú cưng
export function changeBreedStatus(id, status) {

    // Kiểm tra và cập nhật trạng thái trong cùng một giao dịch
    return sequelize.transaction(async (transaction) => {

        // Tìm và khóa giống thú cưng cần thay đổi trạng thái
        const breed = await requireBreed(
            id,
            transaction
        );

        // Giữ nguyên dữ liệu nếu trạng thái không thay đổi
        if (breed.status === status) {
            return breed;
        }

        // Kiểm tra loại thú cưng trước khi kích hoạt lại giống
        if (status === BREED_STATUSES.ACTIVE) {
            await requireActivePetType(
                breed.petTypeId,
                transaction
            );
        }

        // Cập nhật trạng thái hoạt động của giống
        return breedRepository.updateBreed(
            breed,
            {
                status
            },
            transaction
        );
    });
}