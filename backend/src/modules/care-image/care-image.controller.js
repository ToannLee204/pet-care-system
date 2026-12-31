import * as service from "./care-image.service.js";

import {
    sendSuccess,
} from "../../utils/api-response.util.js";

// CI01 - Tải hình ảnh lên nhật ký chăm sóc.
export async function createCareImage(req, res) {
    const data = await service.createCareImage(
        req.user,
        req.validated.params.id,
        req.validated.params.recordId,
        req.validated.query.imageType,
        req.file
    );

    res.set("Cache-Control", "private, no-store");

    return sendSuccess(res, {
        statusCode: 201,
        message: "Thêm hình ảnh chăm sóc thành công.",
        data,
    });
}

// CI02 - Trả nội dung hình ảnh riêng tư.
export async function getCareImage(req, res) {
    const image = await service.getCareImage(
        req.user,
        req.validated.params.id,
        req.validated.params.recordId,
        req.validated.params.imageId
    );

    res.set({
        "Content-Type": "image/webp",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
    });

    return res.status(200).send(image);
}