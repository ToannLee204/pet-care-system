import * as petTypeRepository from "./pet-type.repository.js";

// Cung cấp danh sách loại thú cưng cho biểu mẫu hồ sơ.
export function getPetTypes() {
    return petTypeRepository.findActivePetTypes();
}