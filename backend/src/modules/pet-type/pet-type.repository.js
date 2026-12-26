import { PetType } from "../../models/index.js";
import { PET_TYPE_STATUSES } from "../../constants/pet-type.constant.js";

// Lấy mã và tên các loại thú cưng đang hoạt động.
export function findActivePetTypes() {
    return PetType.findAll({
        attributes: ["id", "name"],
        where: {
            status: PET_TYPE_STATUSES.ACTIVE
        },
        order: [["id", "ASC"]],
        raw: true
    });
}