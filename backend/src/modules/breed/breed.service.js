import * as breedRepository from "./breed.repository.js";
import {
    getPaginationOptions,
    buildPagination
} from "../../utils/pagination.util.js";
import { AppError } from "../../errors/app.error.js";
import { HTTP_STATUS } from "../../constants/http-status.constant.js";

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