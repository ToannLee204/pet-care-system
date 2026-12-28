import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, rm } from "node:fs/promises";

import sharp from "sharp";

import { AppError } from "../errors/app.error.js";
import { HTTP_STATUS } from "../constants/http-status.constant.js";

// Đường dẫn tuyệt đối đến thư mục uploads
const root = fileURLToPath(
    new URL("../../uploads/", import.meta.url)
);

// Danh sách thư mục được phép lưu ảnh
const folders = [
    "avatars",
    "pets",
    "services",
    "combos",
    "care",
    "service-categories",
];

// Xác định thư mục lưu ảnh
function getDirectory(folder) {
    if (!folders.includes(folder)) {
        throw new Error("Thư mục ảnh không hợp lệ");
    }

    return path.join(root, folder);
}

// Kiểm tra và chuyển đổi hình ảnh
async function convertImage(buffer, size) {
    try {
        const image = sharp(buffer, {
            limitInputPixels: 25_000_000,
        });

        const { format, pages } = await image.metadata();

        if (
            !["jpeg", "png", "webp"].includes(format)
            || pages > 1
        ) {
            throw new Error("Định dạng ảnh không được hỗ trợ");
        }

        return await image
            .rotate()
            .resize(size, size, {
                fit: "inside",
                withoutEnlargement: true,
            })
            .webp({
                quality: 85,
            })
            .toBuffer();
    } catch {
        throw new AppError(
            "Ảnh không hợp lệ hoặc vượt quá 25 triệu pixel",
            HTTP_STATUS.UNPROCESSABLE_ENTITY
        );
    }
}

// Lưu hình ảnh
export async function saveImage(folder, buffer) {
    const directory = getDirectory(folder);

    const size = folder === "avatars" ? 512 : 1600;

    const data = await convertImage(buffer, size);

    const name = `${randomUUID()}.webp`;

    // Tự động tạo thư mục nếu chưa tồn tại
    await mkdir(directory, {
        recursive: true,
    });

    // Ghi hình ảnh xuống ổ đĩa
    await writeFile(
        path.join(directory, name),
        data,
        { flag: "wx" }
    );

    return `/uploads/${folder}/${name}`;
}

// Xóa hình ảnh
export async function deleteImage(folder, imagePath) {
    const directory = getDirectory(folder);

    const prefix = `/uploads/${folder}/`;

    if (
        typeof imagePath !== "string"
        || !imagePath.startsWith(prefix)
    ) {
        return;
    }

    const name = imagePath.slice(prefix.length);

    // Chỉ xóa file có định dạng tên do hệ thống tạo
    if (!/^[0-9a-f-]{36}\.webp$/.test(name)) {
        return;
    }

    await rm(path.join(directory, name), {
        force: true,
    });
}