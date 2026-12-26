import { PetType, Breed } from "../../models/index.js";

import { PET_TYPE_STATUSES } from "../../constants/pet-type.constant.js";
import { BREED_STATUSES } from "../../constants/breed.constant.js";

// Tìm loại thú cưng đang hoạt động và danh sách giống tương ứng
export function findPetTypeWithActiveBreeds(petTypeId) {
    return PetType.findOne({
        attributes: ["id"],

        // Kiểm tra mã loại và trạng thái hoạt động
        where: {
            id: petTypeId,
            status: PET_TYPE_STATUSES.ACTIVE
        },

        // Lấy danh sách giống đang hoạt động thuộc loại thú cưng
        include: [
            {
                model: Breed,
                as: "breeds",

                attributes: ["id", "name"],

                where: {
                    status: BREED_STATUSES.ACTIVE
                },

                // Giữ lại loại thú cưng kể cả khi chưa có giống phù hợp
                required: false
            }
        ],

        // Sắp xếp danh sách giống theo tên tăng dần
        order: [
            [
                {
                    model: Breed,
                    as: "breeds"
                },
                "name",
                "ASC"
            ]
        ]
    });
}