"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("employees", {
            id: {
                type: Sequelize.INTEGER.UNSIGNED,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false,
            },

            user_id: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                unique: true,

                references: {
                    model: "users",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
            },

            employee_code: {
                type: Sequelize.STRING(20),
                allowNull: false,
                unique: true,
            },

            full_name: {
                type: Sequelize.STRING(100),
                allowNull: false,
            },

            phone: {
                type: Sequelize.STRING(20),
                allowNull: false,
                unique: true,
            },

            gender: {
                type: Sequelize.ENUM(
                    "MALE",
                    "FEMALE",
                    "OTHER"
                ),
                allowNull: true,
            },

            date_of_birth: {
                type: Sequelize.DATEONLY,
                allowNull: true,
            },

            address: {
                type: Sequelize.STRING(500),
                allowNull: true,
            },

            hire_date: {
                type: Sequelize.DATEONLY,
                allowNull: false,
            },

            description: {
                type: Sequelize.TEXT,
                allowNull: true,
            },

            status: {
                type: Sequelize.ENUM(
                    "ACTIVE",
                    "INACTIVE"
                ),
                allowNull: false,
                defaultValue: "ACTIVE",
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

            deleted_at: {
                type: Sequelize.DATE,
                allowNull: true,
            },
        }, {
            engine: "InnoDB",
            charset: "utf8mb4",
            collate: "utf8mb4_unicode_ci",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("employees");
    },
};