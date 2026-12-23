"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("appointments", {
            id: {
                type: Sequelize.INTEGER.UNSIGNED,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false,
            },

            appointment_code: {
                type: Sequelize.STRING(30),
                allowNull: false,
                unique: true,
            },

            customer_id: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,

                references: {
                    model: "customers",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
            },

            pet_id: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,

                references: {
                    model: "pets",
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

            requested_employee_id: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: true,

                references: {
                    model: "employees",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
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

            booking_source: {
                type: Sequelize.ENUM(
                    "ONLINE",
                    "WALK_IN",
                    "PHONE"
                ),
                allowNull: false,
                defaultValue: "ONLINE",
            },

            start_time: {
                type: Sequelize.DATE,
                allowNull: false,
            },

            end_time: {
                type: Sequelize.DATE,
                allowNull: false,
            },

            total_duration: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
            },

            weight: {
                type: Sequelize.DECIMAL(6, 2),
                allowNull: false,
            },

            fur_type: {
                type: Sequelize.ENUM(
                    "SHORT",
                    "LONG"
                ),
                allowNull: false,
            },

            estimated_price: {
                type: Sequelize.DECIMAL(12, 0),
                allowNull: false,
            },

            total_price: {
                type: Sequelize.DECIMAL(12, 0),
                allowNull: false,
            },

            status: {
                type: Sequelize.ENUM(
                    "PENDING",
                    "CONFIRMED",
                    "CHECKED_IN",
                    "IN_PROGRESS",
                    "READY_FOR_PICKUP",
                    "COMPLETED",
                    "CANCELLED",
                    "REJECTED",
                    "NO_SHOW"
                ),
                allowNull: false,
                defaultValue: "PENDING",
            },

            customer_note: {
                type: Sequelize.TEXT,
                allowNull: true,
            },

            cancel_reason: {
                type: Sequelize.TEXT,
                allowNull: true,
            },

            expired_at: {
                type: Sequelize.DATE,
                allowNull: true,
            },

            confirmed_at: {
                type: Sequelize.DATE,
                allowNull: true,
            },

            checked_in_at: {
                type: Sequelize.DATE,
                allowNull: true,
            },

            started_at: {
                type: Sequelize.DATE,
                allowNull: true,
            },

            ready_at: {
                type: Sequelize.DATE,
                allowNull: true,
            },

            completed_at: {
                type: Sequelize.DATE,
                allowNull: true,
            },

            cancelled_at: {
                type: Sequelize.DATE,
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

        // Tìm lịch hẹn của nhân viên
        await queryInterface.addIndex("appointments", {
            fields: ["employee_id", "start_time"],
            name: "idx_appointments_employee_time",
        });

        // Tìm lịch hẹn của khách hàng
        await queryInterface.addIndex("appointments", {
            fields: ["customer_id", "start_time"],
            name: "idx_appointments_customer_time",
        });

        // Tìm lịch sử của thú cưng
        await queryInterface.addIndex("appointments", {
            fields: ["pet_id", "start_time"],
            name: "idx_appointments_pet_time",
        });

        // Lọc lịch theo trạng thái và thời gian
        await queryInterface.addIndex("appointments", {
            fields: ["status", "start_time"],
            name: "idx_appointments_status_time",
        });

        // Tìm lịch hẹn chờ xác nhận đã hết hạn
        await queryInterface.addIndex("appointments", {
            fields: ["status", "expired_at"],
            name: "idx_appointments_expiration",
        });

        // Phục vụ khóa ngoại kết hợp của reserved_slots
        await queryInterface.addIndex("appointments", {
            fields: ["id", "employee_id", "pet_id"],
            unique: true,
            name: "uq_appointments_assignment",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("appointments");
    },
};