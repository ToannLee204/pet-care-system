import * as breedRepository from "./breed.repository.js";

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