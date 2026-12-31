"use strict";

module.exports = {
    // Bổ sung phương thức VNPay và cho phép xác nhận tự động
    async up(queryInterface) {
        await queryInterface.sequelize.query(`
            ALTER TABLE payments
                MODIFY COLUMN payment_method
                    ENUM('CASH', 'BANK_TRANSFER', 'VNPAY') NOT NULL,
                MODIFY COLUMN confirmed_by INT UNSIGNED NULL
        `);
    },

    // Khôi phục cấu trúc bảng thanh toán trước khi tích hợp VNPay
    async down(queryInterface) {
        const db = queryInterface.sequelize;

        // Chặn dữ liệu không thể biểu diễn trong cấu trúc cũ
        const [payments] = await db.query(`
            SELECT id
            FROM payments
            WHERE payment_method NOT IN ('CASH', 'BANK_TRANSFER')
               OR confirmed_by IS NULL
            LIMIT 1
        `);

        if (payments.length) {
            throw new Error(
                "Có khoản thu không tương thích với cấu trúc cũ."
            );
        }

        // Kiểm tra lịch sử giao dịch trước khi thay đổi cấu trúc
        const [history] = await db.query(`
            SELECT id
            FROM payment_transactions
            LIMIT 1
        `);

        if (history.length) {
            throw new Error(
                "Không thể rollback vì đã có lịch sử thanh toán."
            );
        }

        // Tìm đúng khóa ngoại của người xác nhận trên database hiện tại
        const [keys] = await db.query(`
            SELECT
                CONSTRAINT_NAME AS fk_name
            FROM information_schema.KEY_COLUMN_USAGE
            WHERE TABLE_SCHEMA = DATABASE()
              AND TABLE_NAME = 'payments'
              AND COLUMN_NAME = 'confirmed_by'
              AND REFERENCED_TABLE_SCHEMA = DATABASE()
              AND REFERENCED_TABLE_NAME = 'users'
              AND REFERENCED_COLUMN_NAME = 'id'
        `);

        // Dừng rollback nếu cấu trúc khóa ngoại không đúng dự kiến
        if (keys.length !== 1 || !keys[0].fk_name) {
            throw new Error(
                "Không xác định được khóa ngoại payments.confirmed_by."
            );
        }

        // Bảo toàn tên khóa ngoại hiện có
        const fk = queryInterface.quoteIdentifier(
            keys[0].fk_name
        );

                // Tìm index đơn hỗ trợ khóa ngoại confirmed_by
        const [indexes] = await db.query(`
            SELECT
                INDEX_NAME AS index_name
            FROM information_schema.STATISTICS
            WHERE TABLE_SCHEMA = DATABASE()
              AND TABLE_NAME = 'payments'
            GROUP BY INDEX_NAME
            HAVING COUNT(*) = 1
               AND MAX(COLUMN_NAME) = 'confirmed_by'
               AND MAX(NON_UNIQUE) = 1
               AND MAX(INDEX_TYPE) = 'BTREE'
               AND MAX(SUB_PART) IS NULL
        `);

        // Dừng rollback nếu không xác định được index hỗ trợ
        if (indexes.length !== 1 || !indexes[0].index_name) {
            throw new Error(
                "Không xác định được index hỗ trợ payments.confirmed_by."
            );
        }

        // Bảo toàn tên index hiện có
        const indexName = queryInterface.quoteIdentifier(
            indexes[0].index_name
        );

        // Cấu trúc khóa ngoại dùng khi rollback và khôi phục
        const foreignKeyDefinition = `
            ADD CONSTRAINT ${fk}
                FOREIGN KEY (confirmed_by)
                REFERENCES users (id)
                ON UPDATE CASCADE
                ON DELETE RESTRICT
        `;

        // Gỡ khóa ngoại và khôi phục cấu trúc cột ban đầu
        // Khai báo lại index để giữ nguyên tên index hỗ trợ
        await db.query(`
            ALTER TABLE payments
                DROP FOREIGN KEY ${fk},

                DROP INDEX ${indexName},

                ADD INDEX ${indexName} (confirmed_by),

                MODIFY COLUMN payment_method
                    ENUM('CASH', 'BANK_TRANSFER') NOT NULL,

                MODIFY COLUMN confirmed_by
                    INT UNSIGNED NOT NULL
        `);

        try {
            // Tạo lại khóa ngoại bằng câu lệnh ALTER riêng biệt
            await db.query(`
                ALTER TABLE payments
                    ${foreignKeyDefinition}
            `);
        } catch (rollbackError) {
            try {
                // Khôi phục cấu trúc sau bước 16.3 nếu rollback thất bại
                await db.query(`
                    ALTER TABLE payments
                        MODIFY COLUMN payment_method
                            ENUM(
                                'CASH',
                                'BANK_TRANSFER',
                                'VNPAY'
                            ) NOT NULL,

                        MODIFY COLUMN confirmed_by
                            INT UNSIGNED NULL,

                        ${foreignKeyDefinition}
                `);
            } catch (recoveryError) {
                // Báo rõ cả hai lỗi để xử lý cấu trúc chưa hoàn chỉnh
                throw new AggregateError(
                    [rollbackError, recoveryError],
                    "Rollback và khôi phục khóa ngoại payments.confirmed_by đều thất bại. Cần kiểm tra cấu trúc bảng payments trước khi tiếp tục."
                );
            }

            // Khôi phục thành công nhưng rollback vẫn chưa hoàn tất
            throw new Error(
                "Rollback thất bại khi tạo lại khóa ngoại. Đã khôi phục cấu trúc bảng payments sau bước 16.3.",
                { cause: rollbackError }
            );
        }
    },
};