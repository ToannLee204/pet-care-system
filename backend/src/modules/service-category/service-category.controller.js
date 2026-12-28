import {
    HTTP_STATUS
} from "../../constants/http-status.constant.js";

import {
    sendSuccess
} from "../../utils/api-response.util.js";

import {
    fileURLToPath
} from "node:url";

import * as service from "./service-category.service.js";

// Tiếp nhận yêu cầu tạo danh mục dịch vụ.
export async function createServiceCategory(req, res) {
    const data = await service.createServiceCategory(
        req.validated.body
    );

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.CREATED,
        message: "Tạo danh mục dịch vụ thành công",
        data
    });
}

// Lấy danh sách danh mục và thông tin phân trang.
export async function getServiceCategories(req, res) {
    const {
        data,
        pagination
    } = await service.getServiceCategories(
        req.validated.query
    );

    return sendSuccess(res, {
        message: "Lấy danh sách danh mục dịch vụ thành công",
        data,
        pagination
    });
}

// Lấy thông tin chi tiết của một danh mục.
export async function getServiceCategoryById(req, res) {
    const data = await service.getServiceCategoryById(
        req.validated.params.id
    );

    return sendSuccess(res, {
        message: "Lấy chi tiết danh mục dịch vụ thành công",
        data
    });
}

// Tiếp nhận yêu cầu cập nhật danh mục dịch vụ.
export async function updateServiceCategory(req, res) {
    const {
        params,
        body
    } = req.validated;

    const data = await service.updateServiceCategory(
        params.id,
        body
    );

    return sendSuccess(res, {
        message: "Cập nhật danh mục dịch vụ thành công",
        data
    });
}

// Tiếp nhận yêu cầu thay đổi trạng thái danh mục.
export async function changeServiceCategoryStatus(
    req,
    res
) {
    const {
        params,
        body
    } = req.validated;

    const data = await service.changeServiceCategoryStatus(
        params.id,
        body.status
    );

    return sendSuccess(res, {
        message: "Cập nhật trạng thái thành công",
        data
    });
}

// Tiếp nhận file ảnh danh mục từ Multer.
export async function uploadServiceCategoryImage(
    req,
    res
) {
    const data = await service.uploadServiceCategoryImage(
        req.validated.params.id,
        req.file?.buffer
    );

    return sendSuccess(res, {
        message: "Cập nhật ảnh danh mục thành công",
        data
    });
}

// Tiếp nhận yêu cầu xóa ảnh danh mục.
export async function deleteServiceCategoryImage(
    req,
    res
) {
    const data = await service.deleteServiceCategoryImage(
        req.validated.params.id
    );

    return sendSuccess(res, {
        message: "Xóa ảnh danh mục thành công",
        data
    });
}

// Tiếp nhận yêu cầu xóa mềm danh mục dịch vụ.
export async function deleteServiceCategory(
    req,
    res
) {
    const data = await service.deleteServiceCategory(
        req.validated.params.id
    );

    return sendSuccess(res, {
        message: "Xóa danh mục dịch vụ thành công",
        data
    });
}

// Phục vụ ảnh công khai sau khi kiểm tra tên file và trạng thái.
export async function serveCategoryImage(
    req,
    res,
    next
) {
    const {
        fileName
    } = req.params;

    // Yêu cầu trình duyệt lấy lại ảnh khi truy cập.
    res.set("Cache-Control", "no-store");

    // Từ chối ảnh không hợp lệ hoặc không còn được công khai.
    if (!(await service.canReadCategoryImage(fileName))) {
        return res.sendStatus(404);
    }

    // Xác định thư mục ảnh dựa trên vị trí file hiện tại.
    const root = fileURLToPath(
        new URL(
            "../../../uploads/service-categories/",
            import.meta.url
        )
    );

    // Trả file WebP và xử lý trường hợp file vật lý đã mất.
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
}