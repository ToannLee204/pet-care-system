"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("reserved_slots", {
            id: {
                type: Sequelize.INTEGER.UNSIGNED,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false,
            },

            appointment_id: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
            },

            employee_id: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
            },

            pet_id: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
            },

            slot_time: {
                type: Sequelize.DATE,
                allowNull: false,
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

        // Đảm bảo nhân viên và thú cưng khớp với lịch hẹn
        await queryInterface.addConstraint("reserved_slots", {
            fields: [
                "appointment_id",
                "employee_id",
                "pet_id"
            ],
            type: "foreign key",
            name: "fk_reserved_slots_appointment",

            references: {
                table: "appointments",
                fields: [
                    "id",
                    "employee_id",
                    "pet_id"
                ],
            },

            onUpdate: "RESTRICT",
            onDelete: "CASCADE",
        });

        // Chống trùng lịch nhân viên
        await queryInterface.addIndex("reserved_slots", {
            fields: ["employee_id", "slot_time"],
            unique: true,
            name: "uq_employee_slot",
        });

        // Chống trùng lịch thú cưng
        await queryInterface.addIndex("reserved_slots", {
            fields: ["pet_id", "slot_time"],
            unique: true,
            name: "uq_pet_slot",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("reserved_slots");
    },
};