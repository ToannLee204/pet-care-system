"use strict";

module.exports = {
    // Giữ phương thức cũ và cho phép VNPay xác nhận tự động.
    async up(queryInterface) {
        await queryInterface.sequelize.query(`
            ALTER TABLE payments
                MODIFY COLUMN payment_method
                    ENUM('CASH', 'BANK_TRANSFER', 'VNPAY') NOT NULL,
                MODIFY COLUMN confirmed_by INT UNSIGNED NULL
        `);
    },

    // Chỉ khôi phục cấu trúc cũ khi mọi khoản thu đều tương thích.
    async down(queryInterface) {
        const [rows] = await queryInterface.sequelize.query(`
            SELECT id FROM payments
            WHERE payment_method = 'VNPAY' OR confirmed_by IS NULL
            LIMIT 1
        `);

        if (rows.length) {
            throw new Error(
                "Có khoản thu không tương thích với cấu trúc cũ."
            );
        }

        await queryInterface.sequelize.query(`
            ALTER TABLE payments
                MODIFY COLUMN payment_method
                    ENUM('CASH', 'BANK_TRANSFER') NOT NULL,
                MODIFY COLUMN confirmed_by INT UNSIGNED NOT NULL
        `);
    },
};