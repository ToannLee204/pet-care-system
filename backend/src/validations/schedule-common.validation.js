import { z } from "zod";
import { Buffer } from "node:buffer";

// Kiểm tra dung lượng nội dung theo kiểu TEXT của MySQL
function fitsText(value) {
    return Buffer.byteLength(value, "utf8") <= 65535;
}

// Kiểm tra nội dung mô tả hoặc ghi chú của ca làm việc
export const scheduleTextSchema = z.string()
    .trim()
    .refine(fitsText, {
        message: "Nội dung vượt quá 65.535 byte."
    })
    .nullable()
    .optional();