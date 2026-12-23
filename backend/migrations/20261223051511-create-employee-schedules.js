"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("employee_schedules", {
            id: {
                type: Sequelize.INTEGER.UNSIGNED,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false,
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

            shift_id: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,

                references: {
                    model: "shifts",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
            },

            work_date: {
                type: Sequelize.DATEONLY,
                allowNull: false,
            },

            status: {
                type: Sequelize.ENUM(
                    "WORKING",
                    "OFF"
                ),
                allowNull: false,
                defaultValue: "WORKING",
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

        // Không phân cùng một ca hai lần trong một ngày
        await queryInterface.addIndex("employee_schedules", {
            fields: [
                "employee_id",
                "work_date",
                "shift_id"
            ],
            unique: true,
            name: "uq_employee_schedule",
        });

        // Hỗ trợ tìm nhân viên làm việc theo ngày
        await queryInterface.addIndex("employee_schedules", {
            fields: [
                "work_date",
                "status"
            ],
            name: "idx_schedule_date_status",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("employee_schedules");
    },
};