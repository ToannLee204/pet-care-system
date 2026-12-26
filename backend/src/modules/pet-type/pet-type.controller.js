import * as petTypeService from "./pet-type.service.js";
import { sendSuccess } from "../../utils/api-response.util.js";

// Trả danh sách loại thú cưng theo định dạng phản hồi chung.
export async function getPetTypes(req, res) {
    const petTypes = await petTypeService.getPetTypes();

    return sendSuccess(res, {
        message: "Lấy danh sách loại thú cưng thành công",
        data: petTypes
    });
}