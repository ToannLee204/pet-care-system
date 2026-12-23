"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("pets", {
            id: {
                type: Sequelize.INTEGER.UNSIGNED,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false,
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

            breed_id: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,

                references: {
                    model: "breeds",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
            },

            name: {
                type: Sequelize.STRING(100),
                allowNull: false,
            },

            gender: {
                type: Sequelize.ENUM(
                    "MALE",
                    "FEMALE"
                ),
                allowNull: true,
            },

            date_of_birth: {
                type: Sequelize.DATEONLY,
                allowNull: true,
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

            color: {
                type: Sequelize.STRING(100),
                allowNull: true,
            },

            image: {
                type: Sequelize.STRING(500),
                allowNull: true,
            },

            special_notes: {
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
        await queryInterface.dropTable("pets");
    },
};