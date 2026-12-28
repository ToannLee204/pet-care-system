import {
    HTTP_STATUS
} from "../../constants/http-status.constant.js";

import {
    sendSuccess
} from "../../utils/api-response.util.js";

import {
    fileURLToPath
} from "node:url";

import * as service from "./service.service.js";

// Tiếp nhận dữ liệu đã chuẩn hóa và trả dịch vụ vừa tạo.
export async function createService(req, res) {
    const data = await service.createService(
        req.validated.body
    );

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.CREATED,
        message: "Tạo dịch vụ thành công",
        data
    });
}

// Trả danh sách dịch vụ và thông tin phân trang.
export async function getServices(req, res) {
    const {
        data,
        pagination
    } = await service.getServices(
        req.validated.query
    );

    return sendSuccess(res, {
        message: "Lấy danh sách dịch vụ thành công",
        data,
        pagination
    });
}

// Trả thông tin chi tiết một dịch vụ hoặc combo.
export async function getServiceById(req, res) {
    const data = await service.getServiceById(
        req.validated.params.id
    );

    return sendSuccess(res, {
        message: "Lấy chi tiết dịch vụ thành công",
        data
    });
}

// Tiếp nhận yêu cầu cập nhật thông tin dịch vụ.
export async function updateService(
    req,
    res
) {
    const {
        params,
        body
    } = req.validated;

    const data = await service.updateService(
        params.id,
        body
    );

    return sendSuccess(res, {
        message: "Cập nhật dịch vụ thành công",
        data
    });
}

// Tiếp nhận yêu cầu thay đổi trạng thái dịch vụ.
export async function changeServiceStatus(
    req,
    res
) {
    const {
        params,
        body
    } = req.validated;

    const data = await service.changeServiceStatus(
        params.id,
        body.status
    );

    return sendSuccess(res, {
        message: "Cập nhật trạng thái dịch vụ thành công",
        data
    });
}

// Tiếp nhận yêu cầu xóa mềm dịch vụ.
export async function deleteService(
    req,
    res
) {
    const data = await service.deleteService(
        req.validated.params.id
    );

    return sendSuccess(res, {
        message: "Xóa dịch vụ thành công",
        data
    });
}

// SV06 - Tiếp nhận ảnh dịch vụ hoặc combo từ Multer.
export async function uploadServiceImage(
    req,
    res
) {
    const data = await service.uploadServiceImage(
        req.validated.params.id,
        req.file?.buffer
    );

    return sendSuccess(res, {
        message: "Cập nhật ảnh dịch vụ thành công",
        data
    });
}

// SV07 - Tiếp nhận yêu cầu xóa ảnh dịch vụ.
export async function deleteServiceImage(
    req,
    res
) {
    const data = await service.deleteServiceImage(
        req.validated.params.id
    );

    return sendSuccess(res, {
        message: "Xóa ảnh dịch vụ thành công",
        data
    });
}

// Tạo hàm phục vụ ảnh theo loại dịch vụ cố định trên từng route.
export function serveServiceImage(type) {

    // Kiểm tra điều kiện hiển thị trước khi đọc file ảnh.
    return async (req, res, next) => {
        res.set(
            "Cache-Control",
            "no-store"
        );

        const {
            fileName
        } = req.params;

        // Kiểm tra tên ảnh và trạng thái dịch vụ, danh mục.
        const folder = await service.getPublicImageFolder(
            type,
            fileName
        );

        if (!folder) {
            return res.sendStatus(404);
        }

        // Xác định thư mục vật lý từ vị trí file controller.
        const root = fileURLToPath(
            new URL(
                `../../../uploads/${folder}/`,
                import.meta.url
            )
        );

        // Trả nội dung WebP và xử lý trường hợp file đã mất.
        return res.sendFile(
            fileName,
            {
                root,
                cacheControl: false
            },
            error => {
                if (!error) {
                    return;
                }

                if (
                    error.code === "ENOENT" &&
                    !res.headersSent
                ) {
                    return res.sendStatus(404);
                }

                next(error);
            }
        );
    };
}