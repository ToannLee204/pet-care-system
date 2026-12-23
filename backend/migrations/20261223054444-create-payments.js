"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("payments", {
            id: {
                type: Sequelize.INTEGER.UNSIGNED,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false,
            },

            invoice_id: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                unique: true,

                references: {
                    model: "invoices",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
            },

            payment_method: {
                type: Sequelize.ENUM(
                    "CASH",
                    "BANK_TRANSFER"
                ),
                allowNull: false,
            },

            amount: {
                type: Sequelize.DECIMAL(12, 0),
                allowNull: false,
            },

            transaction_code: {
                type: Sequelize.STRING(100),
                allowNull: true,
                unique: true,
            },

            confirmed_by: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,

                references: {
                    model: "users",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
            },

            paid_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
            },

            note: {
                type: Sequelize.TEXT,
                allowNull: true,
            },

            created_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
            },
        }, {
            engine: "InnoDB",
            charset: "utf8mb4",
            collate: "utf8mb4_unicode_ci",
        });

        // Hỗ trợ thống kê doanh thu
        await queryInterface.addIndex("payments", {
            fields: ["paid_at"],
            name: "idx_payments_paid_at",
        });

        // Thống kê theo phương thức thanh toán
        await queryInterface.addIndex("payments", {
            fields: ["payment_method", "paid_at"],
            name: "idx_payments_method_date",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("payments");
    },
};