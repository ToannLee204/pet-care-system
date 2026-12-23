"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("care_records", {
            id: {
                type: Sequelize.INTEGER.UNSIGNED,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false,
            },

            appointment_id: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,

                references: {
                    model: "appointments",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
            },

            employee_id: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,

                references: {
                    model: "employees",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
            },

            content: {
                type: Sequelize.TEXT,
                allowNull: false,
            },

            is_public: {
                type: Sequelize.BOOLEAN,
                allowNull: false,
                defaultValue: false,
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

        // Truy vấn nhật ký chăm sóc theo lịch hẹn
        await queryInterface.addIndex("care_records", {
            fields: ["appointment_id", "created_at"],
            name: "idx_care_records_appointment_time",
        });

        // Truy vấn lịch sử chăm sóc của nhân viên
        await queryInterface.addIndex("care_records", {
            fields: ["employee_id", "created_at"],
            name: "idx_care_records_employee_time",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("care_records");
    },
};
