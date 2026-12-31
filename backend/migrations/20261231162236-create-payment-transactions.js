"use strict";

module.exports = {
    // Cho phép thử thanh toán nhiều lần trên cùng một hóa đơn.
    async up(queryInterface) {
        await queryInterface.sequelize.query(`
            CREATE TABLE payment_transactions (
                id INT UNSIGNED NOT NULL AUTO_INCREMENT,
                invoice_id INT UNSIGNED NOT NULL,
                txn_ref VARCHAR(100) NOT NULL,
                amount DECIMAL(12,0) NOT NULL,
                status ENUM(
                    'PENDING', 'SUCCESS', 'FAILED',
                    'CANCELLED', 'EXPIRED', 'REQUIRES_REVIEW'
                ) NOT NULL DEFAULT 'PENDING',
                transaction_no VARCHAR(100) NULL,
                bank_code VARCHAR(30) NULL,
                response_code VARCHAR(10) NULL,
                transaction_status VARCHAR(10) NULL,
                expires_at DATETIME NOT NULL,
                paid_at DATETIME NULL,
                created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                    ON UPDATE CURRENT_TIMESTAMP,

                PRIMARY KEY (id),

                UNIQUE KEY uq_pt_txn_ref (txn_ref),

                UNIQUE KEY uq_pt_transaction_no (transaction_no),

                KEY idx_pt_invoice_status (invoice_id, status),

                KEY idx_pt_status_expiry (status, expires_at),

                CONSTRAINT fk_pt_invoice FOREIGN KEY (invoice_id)
                    REFERENCES invoices (id)
                    ON UPDATE CASCADE ON DELETE RESTRICT
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
    },

    // Chặn rollback nếu đã có lịch sử giao dịch.
    async down(queryInterface) {
        const [rows] = await queryInterface.sequelize.query(
            "SELECT id FROM payment_transactions LIMIT 1"
        );

        if (rows.length) {
            throw new Error(
                "Không thể xóa bảng đã có lịch sử thanh toán."
            );
        }

        await queryInterface.dropTable("payment_transactions");
    },
};