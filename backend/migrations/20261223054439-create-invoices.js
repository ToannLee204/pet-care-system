"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("invoices", {
            id: {
                type: Sequelize.INTEGER.UNSIGNED,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false,
            },

            invoice_code: {
                type: Sequelize.STRING(30),
                allowNull: false,
                unique: true,
            },

            appointment_id: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                unique: true,

                references: {
                    model: "appointments",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
            },

            total_amount: {
                type: Sequelize.DECIMAL(12, 0),
                allowNull: false,
            },

            status: {
                type: Sequelize.ENUM(
                    "UNPAID",
                    "PAID"
                ),
                allowNull: false,
                defaultValue: "UNPAID",
            },

            created_by: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,

                references: {
                    model: "users",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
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

            updated_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal(
                    "CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
                ),
            },
        }, {
            engine: "InnoDB",
            charset: "utf8mb4",
            collate: "utf8mb4_unicode_ci",
        });

        // Tìm kiếm hóa đơn theo trạng thái và ngày lập
        await queryInterface.addIndex("invoices", {
            fields: ["status", "created_at"],
            name: "idx_invoices_status_created",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("invoices");
    },
};
